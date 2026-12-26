package studio

import (
	"context"

	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// ProjectCover is a project's saved home page as the canvas shows it. The
// launcher draws it as the project's picture. Frame is nil when there is
// nothing to draw: a plugin, or a design without pages.
type ProjectCover struct {
	ProjectID string             `json:"projectId"`
	Kind      project.Kind       `json:"kind"`
	Frame     *ports.CanvasFrame `json:"frame,omitempty"`
}

// Cover renders the saved home page of a project. It never writes to the
// project and never redirects the canvas of a project already in use.
func (s *Service) Cover(ctx context.Context, dir string) (ProjectCover, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return ProjectCover{}, err
	}
	cover := ProjectCover{ProjectID: m.ID, Kind: m.Kind}
	if !m.Kind.HasDesign() || !s.rememberForCover(ctx, m.ID, dir) {
		return cover, nil
	}
	doc, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		return ProjectCover{}, err
	}
	home, ok := doc.Home()
	if !ok {
		return cover, nil
	}
	frame, err := s.RenderCanvas(ctx, m.ID, doc, home.ID, "", "")
	if err != nil {
		return ProjectCover{}, err
	}
	cover.Frame = &frame
	return cover, nil
}

// rememberForCover lets the canvas route serve the project's images. A copied
// folder keeps the original's project ID, so an ID that already belongs to
// another existing folder stays with it: a cover must not swap the images
// under an open editor.
func (s *Service) rememberForCover(ctx context.Context, id, dir string) bool {
	known, ok := s.Dir(id)
	if ok && known == dir {
		return true
	}
	if ok {
		if m, err := s.Store.Load(ctx, known); err == nil && m.ID == id {
			return false
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.open[id] != known {
		return s.open[id] == dir // another call claimed it meanwhile
	}
	if s.open == nil {
		s.open = map[string]string{}
	}
	s.open[id] = dir
	s.invalidateCanvasFiles(id)
	return true
}
