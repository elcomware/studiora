package studio

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"path"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func (s *Service) RenderCanvas(ctx context.Context, projectID string, doc design.Document, pageID, view, language string) (ports.CanvasFrame, error) {
	if _, ok := doc.Page(pageID); !ok {
		return ports.CanvasFrame{}, errNotFound
	}
	dir, ok := s.Dir(projectID)
	if !ok {
		return ports.CanvasFrame{}, ports.ErrNotAProject
	}
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return ports.CanvasFrame{}, err
	}
	if !m.Kind.HasDesign() || m.ID != projectID {
		return ports.CanvasFrame{}, ports.ErrNotAProject
	}
	target, err := s.Targets.Get(PreviewTarget)
	if err != nil {
		return ports.CanvasFrame{}, err
	}
	renderer, ok := target.(ports.CanvasRenderer)
	if !ok {
		return ports.CanvasFrame{}, fmt.Errorf("the %s target cannot render a canvas", PreviewTarget)
	}
	assets, err := s.canvasFiles(ctx, projectID, dir)
	if err != nil {
		return ports.CanvasFrame{}, err
	}
	if err := ctx.Err(); err != nil {
		return ports.CanvasFrame{}, err
	}
	// Draft geometry may arrive before autosave promotes the schema.
	// Promote only the in-memory view; this route never writes the design.
	if doc.Schema >= design.SchemaVersion {
		doc = doc.ForWrite()
	}
	active := doc.PublishedDesign()
	switch {
	case view != "":
	case language != "":
		active = active.EachLanguage(true)
		pageID = active.PageIn(pageID, language)
	default:
		active = active.InOwnLanguage()
	}
	downloads, err := s.downloadMetadata(ctx, project.Layout{Root: dir}, active)
	if err != nil {
		return ports.CanvasFrame{}, err
	}
	return renderer.RenderCanvas(ports.Source{
		ProjectID: m.ID, Kind: m.Kind, Name: m.Name, Slug: m.Slug, Preview: true,
		Design: &active, AssetMetadata: assets, DownloadMetadata: downloads, Year: s.Clock.Now().Year(),
	}, pageID, view)
}

// CanvasAsset serves the same media as the renderer without compiling pages.
func (s *Service) CanvasAsset(ctx context.Context, projectID, name string) (io.ReadSeekCloser, error) {
	dir, ok := s.Dir(projectID)
	if !ok {
		return nil, ports.ErrNotAProject
	}
	if name == "" || path.Clean(name) != name || strings.HasPrefix(name, "/") ||
		strings.HasPrefix(name, "../") || name == ".." || strings.Contains(name, "\\") ||
		assetKind(name) == "" || export.Excluded(name) {
		return nil, errNotFound
	}
	file, err := s.Store.OpenMedia(ctx, project.Layout{Root: dir}, name)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, errNotFound
	}
	return file, err
}

// Only the last active asset set stays here. Draft renders reuse immutable
// metadata; refresh and asset operations invalidate the cache.
func (s *Service) canvasFiles(ctx context.Context, id, dir string) (map[string]ports.MediaInfo, error) {
	s.mu.Lock()
	if s.canvasAssetID == id && s.canvasAssetDir == dir {
		files := s.canvasAssetFiles
		s.mu.Unlock()
		return files, nil
	}
	generation := s.canvasAssetGeneration
	s.mu.Unlock()
	files, err := s.Store.ListMedia(ctx, project.Layout{Root: dir})
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	if s.canvasAssetGeneration == generation {
		s.canvasAssetID, s.canvasAssetDir, s.canvasAssetFiles = id, dir, files
	}
	s.mu.Unlock()
	return files, nil
}

// invalidateCanvasFiles is called with mu held.
func (s *Service) invalidateCanvasFiles(id string) {
	s.canvasAssetGeneration++
	if s.canvasAssetID == id {
		s.canvasAssetID, s.canvasAssetDir, s.canvasAssetFiles = "", "", nil
	}
}
