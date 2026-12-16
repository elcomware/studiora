package studio

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"image"
	"image/color"
	stdDraw "image/draw"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"io"
	"path"
	"strings"

	"golang.org/x/image/draw"
	_ "golang.org/x/image/webp"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const (
	thumbnailSide   = 320
	thumbnailLimit  = 32 << 10
	thumbnailPixels = 16 << 20
)

// Full decodes are scheduled singly and never run on the browser's UI thread.
var thumbnailDecode = make(chan struct{}, 1)

func thumbnailVersion(name string, info ports.MediaInfo) string {
	if info.Size <= 0 || info.Size > MaxAssetSize {
		return ""
	}
	switch strings.ToLower(path.Ext(name)) {
	case ".jpg", ".jpeg", ".png", ".gif", ".webp":
		key := sha256.Sum256(fmt.Appendf(nil, "thumbnail-v1:%d:%d:%s", info.Size, info.Modified.UnixNano(), name))
		return hex.EncodeToString(key[:])
	default:
		return ""
	}
}

func isThumbnailDigest(digest string) bool {
	if len(digest) != 64 || strings.ToLower(digest) != digest {
		return false
	}
	_, err := hex.DecodeString(digest)
	return err == nil
}

// AssetThumbnail returns an immutable cache ID, or bounded image data when
// the project cache is unavailable. The asset list never reads these bytes.
func (s *Service) AssetThumbnail(ctx context.Context, id, name, version string) (string, []byte, error) {
	dir, ok := s.Dir(id)
	if !ok {
		return "", nil, ports.ErrNotAProject
	}
	meta, err := s.canvasFiles(ctx, id, dir)
	if err != nil {
		return "", nil, err
	}
	info, exists := meta[name]
	key := thumbnailVersion(name, info)
	if !exists || key == "" || version != "" && version != key {
		return "", nil, errNotFound
	}
	l := project.Layout{Root: dir}
	lookup := func() string {
		data, err := s.Store.ReadThumbnailCache(ctx, l, "v-"+key)
		digest := string(data)
		if err != nil || !isThumbnailDigest(digest) {
			return ""
		}
		if data, err := s.Store.ReadThumbnailCache(ctx, l, "h-"+digest); err != nil || len(data) == 0 {
			return ""
		}
		return digest
	}
	if digest := lookup(); digest != "" {
		return digest, nil, nil
	}
	select {
	case thumbnailDecode <- struct{}{}:
		defer func() { <-thumbnailDecode }()
	case <-ctx.Done():
		return "", nil, ctx.Err()
	}
	if digest := lookup(); digest != "" {
		return digest, nil, nil
	}
	source, err := s.CanvasAsset(ctx, id, name)
	if err != nil {
		return "", nil, err
	}
	data, readErr := io.ReadAll(io.LimitReader(source, MaxAssetSize+1))
	closeErr := source.Close()
	if readErr != nil {
		return "", nil, readErr
	}
	if closeErr != nil {
		return "", nil, closeErr
	}
	if int64(len(data)) != info.Size || len(data) > MaxAssetSize {
		return "", nil, errNotFound
	}
	preview, err := makeThumbnail(data)
	if err != nil {
		return "", nil, err
	}
	hasher := sha256.New()
	_, _ = hasher.Write([]byte("studiora-thumbnail-v1\x00"))
	_, _ = hasher.Write(data)
	digest := hex.EncodeToString(hasher.Sum(nil))
	if err := s.Store.WriteThumbnailCache(ctx, l, "h-"+digest, preview); err != nil {
		return "", preview, nil
	}
	// A failed alias write only costs future lookups; the content is available.
	_ = s.Store.WriteThumbnailCache(ctx, l, "v-"+key, []byte(digest))
	return digest, nil, nil
}

func (s *Service) CachedThumbnail(ctx context.Context, id, digest string) ([]byte, error) {
	dir, ok := s.Dir(id)
	if !ok {
		return nil, ports.ErrNotAProject
	}
	if !isThumbnailDigest(digest) {
		return nil, errNotFound
	}
	data, err := s.Store.ReadThumbnailCache(ctx, project.Layout{Root: dir}, "h-"+digest)
	if err != nil || len(data) == 0 {
		return nil, errNotFound
	}
	return data, nil
}

func makeThumbnail(data []byte) ([]byte, error) {
	cfg, _, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || cfg.Width < 1 || cfg.Height < 1 || cfg.Width > thumbnailPixels/cfg.Height {
		return nil, errNotFound
	}
	src, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, errNotFound
	}
	b := src.Bounds()
	var out bytes.Buffer
	for side := thumbnailSide; side >= 80; side /= 2 {
		width, height := b.Dx(), b.Dy()
		if width > side || height > side {
			edge := max(width, height)
			width, height = max(1, width*side/edge), max(1, height*side/edge)
		}
		dst := image.NewRGBA(image.Rect(0, 0, width, height))
		stdDraw.Draw(dst, dst.Bounds(), image.NewUniform(color.White), image.Point{}, stdDraw.Src)
		draw.ApproxBiLinear.Scale(dst, dst.Bounds(), src, b, draw.Over, nil)
		for _, quality := range []int{76, 62, 48, 34} {
			out.Reset()
			if err := jpeg.Encode(&out, dst, &jpeg.Options{Quality: quality}); err != nil {
				return nil, err
			}
			if out.Len() <= thumbnailLimit {
				return out.Bytes(), nil
			}
		}
	}
	return nil, errNotFound
}
