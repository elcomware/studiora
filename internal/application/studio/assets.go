package studio

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"path"
	"regexp"
	"slices"
	"sort"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// Design assets (R13): images, videos and fonts in design/assets that props
// refer to as "assets/<name>". Targets ship them with their output.

// MaxAssetSize bounds one upload; bigger images belong on a CDN.
const MaxAssetSize = 10 << 20

// MaxVideoSize caps a video file: large enough for a short background or
// hero clip, small enough to keep projects and exports light.
const MaxVideoSize = 50 << 20

// MaxFontSize keeps each bundled local face reasonably small.
const MaxFontSize = 2 << 20

// Asset describes one file in design/assets.
type Asset struct {
	Name         string `json:"name"` // file name, as referenced: assets/<name>
	Size         int64  `json:"size"`
	Uses         int    `json:"uses"` // references in the design
	Kind         string `json:"kind"` // "image", "video" or "font"
	ThumbnailKey string `json:"thumbnailKey,omitempty"`
}

var (
	ErrAssetType   = errors.New("only PNG, JPEG, GIF, WebP, AVIF, SVG and ICO images, MP4, WebM and OGV videos, or WOFF2 fonts can be added")
	ErrAssetSize   = fmt.Errorf("images can be at most %d MB", MaxAssetSize>>20)
	ErrVideoSize   = fmt.Errorf("videos can be at most %d MB", MaxVideoSize>>20)
	ErrFontSize    = fmt.Errorf("fonts can be at most %d MB", MaxFontSize>>20)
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

// assetKind classifies a supported file name, or returns "".
func assetKind(name string) string {
	ext := strings.ToLower(path.Ext(name))
	if _, ok := imageTypes[ext]; ok {
		return "image"
	}
	if ext == ".woff2" {
		return "font"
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
	if assetKind(base) == "" {
		return "", ErrAssetType
	}
	return assetStorageKey(base, "image", taken), nil
}

// assetStorageKey only normalizes a prevalidated lowercase basename; callers
// keep separate format allowlists for ordinary assets and private downloads.
func assetStorageKey(base, fallback string, taken []string) string {
	ext := path.Ext(base)
	stem := strings.Trim(unsafeChars.ReplaceAllString(strings.TrimSuffix(base, ext), "-"), "-.")
	if stem == "" {
		stem = fallback
	}
	if len(stem) > 60 {
		stem = stem[:60]
	}
	out := stem + ext
	for n := 2; slices.Contains(taken, out); n++ {
		out = fmt.Sprintf("%s-%d%s", stem, n, ext)
	}
	return out
}

// checkAsset refuses data that is not the image or video its extension
// claims, and SVGs that could run script when opened on their own.
func checkAsset(ext string, data []byte) error {
	if ext == ".woff2" {
		if len(data) > MaxFontSize {
			return ErrFontSize
		}
		const header = 48
		if len(data) <= header || string(data[:4]) != "wOF2" ||
			binary.BigEndian.Uint32(data[8:12]) != uint32(len(data)) ||
			binary.BigEndian.Uint16(data[12:14]) == 0 || binary.BigEndian.Uint16(data[14:16]) != 0 ||
			binary.BigEndian.Uint32(data[16:20]) > 16<<20 ||
			binary.BigEndian.Uint32(data[20:24]) > uint32(len(data)-header) {
			return ErrAssetType
		}
		return nil
	}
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

// Assets lists the project's media files with how often the design uses each.
func (s *Service) Assets(ctx context.Context, dir string) ([]Asset, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return nil, err
	}
	if !m.Kind.HasDesign() {
		return nil, ErrNoDesign
	}
	d, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		return nil, err
	}
	files, err := s.canvasFiles(ctx, m.ID, dir)
	if err != nil {
		return nil, err
	}
	counts := d.AssetUseCounts()
	out := make([]Asset, 0, len(files))
	for name, info := range files {
		out = append(out, Asset{Name: name, Size: info.Size, Uses: counts[name], Kind: assetKind(name), ThumbnailKey: thumbnailVersion(name, info)})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out, nil
}

// AddAsset stores a media file under a safe unique name and returns it. The
// canvas shows it at once: the preview is rebuilt.
func (s *Service) AddAsset(ctx context.Context, dir, name string, data []byte) (Asset, error) {
	defer s.lockProject(dir)()
	l, _, files, err := s.assetInventory(ctx, dir)
	if err != nil {
		return Asset{}, err
	}
	taken := make([]string, 0, len(files))
	for n := range files {
		taken = append(taken, strings.ToLower(n))
	}
	clean, err := AssetName(name, taken)
	if err != nil {
		return Asset{}, err
	}
	if strings.HasPrefix(clean, "icon-") && path.Ext(clean) == ".svg" {
		if err := checkIconSVG(data); err != nil {
			return Asset{}, err
		}
	}
	if err := checkAsset(path.Ext(clean), data); err != nil {
		return Asset{}, err
	}
	// The same file again is the one the project already has.
	if own, err := AssetName(name, nil); err == nil && own != clean && files[own].Size == int64(len(data)) && s.holdsAsset(ctx, l, own, data) {
		return Asset{Name: own, Size: int64(len(data)), Kind: assetKind(own)}, nil
	}
	clean, err = s.createAsset(ctx, l, name, data, taken)
	if err != nil {
		return Asset{}, err
	}
	s.assetsChanged(ctx, dir)
	return Asset{Name: clean, Size: int64(len(data)), Kind: assetKind(clean)}, nil
}

func (s *Service) holdsAsset(ctx context.Context, l project.Layout, name string, data []byte) bool {
	file, err := s.Store.OpenMedia(ctx, l, name)
	if err != nil {
		return false
	}
	defer file.Close()
	stored, err := io.ReadAll(io.LimitReader(file, int64(len(data))+1))
	return err == nil && bytes.Equal(stored, data)
}

// createAsset selects a different name if another writer claimed the original
// before this write. The receiving filesystem never replaces an existing file.
func (s *Service) createAsset(ctx context.Context, l project.Layout, name string, data []byte, taken []string) (string, error) {
	for {
		candidate, err := AssetName(name, taken)
		if err != nil {
			return "", err
		}
		err = s.Store.WriteFile(ctx, l.Root, "design/assets/"+candidate, data)
		if !errors.Is(err, fs.ErrExist) {
			return candidate, err
		}
		taken = append(taken, candidate)
	}
}

func simpleAsset(name string) bool {
	return assetKind(name) != "" && !strings.ContainsAny(name, `/\:`) && !strings.ContainsRune(name, 0)
}

// RemoveAsset deletes an asset the design no longer uses.
func (s *Service) RemoveAsset(ctx context.Context, dir, name string) error {
	defer s.lockProject(dir)()
	l, d, files, err := s.assetInventory(ctx, dir)
	if err != nil {
		return err
	}
	if _, ok := files[name]; !ok || !simpleAsset(name) {
		return ErrAssetName
	}
	if n := d.AssetUses(name); n > 0 {
		return fmt.Errorf("%w (%d place%s)", ErrAssetInUse, n, map[bool]string{true: "s"}[n > 1])
	}
	if err := s.Store.RemoveFile(ctx, l.Root, "design/assets/"+name); err != nil {
		return err
	}
	s.assetsChanged(ctx, dir)
	return nil
}

// assetInventory is enough for safe naming and in-use checks.
func (s *Service) assetInventory(ctx context.Context, dir string) (project.Layout, design.Document, map[string]ports.MediaInfo, error) {
	l, doc, err := s.assetDocument(ctx, dir)
	if err != nil {
		return l, doc, nil, err
	}
	files, err := s.Store.ListMedia(ctx, l)
	return l, doc, files, err
}

// assetState also loads contents for legacy reusable-library copies.
func (s *Service) assetState(ctx context.Context, dir string) (project.Layout, design.Document, map[string][]byte, error) {
	l, doc, err := s.assetDocument(ctx, dir)
	if err != nil {
		return l, doc, nil, err
	}
	files, err := s.Store.ReadTree(ctx, l.Assets())
	return l, doc, files, err
}

func (s *Service) assetDocument(ctx context.Context, dir string) (project.Layout, design.Document, error) {
	l := project.Layout{Root: dir}
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return l, design.Document{}, err
	}
	if !m.Kind.HasDesign() {
		return l, design.Document{}, ErrNoDesign
	}
	doc, err := s.Designs.LoadDesign(ctx, l)
	return l, doc, err
}

// assetsChanged makes the next preview request rebuild with the new files.
func (s *Service) assetsChanged(ctx context.Context, dir string) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return
	}
	s.mu.Lock()
	delete(s.preview, m.ID)
	s.invalidateCanvasFiles(m.ID)
	s.mu.Unlock()
}
