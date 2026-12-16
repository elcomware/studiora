package studio

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"reflect"
	"sort"
	"strings"
	"time"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

// Design history (R22, atlas screen 36): named versions of design/site.json
// kept in the project's design/history folder. Restoring one saves it
// as the newest revision, after keeping the current design as a version,
// so a restore can itself be undone.

// Version is one saved version of the design.
type Version struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	At          time.Time `json:"at"`
	Revision    int       `json:"revision"`
	Draft       bool      `json:"draft,omitempty"`
	Interrupted bool      `json:"interrupted,omitempty"`
}

type versionFile struct {
	Version
	Design design.Document `json:"design"`
}

// MaxVersionName is the longest version name kept.
const MaxVersionName = 80

const (
	historyTimeFormat = "20060102-150405.000000000"
	historyMigrated   = ".legacy-imported"
	historyMarker     = "1\n"
)

func historyPath(name string) string    { return "design/history/" + name }
func historyTombstone(id string) string { return ".deleted-" + id }

func validHistoryID(id string) bool {
	at, err := time.Parse(historyTimeFormat, id)
	return err == nil && at.Format(historyTimeFormat) == id
}
func decodeVersion(name string, data []byte) (versionFile, bool) {
	var f versionFile
	id, ok := strings.CutSuffix(name, ".json")
	if !ok || !validHistoryID(id) || json.Unmarshal(data, &f) != nil || f.ID != id || f.Design.Schema == 0 || f.Revision != f.Design.Revision {
		return versionFile{}, false
	}
	return f, true
}
func visibleVersion(files map[string][]byte, id string) (versionFile, error) {
	if !validHistoryID(id) || string(files[historyTombstone(id)]) == historyMarker {
		return versionFile{}, fmt.Errorf("no version %q", id)
	}
	f, ok := decodeVersion(id+".json", files[id+".json"])
	if !ok {
		return versionFile{}, fmt.Errorf("version %q cannot be read", id)
	}
	if err := f.Design.CheckReadableSchema(); err != nil {
		return versionFile{}, fmt.Errorf("version %q: %w", id, err)
	}
	return f, nil
}

// history runs under the project lock, including migration. A partial
// copy can be resumed, and old snapshots are not written or cleaned up.
func (s *Service) history(ctx context.Context, dir string) (map[string][]byte, error) {
	m, err := s.Store.Load(ctx, dir)
	if err != nil {
		return nil, err
	}
	if !m.Kind.HasDesign() {
		return nil, ErrNoDesign
	}
	l := project.Layout{Root: dir}
	files, err := s.Store.ReadTree(ctx, l.History())
	if err != nil {
		return nil, err
	}
	marker, imported := files[historyMigrated]
	if imported && string(marker) != historyMarker {
		return nil, fmt.Errorf("invalid design history migration marker")
	}
	// Older builds may have kept more versions after the first import.
	// A marker verifies the migration format, not that the source is frozen.
	legacy, err := s.Store.ReadTree(ctx, l.LegacyHistory())
	if err != nil {
		return nil, err
	}
	if len(legacy) == 0 {
		return files, nil
	}
	for name, data := range legacy {
		f, ok := decodeVersion(name, data)
		if !ok || string(files[historyTombstone(f.ID)]) == historyMarker {
			continue
		}
		old, exists := files[name]
		if !exists {
			err := s.Store.WriteFile(ctx, dir, historyPath(name), data)
			if err == nil {
				files[name] = data
				continue
			}
			if !errors.Is(err, fs.ErrExist) {
				return nil, fmt.Errorf("import design version %q: %w", name, err)
			}
			current, err := s.Store.ReadTree(ctx, l.History())
			if err != nil {
				return nil, err
			}
			if string(current[historyTombstone(f.ID)]) == historyMarker {
				continue
			}
			old = current[name]
		}
		// A valid durable copy wins; never replace bytes in either location.
		if _, valid := decodeVersion(name, old); !valid {
			return nil, fmt.Errorf("design history migration conflict for %q; neither snapshot changed", name)
		}
	}
	if !imported {
		if err := s.Store.WriteFile(ctx, dir, historyPath(historyMigrated), []byte(historyMarker)); err != nil && !errors.Is(err, fs.ErrExist) {
			return nil, fmt.Errorf("complete design history migration: %w", err)
		}
	}
	// Read markers again so an independently completed migration or deletion
	// cannot be mistaken for a successful merge of stale snapshots.
	current, err := s.Store.ReadTree(ctx, l.History())
	if err != nil {
		return nil, err
	}
	if string(current[historyMigrated]) != historyMarker {
		return nil, fmt.Errorf("invalid design history migration marker")
	}
	return current, nil
}

// Versions lists the saved versions, newest first. A damaged file is left
// out rather than failing the list.
func (s *Service) Versions(ctx context.Context, dir string) ([]Version, error) {
	defer s.lockProject(dir)()
	files, err := s.history(ctx, dir)
	if err != nil {
		return nil, err
	}
	out := []Version{}
	for name, data := range files {
		f, ok := decodeVersion(name, data)
		if !ok || string(files[historyTombstone(f.ID)]) == historyMarker {
			continue
		}
		out = append(out, f.Version)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].ID > out[j].ID })
	return out, nil
}

// SaveVersion keeps the current saved design under a name.
func (s *Service) SaveVersion(ctx context.Context, dir, name string) (Version, error) {
	defer s.lockProject(dir)()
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

// KeepDraft preserves an unsaved copy without running design validation or
// changing the current revision. An unfinished draft must still be recoverable.
func (s *Service) KeepDraft(ctx context.Context, dir, name string, doc design.Document) (Version, error) {
	if err := doc.CheckReadableSchema(); err != nil {
		return Version{}, err
	}
	defer s.lockProject(dir)()
	files, err := s.history(ctx, dir)
	if err != nil {
		return Version{}, err
	}
	doc.Schema = design.SchemaVersion
	return s.keepKind(ctx, dir, files, doc, name, true, false)
}

// KeepInterruptedDraft preserves an uncommitted native shutdown draft in
// the existing private history. It neither rewrites nor validates the design.
func (s *Service) KeepInterruptedDraft(ctx context.Context, dir, name string, doc design.Document) (Version, error) {
	if err := doc.CheckReadableSchema(); err != nil {
		return Version{}, err
	}
	defer s.lockProject(dir)()
	files, err := s.history(ctx, dir)
	if err != nil {
		return Version{}, err
	}
	doc.Schema = design.SchemaVersion
	return s.keepKind(ctx, dir, files, doc, name, true, true)
}

// LatestInterruptedDraft describes the newest distinct interrupted draft,
// without applying it or reading older copies as new notices after a save.
func (s *Service) LatestInterruptedDraft(ctx context.Context, dir string) (*Version, error) {
	defer s.lockProject(dir)()
	manifest, err := s.Store.Load(ctx, dir)
	if err != nil {
		return nil, err
	}
	if !manifest.Kind.HasDesign() {
		return nil, ErrNoDesign
	}
	layout := project.Layout{Root: dir}
	// Marked copies are always written into the current history directory.
	// Opening Studio should not migrate legacy history merely to look for one.
	files, err := s.Store.ReadTree(ctx, layout.History())
	if err != nil {
		return nil, err
	}
	var latest versionFile
	for name, data := range files {
		if id, ok := strings.CutSuffix(name, ".json"); !ok || id <= latest.ID {
			continue
		}
		if f, ok := decodeVersion(name, data); ok && f.Draft && f.Interrupted &&
			string(files[historyTombstone(f.ID)]) != historyMarker {
			latest = f
		}
	}
	if latest.ID == "" {
		return nil, nil
	}
	if err := latest.Design.CheckReadableSchema(); err != nil {
		return nil, fmt.Errorf("interrupted copy %q: %w", latest.Name, err)
	}
	current, err := s.Designs.LoadDesign(ctx, layout)
	if err != nil {
		return nil, err
	}
	// Revision is a concurrency token rather than an authored field. A
	// later saved copy of the same content is not interrupted work.
	latest.Design.Revision = current.Revision
	if reflect.DeepEqual(latest.Design, current) {
		return nil, nil
	}
	return &latest.Version, nil
}

// ReadVersion returns a copy to read or edit, without restoring it on disk.
func (s *Service) ReadVersion(ctx context.Context, dir, id string) (design.Document, error) {
	defer s.lockProject(dir)()
	files, err := s.history(ctx, dir)
	if err != nil {
		return design.Document{}, err
	}
	version, err := visibleVersion(files, id)
	return version.Design, err
}

func (s *Service) keep(ctx context.Context, dir string, files map[string][]byte, doc design.Document, name string) (Version, error) {
	return s.keepKind(ctx, dir, files, doc, name, false, false)
}

func (s *Service) keepKind(ctx context.Context, dir string, files map[string][]byte, doc design.Document, name string, draft, interrupted bool) (Version, error) {
	name = clipName(name, "Untitled version")
	for {
		at, id := s.newID(files)
		v := Version{ID: id, Name: name, At: at, Revision: doc.Revision, Draft: draft, Interrupted: interrupted}
		data, err := json.MarshalIndent(versionFile{Version: v, Design: doc}, "", "  ")
		if err != nil {
			return Version{}, err
		}
		err = s.Store.WriteFile(ctx, dir, historyPath(id+".json"), data)
		if errors.Is(err, fs.ErrExist) {
			files[id+".json"] = data
			continue
		}
		if err != nil {
			return Version{}, err
		}
		return v, nil
	}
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
	id := at.Format(historyTimeFormat)
	for {
		_, exists := files[id+".json"]
		_, deleted := files[historyTombstone(id)]
		if !exists && !deleted {
			break
		}
		at = at.Add(time.Nanosecond)
		id = at.Format(historyTimeFormat)
	}
	return at, id
}

// RestoreVersion makes a saved version the current design: the current
// design is kept as a version first ("Before restoring …"), then the
// restored one is saved on top of the current revision.
func (s *Service) RestoreVersion(ctx context.Context, dir, id string) (SaveResult, error) {
	defer s.lockProject(dir)()
	files, err := s.history(ctx, dir)
	if err != nil {
		return SaveResult{}, err
	}
	f, err := visibleVersion(files, id)
	if err != nil {
		return SaveResult{}, err
	}
	cur, err := s.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		return SaveResult{}, err
	}
	if _, err := s.keep(ctx, dir, files, cur, "Before restoring “"+f.Name+"”"); err != nil {
		return SaveResult{}, err
	}
	f.Design.Revision = cur.Revision
	return s.saveDesign(ctx, dir, f.Design)
}

// DeleteVersion removes a saved version.
func (s *Service) DeleteVersion(ctx context.Context, dir, id string) error {
	defer s.lockProject(dir)()
	files, err := s.history(ctx, dir)
	if err != nil {
		return err
	}
	if _, err := visibleVersion(files, id); err != nil {
		return err
	}
	// Record the deletion before unlinking so that an interrupted cleanup
	// or even a stale migration cannot resurrect a requested removal.
	if err := s.Store.WriteFile(ctx, dir, historyPath(historyTombstone(id)), []byte(historyMarker)); err != nil {
		return fmt.Errorf("record deleted design version: %w", err)
	}
	if err := s.Store.RemoveFile(ctx, dir, historyPath(id+".json")); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("design version removed from history but its snapshot could not be unlinked: %w", err)
	}
	return nil
}

// CompareVersion lists what changed from a kept version to the current
// saved design.
func (s *Service) CompareVersion(ctx context.Context, dir, id string) ([]design.Change, error) {
	defer s.lockProject(dir)()
	files, err := s.history(ctx, dir)
	if err != nil {
		return nil, err
	}
	f, err := visibleVersion(files, id)
	if err != nil {
		return nil, err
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
