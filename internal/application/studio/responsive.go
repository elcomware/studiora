package studio

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"encoding/xml"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"io"
	"math"
	"path"
	"strconv"
	"strings"

	"golang.org/x/image/draw"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const (
	maxResponsivePixels = 24 << 20
	maxRenditionPixels  = 4 << 20
)

func (s *Service) prepareImageExport(ctx context.Context, target ports.Target, l project.Layout, src *ports.Source) error {
	profile, ok := target.(ports.ImageExportTarget)
	if !ok || src.Design == nil {
		return nil
	}
	widths := profile.ImageExportWidths()
	used := src.Design.AssetUseCounts()
	src.PreparedImages = map[string]export.Image{}
	for _, name := range src.AssetNames() {
		if err := ctx.Err(); err != nil {
			return err
		}
		info := src.AssetMetadata[name]
		if used[name] == 0 || assetKind(name) != "image" || info.Size <= 0 || info.Size > MaxAssetSize {
			continue
		}
		if prepared := s.prepareImage(ctx, l, name, info, widths); prepared.Width > 0 {
			src.PreparedImages[name] = prepared
		}
	}
	return ctx.Err()
}

func digestName(data []byte) string {
	hash := sha256.Sum256(data)
	return hex.EncodeToString(hash[:])
}

// Cache dimensions and renditions by the file's observed identity and the
// requested output profile. Only one source image is processed at a time.
func (s *Service) prepareImage(ctx context.Context, l project.Layout, name string, info ports.MediaInfo, widths []int) export.Image {
	cache := digestName(fmt.Appendf(nil, "responsive-v1:%d:%d:%v:%s", info.Size, info.Modified.UnixNano(), widths, name)) + ".json"
	if prepared, ok := s.cachedResponsiveImage(ctx, l, cache); ok {
		return prepared
	}
	f, err := s.Store.OpenMedia(ctx, l, name)
	if err != nil {
		return export.Image{}
	}
	data, err := io.ReadAll(io.LimitReader(f, MaxAssetSize+1))
	_ = f.Close()
	if err != nil || int64(len(data)) != info.Size || len(data) > MaxAssetSize || ctx.Err() != nil {
		return export.Image{}
	}
	prepared := export.Image{}
	if strings.EqualFold(path.Ext(name), ".svg") {
		prepared.Width, prepared.Height = svgDimensions(data)
	} else {
		cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
		if err != nil || cfg.Width < 1 || cfg.Height < 1 {
			return prepared
		}
		prepared.Width, prepared.Height = cfg.Width, cfg.Height
		orientation := 1
		if format == "jpeg" {
			orientation = jpegOrientation(data)
			if orientation >= 5 {
				prepared.Width, prepared.Height = cfg.Height, cfg.Width
			}
		}
		if len(widths) > 0 && prepared.Width > widths[0] && cfg.Width <= maxResponsivePixels/cfg.Height &&
			(format == "jpeg" || format == "png" || format == "webp") {
			decoded, _, err := image.Decode(bytes.NewReader(data))
			if err == nil {
				if orientation != 1 {
					decoded = orientedImage{Image: decoded, orientation: orientation}
				}
				prepared.Variants = s.cacheRenditions(ctx, l, digestName(data), decoded, format, widths)
			}
		}
	}
	if prepared.Width > 0 && prepared.Height > 0 && ctx.Err() == nil {
		if entry, err := json.Marshal(prepared); err == nil {
			_ = s.Store.WriteResponsiveCache(ctx, l, cache, entry)
		}
	}
	return prepared
}

func (s *Service) cachedResponsiveImage(ctx context.Context, l project.Layout, key string) (export.Image, bool) {
	f, err := s.Store.OpenResponsiveCache(ctx, l, key)
	if err != nil {
		return export.Image{}, false
	}
	defer f.Close()
	var prepared export.Image
	if err := json.NewDecoder(io.LimitReader(f, 8<<10)).Decode(&prepared); err != nil ||
		prepared.Width < 1 || prepared.Height < 1 || len(prepared.Variants) > 3 {
		return export.Image{}, false
	}
	for _, v := range prepared.Variants {
		if v.Width < 1 || v.Width >= prepared.Width || v.Size <= 0 || v.Size > MaxAssetSize {
			return export.Image{}, false
		}
		file, err := s.Store.OpenResponsiveCache(ctx, l, v.Name)
		if err != nil {
			return export.Image{}, false
		}
		size, err := file.Seek(0, io.SeekEnd)
		_ = file.Close()
		if err != nil || size != v.Size {
			return export.Image{}, false
		}
	}
	return prepared, true
}

func (s *Service) cacheRenditions(ctx context.Context, l project.Layout, digest string, original image.Image, format string, widths []int) []export.ImageVariant {
	b := original.Bounds()
	variants := make([]export.ImageVariant, 0, len(widths))
	for _, width := range widths {
		if width < 1 || width >= b.Dx() || ctx.Err() != nil {
			continue
		}
		height := max(1, int(math.Round(float64(b.Dy())*float64(width)/float64(b.Dx()))))
		if height > maxRenditionPixels/width {
			continue
		}
		dst := image.NewRGBA(image.Rect(0, 0, width, height))
		draw.ApproxBiLinear.Scale(dst, dst.Bounds(), original, b, draw.Src, nil)
		var out bytes.Buffer
		ext := ".png"
		var err error
		if format == "jpeg" || format == "webp" && dst.Opaque() {
			ext = ".jpg"
			err = jpeg.Encode(&out, dst, &jpeg.Options{Quality: 78})
		} else {
			err = (&png.Encoder{CompressionLevel: png.BestSpeed}).Encode(&out, dst)
		}
		if err != nil {
			continue
		}
		name := digestName(fmt.Appendf(nil, "responsive-v1:%s:%d:%s", digest, width, ext)) + ext
		if err := s.Store.WriteResponsiveCache(ctx, l, name, out.Bytes()); err == nil {
			variants = append(variants, export.ImageVariant{Name: name, Width: width, Size: int64(out.Len())})
		}
	}
	return variants
}

func svgDimensions(data []byte) (int, int) {
	d := xml.NewDecoder(bytes.NewReader(data))
	for {
		token, err := d.Token()
		if err != nil {
			return 0, 0
		}
		start, ok := token.(xml.StartElement)
		if !ok {
			continue
		}
		if start.Name.Local != "svg" {
			return 0, 0
		}
		var w, h int
		var box []string
		for _, attr := range start.Attr {
			switch attr.Name.Local {
			case "width":
				w = svgDimension(attr.Value)
			case "height":
				h = svgDimension(attr.Value)
			case "viewBox":
				box = strings.Fields(strings.ReplaceAll(attr.Value, ",", " "))
			}
		}
		if w > 0 && h > 0 {
			return w, h
		}
		if len(box) == 4 {
			return svgDimension(box[2]), svgDimension(box[3])
		}
		return 0, 0
	}
}

func svgDimension(s string) int {
	n, err := strconv.ParseFloat(strings.TrimSuffix(s, "px"), 64)
	if err != nil || n <= 0 || n > 100_000 || math.IsNaN(n) {
		return 0
	}
	return max(1, int(math.Round(n)))
}
