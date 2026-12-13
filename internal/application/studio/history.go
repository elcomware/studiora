package studio

import (
	"context"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
	"time"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

// Design history (R22, atlas screen 36): named versions of design/site.json
// kept in the project's .studiora/history folder. Restoring one saves it
// as the newest revision, after keeping the current design as a version,
// so a restore can itself be undone.

// Version is one saved version of the design.
type Version struct {
	ID       string    `json:"id"`
	Name     string    `json:"name"`
	At       time.Time `json:"at"`
	Revision int       `json:"revision"`
}

type versionFile struct {
	Version
	Design design.Document `json:"design"`
}

// MaxVersionName is the longest version name kept.
const MaxVersionName = 80

func (s *Service) history(ctx context.Context, dir string) (map[string][]byte, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return nil, err
	}
	if !m.Kind.HasDesign() {
		return nil, ErrNoDesign
	}
	return s.Store.ReadTree(ctx, project.Layout{Root: dir}.History())
}

// Versions lists the saved versions, newest first. A damaged file is left
// out rather than failing the list.
func (s *Service) Versions(ctx context.Context, dir string) ([]Version, error) {
	files, err := s.history(ctx, dir)
	if err != nil {
		return nil, err
	}
	out := []Version{}
	for name, data := range files {
		var f versionFile
		if !strings.HasSuffix(name, ".json") || strings.Contains(name, "/") || json.Unmarshal(data, &f) != nil || f.ID+".json" != name {
			continue
		}
		out = append(out, f.Version)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID > out[j].ID })
	return out, nil
}

// SaveVersion keeps the current saved design under a name.
func (s *Service) SaveVersion(ctx context.Context, dir, name string) (Version, error) {
	files, err := s.history(ctx, dir)
	if err != nil {
		return Version{}, err
	}
	doc, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		return Version{}, err
	}
	return s.keep(ctx, dir, files, doc, name)
}

func (s *Service) keep(ctx context.Context, dir string, files map[string][]byte, doc design.Document, name string) (Version, error) {
	name = clipName(name, "Untitled version")
	at, id := s.newID(files)
	v := Version{ID: id, Name: name, At: at, Revision: doc.Revision}
	data, err := json.MarshalIndent(versionFile{Version: v, Design: doc}, "", "  ")
	if err != nil {
		return Version{}, err
	}
	next := make(map[string][]byte, len(files)+1)
	for k, b := range files {
		next[k] = b
	}
	next[id+".json"] = data
	if err := s.Store.WriteTree(ctx, project.Layout{Root: dir}.History(), next); err != nil {
		return Version{}, err
	}
	return v, nil
}

// clipName trims a name the user typed, caps it at MaxVersionName
// characters, and falls back when nothing is left.
func clipName(name, fallback string) string {
	name = strings.TrimSpace(name)
	if name == "" {
		return fallback
	}
	if r := []rune(name); len(r) > MaxVersionName {
		name = strings.TrimSpace(string(r[:MaxVersionName]))
	}
	return name
}

// newID names a new entry after the time, which sorts it, moved on a
// nanosecond at a time until no "<id>.json" in files has it.
func (s *Service) newID(files map[string][]byte) (time.Time, string) {
	at := s.Clock.Now().UTC()
	id := at.Format("20060102-150405.000000000")
	for files[id+".json"] != nil {
		at = at.Add(time.Nanosecond)
		id = at.Format("20060102-150405.000000000")
	}
	return at, id
}

// RestoreVersion makes a saved version the current design: the current
// design is kept as a version first ("Before restoring …"), then the
// restored one is saved on top of the current revision.
func (s *Service) RestoreVersion(ctx context.Context, dir, id string) (SaveResult, error) {
	files, err := s.history(ctx, dir)
	if err != nil {
		return SaveResult{}, err
	}
	data, ok := files[id+".json"]
	if !ok || strings.ContainsAny(id, `/\`) {
		return SaveResult{}, fmt.Errorf("no version %q", id)
	}
	var f versionFile
	if err := json.Unmarshal(data, &f); err != nil {
		return SaveResult{}, fmt.Errorf("version %q cannot be read: %w", id, err)
	}
	cur, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		return SaveResult{}, err
	}
	if _, err := s.keep(ctx, dir, files, cur, "Before restoring “"+f.Name+"”"); err != nil {
		return SaveResult{}, err
	}
	f.Design.Revision = cur.Revision
	return s.SaveDesign(ctx, dir, f.Design)
}

// DeleteVersion removes a saved version.
func (s *Service) DeleteVersion(ctx context.Context, dir, id string) error {
	files, err := s.history(ctx, dir)
	if err != nil {
		return err
	}
	if _, ok := files[id+".json"]; !ok || strings.ContainsAny(id, `/\`) {
		return fmt.Errorf("no version %q", id)
	}
	delete(files, id+".json")
	return s.Store.WriteTree(ctx, project.Layout{Root: dir}.History(), files)
}

// CompareVersion lists what changed from a kept version to the current
// saved design.
func (s *Service) CompareVersion(ctx context.Context, dir, id string) ([]design.Change, error) {
	files, err := s.history(ctx, dir)
	if err != nil {
		return nil, err
	}
	data, ok := files[id+".json"]
	if !ok || strings.ContainsAny(id, `/\`) {
		return nil, fmt.Errorf("no version %q", id)
	}
	var f versionFile
	if err := json.Unmarshal(data, &f); err != nil {
		return nil, fmt.Errorf("version %q cannot be read: %w", id, err)
	}
	cur, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		return nil, err
	}
	out := design.Diff(f.Design, cur)
	if out == nil {
		out = []design.Change{}
	}
	return out, nil
}
