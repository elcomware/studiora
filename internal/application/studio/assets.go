package studio

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net/http"
	"path"
	"regexp"
	"slices"
	"sort"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

// Design assets (R13): image and video files in design/assets that props
// refer to as "assets/<name>". Targets ship them with their output.

// MaxAssetSize bounds one upload; bigger images belong on a CDN.
const MaxAssetSize = 10 << 20

// MaxVideoSize caps a video file: large enough for a short background or
// hero clip, small enough to keep projects and exports light.
const MaxVideoSize = 50 << 20

// Asset describes one file in design/assets.
type Asset struct {
	Name string `json:"name"` // file name, as referenced: assets/<name>
	Size int    `json:"size"`
	Uses int    `json:"uses"` // references in the design
	Kind string `json:"kind"` // "image" or "video"
}

var (
	ErrAssetType   = errors.New("only PNG, JPEG, GIF, WebP, AVIF, SVG and ICO images, and MP4, WebM and OGV videos, can be added")
	ErrAssetSize   = fmt.Errorf("images can be at most %d MB", MaxAssetSize>>20)
	ErrVideoSize   = fmt.Errorf("videos can be at most %d MB", MaxVideoSize>>20)
	ErrAssetUnsafe = errors.New("this SVG contains scripts or event handlers; export it without them")
	ErrAssetInUse  = errors.New("the design still uses this file")
	ErrAssetName   = errors.New("no such file")
)

// imageTypes maps extensions to the content type the file must sniff as.
var imageTypes = map[string]string{
	".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
	".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml",
	// .ico for the favicon (site.icon, S5).
	".ico": "image/x-icon",
}

// videoTypes are the video files a design can hold (the video element's
// src); every browser plays them.
var videoTypes = map[string]string{".mp4": "video/mp4", ".webm": "video/webm", ".ogv": "application/ogg"}

// assetKind is "image" or "video" for a file name, or "" when neither.
func assetKind(name string) string {
	ext := strings.ToLower(path.Ext(name))
	if _, ok := imageTypes[ext]; ok {
		return "image"
	}
	if _, ok := videoTypes[ext]; ok {
		return "video"
	}
	return ""
}

var (
	unsafeChars = regexp.MustCompile(`[^a-z0-9._-]+`)
	svgEvent    = regexp.MustCompile(`\son[a-z]+\s*=`) // onload=, onclick=, …
)

// AssetName turns an uploaded file name into a safe, lowercase asset name
// ("My Logo.PNG" → "my-logo.png"), unique among taken.
func AssetName(name string, taken []string) (string, error) {
	base := strings.ToLower(path.Base(strings.ReplaceAll(name, `\`, "/")))
	ext := path.Ext(base)
	if assetKind(base) == "" {
		return "", ErrAssetType
	}
	stem := strings.Trim(unsafeChars.ReplaceAllString(strings.TrimSuffix(base, ext), "-"), "-.")
	if stem == "" {
		stem = "image"
	}
	if len(stem) > 60 {
		stem = stem[:60]
	}
	out := stem + ext
	for n := 2; slices.Contains(taken, out); n++ {
		out = fmt.Sprintf("%s-%d%s", stem, n, ext)
	}
	return out, nil
}

// checkAsset refuses data that is not the image or video its extension
// claims, and SVGs that could run script when opened on their own.
func checkAsset(ext string, data []byte) error {
	if want, ok := videoTypes[ext]; ok {
		if len(data) > MaxVideoSize {
			return ErrVideoSize
		}
		if http.DetectContentType(data) != want {
			return ErrAssetType
		}
		return nil
	}
	if len(data) > MaxAssetSize {
		return ErrAssetSize
	}
	want := imageTypes[ext]
	if want == "image/svg+xml" {
		lower := bytes.ToLower(data)
		if !bytes.Contains(lower, []byte("<svg")) {
			return ErrAssetType
		}
		for _, bad := range []string{"<script", "javascript:", "<foreignobject"} {
			if bytes.Contains(lower, []byte(bad)) {
				return ErrAssetUnsafe
			}
		}
		if svgEvent.Match(lower) {
			return ErrAssetUnsafe
		}
		return nil
	}
	got := http.DetectContentType(data)
	if ext == ".avif" {
		// Go's sniffer does not know AVIF: check the ISO-BMFF brand.
		if len(data) >= 12 && string(data[4:8]) == "ftyp" && (string(data[8:12]) == "avif" || string(data[8:12]) == "avis") {
			return nil
		}
		return ErrAssetType
	}
	if got != want {
		return ErrAssetType
	}
	return nil
}

// Assets lists the project's images with how often the design uses each.
func (s *Service) Assets(ctx context.Context, dir string) ([]Asset, error) {
	_, d, files, err := s.assetState(ctx, dir)
	if err != nil {
		return nil, err
	}
	out := []Asset{}
	for name, data := range files {
		out = append(out, Asset{Name: name, Size: len(data), Uses: d.AssetUses(name), Kind: assetKind(name)})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out, nil
}

// AddAsset stores an image under a safe unique name and returns it. The
// canvas shows it at once: the preview is rebuilt.
func (s *Service) AddAsset(ctx context.Context, dir, name string, data []byte) (Asset, error) {
	l, _, files, err := s.assetState(ctx, dir)
	if err != nil {
		return Asset{}, err
	}
	taken := make([]string, 0, len(files))
	for n := range files {
		taken = append(taken, n)
	}
	clean, err := AssetName(name, taken)
	if err != nil {
		return Asset{}, err
	}
	if err := checkAsset(path.Ext(clean), data); err != nil {
		return Asset{}, err
	}
	files[clean] = data
	if err := s.Store.WriteTree(ctx, l.Assets(), files); err != nil {
		return Asset{}, err
	}
	s.assetsChanged(ctx, dir)
	return Asset{Name: clean, Size: len(data), Kind: assetKind(clean)}, nil
}

// RemoveAsset deletes an image the design no longer uses.
func (s *Service) RemoveAsset(ctx context.Context, dir, name string) error {
	l, d, files, err := s.assetState(ctx, dir)
	if err != nil {
		return err
	}
	if _, ok := files[name]; !ok {
		return ErrAssetName
	}
	if n := d.AssetUses(name); n > 0 {
		return fmt.Errorf("%w (%d place%s)", ErrAssetInUse, n, map[bool]string{true: "s"}[n > 1])
	}
	delete(files, name)
	if err := s.Store.WriteTree(ctx, l.Assets(), files); err != nil {
		return err
	}
	s.assetsChanged(ctx, dir)
	return nil
}

// assetState loads what every asset operation needs. Only design
// projects have assets.
func (s *Service) assetState(ctx context.Context, dir string) (project.Layout, design.Document, map[string][]byte, error) {
	l := project.Layout{Root: dir}
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return l, design.Document{}, nil, err
	}
	if !m.Kind.HasDesign() {
		return l, design.Document{}, nil, ErrNoDesign
	}
	d, err := s.Designs.LoadDesign(ctx, l)
	if err != nil {
		return l, d, nil, err
	}
	files, err := s.Store.ReadTree(ctx, l.Assets())
	if files == nil {
		files = map[string][]byte{}
	}
	return l, d, files, err
}

// assetsChanged makes the next preview request rebuild with the new files.
func (s *Service) assetsChanged(ctx context.Context, dir string) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return
	}
	s.mu.Lock()
	delete(s.preview, m.ID)
	s.mu.Unlock()
}
