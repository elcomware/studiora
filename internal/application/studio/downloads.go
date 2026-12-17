package studio

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"io"
	"io/fs"
	"path"
	"slices"
	"strings"
	"time"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const (
	maxDownloadBytes  = 5 << 20
	maxDownloadPixels = 8 << 20
	maxDownloadFiles  = 128
)

var (
	ErrDownloadType        = errors.New("downloads accept PNG and JPEG images or standard PDF documents")
	errDownloadSize        = errors.New("a file can use at most 5 MiB, and an image at most 8 megapixels")
	errDownloadUnavailable = errors.New("this project storage does not support downloads")
	errDownloadLimit       = errors.New("that project already has 128 stored downloads")
)

type DownloadFile struct {
	Name     string    `json:"name"`
	Size     int64     `json:"size"`
	MIME     string    `json:"mime"`
	Modified time.Time `json:"modified"`
}

func (s *Service) downloadStore(ctx context.Context, dir string) (ports.DownloadMediaStore, project.Layout, error) {
	l := project.Layout{Root: dir}
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return nil, l, err
	}
	if !m.Kind.HasDesign() {
		return nil, l, ErrNoDesign
	}
	store, ok := s.Store.(ports.DownloadMediaStore)
	if !ok {
		return nil, l, errDownloadUnavailable
	}
	return store, l, nil
}

func downloadFormat(name string) string {
	switch strings.ToLower(path.Ext(name)) {
	case ".png":
		return "png"
	case ".jpg", ".jpeg":
		return "jpeg"
	case ".pdf":
		return "pdf"
	default:
		return ""
	}
}

func checkDownloadUpload(name string, data []byte) (string, error) {
	format := downloadFormat(name)
	if format == "" || strings.ContainsAny(name, "/\\:\x00\r\n\t") ||
		strings.Trim(strings.TrimSuffix(name, path.Ext(name)), ". ") == "" || len(name) > 512 {
		return "", ErrDownloadType
	}
	if len(data) > maxDownloadBytes {
		return "", errDownloadSize
	}
	switch format {
	case "pdf":
		if validManagedPDF(data) {
			return format, nil
		}
		return "", ErrDownloadType
	case "png":
		if !bytes.HasSuffix(data, []byte{0x00, 0x00, 0x00, 0x00, 'I', 'E', 'N', 'D', 0xae, 0x42, 0x60, 0x82}) {
			return "", ErrDownloadType
		}
	case "jpeg":
		if !bytes.HasSuffix(data, []byte{0xff, 0xd9}) {
			return "", ErrDownloadType
		}
	}
	config, got, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || got != format || config.Width < 1 || config.Height < 1 {
		return "", ErrDownloadType
	}
	if config.Width > maxDownloadPixels/config.Height {
		return "", errDownloadSize
	}
	// Validate complete pixel data before retaining the original upload bytes.
	// DecodeConfig alone would accept an image with corrupt or missing pixels.
	if _, got, err := image.Decode(bytes.NewReader(data)); err != nil || got != format {
		return "", ErrDownloadType
	}
	return format, nil
}

// AddDownloadFile retains a format-checked file as a private project
// entry, not a regular Asset and not permission to publish it.
func (s *Service) AddDownloadFile(ctx context.Context, dir, name string, data []byte) (DownloadFile, error) {
	if err := ctx.Err(); err != nil {
		return DownloadFile{}, err
	}
	format, err := checkDownloadUpload(name, data)
	if err != nil {
		return DownloadFile{}, err
	}
	defer s.lockProject(dir)()
	store, l, err := s.downloadStore(ctx, dir)
	if err != nil {
		return DownloadFile{}, err
	}
	catalog, err := store.ListDownloadMedia(ctx, l)
	if err != nil {
		return DownloadFile{}, err
	}
	if len(catalog) >= maxDownloadFiles {
		return DownloadFile{}, errDownloadLimit
	}
	taken := make([]string, 0, len(catalog))
	for k := range catalog {
		taken = append(taken, k)
	}
	for range maxDownloadFiles {
		ext := path.Ext(name)
		fallback := "image"
		if format == "pdf" {
			fallback = "document"
		}
		base := strings.ToLower(strings.ReplaceAll(strings.TrimSuffix(name, ext), ".", "-") + ext)
		candidate := assetStorageKey(base, fallback, taken)
		if !design.DownloadFilename(candidate) {
			return DownloadFile{}, ErrDownloadType
		}
		if err := store.WriteDownloadMedia(ctx, l, candidate, data); err != nil {
			if errors.Is(err, fs.ErrExist) {
				taken = append(taken, candidate)
				continue
			}
			return DownloadFile{}, err
		}
		current, err := store.ListDownloadMedia(ctx, l)
		if err != nil {
			return DownloadFile{}, err
		}
		info, ok := current[candidate]
		if !ok {
			return DownloadFile{}, fmt.Errorf("saved download %q is missing from the project", candidate)
		}
		return DownloadFile{Name: candidate, Size: info.Size, MIME: downloadMIME(format), Modified: info.Modified}, nil
	}
	return DownloadFile{}, errDownloadLimit
}

func downloadMIME(format string) string {
	if format == "pdf" {
		return "application/pdf"
	}
	return "image/" + format
}

func (s *Service) DownloadFiles(ctx context.Context, dir string) ([]DownloadFile, error) {
	store, l, err := s.downloadStore(ctx, dir)
	if err != nil {
		return nil, err
	}
	media, err := store.ListDownloadMedia(ctx, l)
	if err != nil {
		return nil, err
	}
	files := make([]DownloadFile, 0, len(media))
	for k, info := range media {
		if format := downloadFormat(k); format != "" {
			files = append(files, DownloadFile{Name: k, Size: info.Size, MIME: downloadMIME(format), Modified: info.Modified})
		}
	}
	slices.SortFunc(files, func(a, b DownloadFile) int { return strings.Compare(a.Name, b.Name) })
	return files, nil
}

func (s *Service) downloadMetadata(ctx context.Context, l project.Layout, doc design.Document) (map[string]ports.MediaInfo, error) {
	if !doc.UsesDownloadLists() {
		return nil, nil
	}
	store, ok := s.Store.(ports.DownloadMediaStore)
	if !ok {
		return nil, errDownloadUnavailable
	}
	return store.ListDownloadMedia(ctx, l)
}

func (s *Service) openSourceMedia(ctx context.Context, l project.Layout, src ports.Source, name string) (io.ReadCloser, error) {
	if ref, ok := strings.CutPrefix(name, export.DownloadMediaPrefix); ok {
		info, exists := src.DownloadInfo(ref)
		store, supported := s.Store.(ports.DownloadMediaStore)
		if !exists || !supported {
			return nil, fs.ErrNotExist
		}
		if info.Size > maxDownloadBytes {
			return nil, errDownloadSize
		}
		f, err := store.OpenDownloadMedia(ctx, l, ref, info)
		if err != nil {
			return nil, err
		}
		// Validate the exact bounded file going into the archive, including
		// files externally copied into an editable project folder.
		data, readErr := io.ReadAll(io.LimitReader(f, maxDownloadBytes+1))
		closeErr := f.Close()
		if err := errors.Join(readErr, closeErr); err != nil {
			return nil, err
		}
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		if _, err := checkDownloadUpload(ref, data); err != nil {
			return nil, err
		}
		return io.NopCloser(bytes.NewReader(data)), nil
	}
	if ref, ok := strings.CutPrefix(name, export.ResponsiveMediaPrefix); ok {
		return s.Store.OpenResponsiveCache(ctx, l, ref)
	}
	return s.Store.OpenMedia(ctx, l, name)
}
