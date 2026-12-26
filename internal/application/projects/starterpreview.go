package projects

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"

	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// StarterPreviewTarget renders starter previews: the same target as the
// Studio canvas, so the gallery shows what a project will start as.
const StarterPreviewTarget = "html"

// starterPicture matches the pictures an add-on brings with a starter.
var starterPicture = regexp.MustCompile(`^(cover|cover-large|view-[1-9])\.webp$`)

// ErrNoStarterPreview means the starter or file has no preview (plugin
// starters have none).
var ErrNoStarterPreview = errors.New("no preview")

// StarterPreviewFile returns one file of a design starter rendered as the
// canvas would show it (R14 gallery thumbnails). A built-in
// starter never changes, so it is rendered once. The pictures of an add-on's
// starter are served beside its pages.
func (s *Service) StarterPreviewFile(_ context.Context, id, name string) ([]byte, error) {
	if starterPicture.MatchString(name) {
		data, err := s.Starters.Picture(id, name)
		if err != nil {
			return nil, fmt.Errorf("%w: %s", ErrNoStarterPreview, name)
		}
		return data, nil
	}
	s.previewMu.Lock()
	files, ok := s.previews[id]
	s.previewMu.Unlock()
	if !ok {
		st, err := s.Starters.Open(id)
		if err != nil || st.Design == nil {
			return nil, fmt.Errorf("%w: starter %q", ErrNoStarterPreview, id)
		}
		target, err := s.Targets.Get(StarterPreviewTarget)
		if err != nil {
			return nil, err
		}
		assets := map[string][]byte{}
		for p, b := range st.Files {
			if n, ok := strings.CutPrefix(p, "assets/"); ok {
				assets[n] = b
			}
		}
		d := *st.Design
		src := ports.Source{Kind: project.KindSite, Name: d.Meta.Name, Slug: project.Slugify(d.Meta.Name), Version: d.Meta.Version,
			Design: &d, Assets: assets, Preview: true, Year: s.Clock.Now().Year()}
		bundles, err := target.Compile(src)
		if err != nil {
			return nil, err
		}
		files = map[string][]byte{}
		for _, b := range bundles {
			for p, data := range b.Files {
				files[strings.TrimPrefix(p, b.Root+"/")] = data
			}
		}
		if !st.Info.AddOn {
			s.previewMu.Lock()
			if s.previews == nil {
				s.previews = map[string]map[string][]byte{}
			}
			s.previews[id] = files
			s.previewMu.Unlock()
		}
	}
	data, ok := files[name]
	if !ok {
		return nil, fmt.Errorf("%w: %s", ErrNoStarterPreview, name)
	}
	return data, nil
}
