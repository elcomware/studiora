// Package projects holds the project use cases: create, open and list, and
// the catalogues the New Project wizard offers (targets, kinds, starters).
package projects

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"sync"

	"studiora/internal/domain/design"
	"studiora/internal/domain/downloadfile"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

var (
	// ErrParentRequired means no location was chosen for the new project.
	ErrParentRequired = errors.New("choose a folder for the project")
	// ErrParentNotAbsolute means a typed location is relative; it would be
	// resolved against wherever the app happens to run.
	ErrParentNotAbsolute = errors.New("the location must be a full path, such as /home/you/Sites")
	// ErrStarterMismatch means the starter cannot begin this project.
	ErrStarterMismatch = errors.New("that starter does not fit this kind of project or CMS")
	// ErrKindUnsupported means the target cannot build this kind.
	ErrKindUnsupported = errors.New("this CMS cannot build that kind of project")
)

// Service implements project use cases over ports.
type Service struct {
	Store    ports.ProjectStore
	Recents  ports.RecentProjects
	Starters ports.Starters
	Targets  ports.Targets
	Clock    ports.Clock
	IDs      ports.IDs

	previewMu sync.Mutex
	previews  map[string]map[string][]byte // starter ID → rendered files
}

// CreateRequest is the New Project wizard's output.
type CreateRequest struct {
	Kind project.Kind `json:"kind"`
	Name string       `json:"name"`
	// Target is the project's home CMS: its live preview and default export.
	Target    string `json:"target"`
	StarterID string `json:"starterId"`
	// ParentDir is where the project folder (named by slug) is created.
	ParentDir string `json:"parentDir"`
}

// Summary is what the UI needs about an opened project.
type Summary struct {
	Manifest project.Manifest `json:"manifest"`
	Dir      string           `json:"dir"`
}

// Preview returns the slug and folder a create request would produce, so the
// wizard can show them before anything is written.
func (s *Service) Preview(req CreateRequest) (slug, dir string) {
	slug = project.Slugify(req.Name)
	if req.ParentDir == "" || slug == "" {
		return slug, ""
	}
	return slug, filepath.Join(req.ParentDir, slug)
}

// Create makes a new project folder from a starter and records it as recent.
func (s *Service) Create(ctx context.Context, req CreateRequest) (Summary, error) {
	if strings.TrimSpace(req.ParentDir) == "" {
		return Summary{}, ErrParentRequired
	}
	if !filepath.IsAbs(req.ParentDir) {
		return Summary{}, ErrParentNotAbsolute
	}
	target, err := s.Targets.Get(req.Target)
	if err != nil {
		return Summary{}, err
	}
	info := target.Info()
	if info.ExportOnly {
		return Summary{}, fmt.Errorf("%s is an export target only; use a supported home CMS", info.Name)
	}
	if !info.Supports(req.Kind) {
		return Summary{}, fmt.Errorf("%w (%s, %s)", ErrKindUnsupported, info.Name, req.Kind)
	}
	starter, err := s.Starters.Open(req.StarterID)
	if err != nil {
		return Summary{}, err
	}
	if !starter.Info.Serves(req.Kind, info.ID) {
		return Summary{}, fmt.Errorf("%w (%s for a %s %s project)", ErrStarterMismatch, starter.Info.Name, info.Name, req.Kind)
	}
	m, err := project.New(project.NewInput{
		ID:      s.IDs.New(),
		Name:    req.Name,
		Kind:    req.Kind,
		Target:  info.ID,
		Pins:    copyPins(info.Pins),
		Starter: project.Starter{Kind: starter.Info.Kind, ID: starter.Info.ID},
		Now:     s.Clock.Now(),
	})
	if err != nil {
		return Summary{}, err
	}
	files, err := initialFiles(target, starter, m)
	if err != nil {
		return Summary{}, err
	}
	l := project.Layout{Root: filepath.Join(req.ParentDir, m.Slug)}
	if err := s.Store.Create(ctx, l, m, files); err != nil {
		return Summary{}, err
	}
	s.touch(ctx, m, l.Root)
	return Summary{Manifest: m, Dir: l.Root}, nil
}

// initialFiles turns a starter into the project's own files: a design named
// after the project, or a plugin personalised by the target.
func initialFiles(target ports.Target, st ports.Starter, m project.Manifest) (map[string][]byte, error) {
	if m.Kind.HasDesign() {
		if st.Design == nil {
			return nil, fmt.Errorf("%w (no design)", ErrStarterMismatch)
		}
		d := *st.Design
		d.Meta.Name = m.Name
		if d.Meta.Version == "" {
			d.Meta.Version = "0.1.0"
		}
		d.Revision = 0
		if err := d.Validate(); err != nil {
			return nil, fmt.Errorf("starter %s: %w", st.Info.ID, err)
		}
		raw, err := json.MarshalIndent(d, "", "  ")
		if err != nil {
			return nil, err
		}
		files := map[string][]byte{project.DesignFile: append(raw, '\n')}
		// The starter's own files (its logo, …) become the project's design
		// assets, which its design refers to as assets/<name>.
		selected := d.SelectedStarterDownloadNames()
		if len(selected) > 128 {
			return nil, fmt.Errorf("starter %s: too many managed downloads", st.Info.ID)
		}
		for p, b := range st.Files {
			if name, ok := strings.CutPrefix(p, "downloads/"); ok {
				_, wanted := selected[name]
				if !wanted || !design.DownloadFilename(name) {
					return nil, fmt.Errorf("starter %s: unselected or invalid managed download %q", st.Info.ID, name)
				}
				if _, err := downloadfile.Check(name, b); err != nil {
					return nil, fmt.Errorf("starter %s: %w", st.Info.ID, err)
				}
				files[path.Join(path.Dir(project.DesignFile), p)] = b
				delete(selected, name)
				continue
			}
			name, ok := strings.CutPrefix(p, "assets/")
			if !ok || name == "" || path.Base(name) != name || strings.HasPrefix(name, ".") {
				return nil, fmt.Errorf("starter %s: %q is not a design asset", st.Info.ID, p)
			}
			files[path.Join(path.Dir(project.DesignFile), "assets", name)] = b
		}
		if len(selected) != 0 {
			return nil, fmt.Errorf("starter %s: selected download is missing", st.Info.ID)
		}
		return files, nil
	}
	pt, ok := target.(ports.PluginTarget)
	if !ok || st.Files == nil {
		return nil, fmt.Errorf("%w (plugin)", ErrStarterMismatch)
	}
	personal, err := pt.PersonalizePlugin(st.Files, m.Name, m.Slug)
	if err != nil {
		return nil, err
	}
	files := make(map[string][]byte, len(personal))
	for p, b := range personal {
		files[path.Join("plugin", p)] = b
	}
	return files, nil
}

// Open loads an existing project folder and records it as recent.
func (s *Service) Open(ctx context.Context, dir string) (Summary, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return Summary{}, err
	}
	s.touch(ctx, m, dir)
	return Summary{Manifest: m, Dir: dir}, nil
}

// Recent lists recently opened projects, newest first.
func (s *Service) Recent(ctx context.Context) ([]ports.RecentEntry, error) {
	return s.Recents.List(ctx)
}

// Forget removes a project from the recent list without touching its files.
func (s *Service) Forget(ctx context.Context, dir string) error {
	return s.Recents.Forget(ctx, dir)
}

// StarterList lists the starter catalogue.
func (s *Service) StarterList() []ports.StarterInfo { return s.Starters.List() }

// TargetList lists every target, available and planned.
func (s *Service) TargetList() []ports.TargetInfo {
	return slices.DeleteFunc(slices.Clone(s.Targets.List()), func(info ports.TargetInfo) bool { return info.ExportOnly })
}

// touch records a recent project. A failure to update the list must not fail
// the create or open the user asked for.
func (s *Service) touch(ctx context.Context, m project.Manifest, dir string) {
	_ = s.Recents.Touch(ctx, ports.RecentEntry{ID: m.ID, Name: m.Name, Dir: dir, OpenedAt: s.Clock.Now()})
}

func copyPins(p map[string]string) map[string]string {
	if p == nil {
		return nil
	}
	out := make(map[string]string, len(p))
	for k, v := range p {
		out[k] = v
	}
	return out
}
