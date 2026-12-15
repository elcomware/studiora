// Package fsstore stores Studiora projects as plain folders on disk: the
// manifest, the design document, plugin sources and build output.
package fsstore

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// Store implements ports.ProjectStore and ports.DesignStore.
type Store struct {
	mu sync.Mutex // serialises design saves so the revision check is atomic
}

var (
	_ ports.ProjectStore = (*Store)(nil)
	_ ports.DesignStore  = (*Store)(nil)
)

// gitignore keeps disposable runtime state out of the user's version control.
const gitignore = `# Studiora runtime state (rebuilt on start; contains the local database)
.studiora/
exports/
`

// Create writes a new project. It refuses a folder that already has content,
// and removes what it created if any step fails, so a failed create never
// leaves a half project behind.
func (s *Store) Create(ctx context.Context, l project.Layout, m project.Manifest, files map[string][]byte) (err error) {
	if err := m.Validate(); err != nil {
		return err
	}
	for p := range files {
		if !SafeRel(p) {
			return fmt.Errorf("unsafe project path %q", p)
		}
	}
	if fi, statErr := os.Stat(filepath.Dir(l.Root)); statErr != nil || !fi.IsDir() {
		return ports.ErrParentMissing
	}
	existed, err := ensureEmpty(l.Root)
	if err != nil {
		return err
	}
	defer func() {
		if err != nil {
			cleanup(l.Root, existed)
		}
	}()
	for _, d := range l.Dirs(m.Kind) {
		if err = os.MkdirAll(d, 0o755); err != nil {
			return err
		}
	}
	for _, p := range sortedKeys(files) {
		if err = ctx.Err(); err != nil {
			return err
		}
		if err = writeFileAtomic(filepath.Join(l.Root, filepath.FromSlash(p)), files[p]); err != nil {
			return err
		}
	}
	if err = writeFileAtomic(filepath.Join(l.Root, ".gitignore"), []byte(gitignore)); err != nil {
		return err
	}
	return writeJSON(l.Manifest(), m)
}

// Load reads and validates studiora.json from dir.
func (s *Store) Load(_ context.Context, dir string) (project.Manifest, error) {
	root, err := os.OpenRoot(dir)
	if errors.Is(err, fs.ErrNotExist) {
		return project.Manifest{}, ports.ErrNotAProject
	}
	if err != nil {
		return project.Manifest{}, err
	}
	defer root.Close()
	b, err := readRootRegular(root, project.ManifestFile)
	if errors.Is(err, fs.ErrNotExist) {
		return project.Manifest{}, ports.ErrNotAProject
	}
	if err != nil {
		return project.Manifest{}, err
	}
	var m project.Manifest
	if err := json.Unmarshal(b, &m); err != nil {
		return project.Manifest{}, fmt.Errorf("read %s: %w", project.ManifestFile, err)
	}
	return m, m.Validate()
}

// ReadTree reads every regular file under dir. Symlinks are skipped so a
// link can never pull files from outside the project into an export.
func (s *Store) ReadTree(ctx context.Context, dir string) (map[string][]byte, error) {
	files := map[string][]byte{}
	root, err := openTree(dir)
	if errors.Is(err, fs.ErrNotExist) {
		return files, nil
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	err = fs.WalkDir(root.FS(), ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if !d.Type().IsRegular() {
			return nil
		}
		b, err := readRootRegular(root, filepath.FromSlash(p))
		if err == nil {
			files[p] = b
		}
		return err
	})
	return files, err
}

// WriteTree makes dir hold exactly files. It syncs in place, each file
// through temp file and rename, rather than swapping the folder, because a
// running CMS may have the folder mounted.
func (s *Store) WriteTree(ctx context.Context, dir string, files map[string][]byte) error {
	for p := range files {
		if !SafeRel(p) {
			return fmt.Errorf("unsafe path %q", p)
		}
	}
	target := filepath.Base(dir)
	build := filepath.Dir(dir)
	state := filepath.Dir(build)
	if !filepath.IsAbs(dir) || !SafeRel(target) || !filepath.IsLocal(target) ||
		filepath.Base(build) != "build" || filepath.Base(state) != ".studiora" ||
		filepath.Clean(dir) != dir {
		return fmt.Errorf("tree replacement requires a managed build folder: %q", dir)
	}
	projectRoot, err := openTree(filepath.Dir(state))
	if err != nil {
		return err
	}
	defer projectRoot.Close()
	root, err := openDirectory(projectRoot, ".studiora/build/"+target, true)
	if err != nil {
		return err
	}
	defer root.Close()
	for _, p := range sortedKeys(files) {
		if err := ctx.Err(); err != nil {
			return err
		}
		target := filepath.FromSlash(p)
		if old, err := readRootRegular(root, target); err == nil && string(old) == string(files[p]) {
			continue
		}
		if err := writeRootAtomic(root, target, files[p]); err != nil {
			return err
		}
	}
	// Remove what is no longer part of the tree, deepest first.
	var stale []string
	err = fs.WalkDir(root.FS(), ".", func(p string, d fs.DirEntry, err error) error {
		if err != nil || p == "." {
			return err
		}
		rel := p
		if d.IsDir() {
			if !hasPrefixDir(files, rel) {
				stale = append(stale, p)
				return fs.SkipDir
			}
			return nil
		}
		if _, keep := files[rel]; !keep {
			stale = append(stale, p)
		}
		return nil
	})
	if err != nil {
		return err
	}
	for i := len(stale) - 1; i >= 0; i-- {
		if err := root.RemoveAll(filepath.FromSlash(stale[i])); err != nil {
			return err
		}
	}
	return nil
}

func hasPrefixDir(files map[string][]byte, dir string) bool {
	for p := range files {
		if strings.HasPrefix(p, dir+"/") {
			return true
		}
	}
	return false
}

// LoadDesign reads design/site.json.
func (s *Store) LoadDesign(_ context.Context, l project.Layout) (design.Document, error) {
	root, err := os.OpenRoot(l.Root)
	if err != nil {
		return design.Document{}, err
	}
	defer root.Close()
	return loadDesign(root)
}

func loadDesign(root *os.Root) (design.Document, error) {
	b, err := readRootRegular(root, filepath.FromSlash(project.DesignFile))
	if err != nil {
		return design.Document{}, err
	}
	var d design.Document
	if err := json.Unmarshal(b, &d); err != nil {
		return design.Document{}, fmt.Errorf("read %s: %w", project.DesignFile, err)
	}
	if d.Schema > design.SchemaVersion {
		return design.Document{}, fmt.Errorf("%s was written by a newer Studiora (schema %d)", project.DesignFile, d.Schema)
	}
	return d, nil
}

// SaveDesign writes doc when doc.Revision matches the stored revision and
// returns it with the next revision; otherwise ErrConflict.
func (s *Store) SaveDesign(_ context.Context, l project.Layout, doc design.Document) (design.Document, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	root, err := os.OpenRoot(l.Root)
	if err != nil {
		return design.Document{}, err
	}
	defer root.Close()
	cur, err := loadDesign(root)
	switch {
	case errors.Is(err, fs.ErrNotExist):
		cur.Revision = doc.Revision
	case err != nil:
		return design.Document{}, err
	}
	if cur.Revision != doc.Revision {
		return design.Document{}, ports.ErrConflict
	}
	doc.Revision++
	doc.Schema = design.SchemaVersion
	b, err := json.MarshalIndent(doc, "", "  ")
	if err != nil {
		return design.Document{}, err
	}
	return doc, writeRootAtomic(root, filepath.FromSlash(project.DesignFile), append(b, '\n'))
}

// openTree refuses a linked tree root. Once opened, the root also keeps
// walking, reading, writing, and pruning from traversing outside the tree.
func openTree(dir string) (*os.Root, error) {
	info, err := os.Lstat(dir)
	if err != nil {
		return nil, err
	}
	if !info.IsDir() {
		return nil, fmt.Errorf("%s is not a real directory", dir)
	}
	return os.OpenRoot(dir)
}

func readRootRegular(root *os.Root, name string) ([]byte, error) {
	info, err := root.Lstat(name)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() {
		return nil, fmt.Errorf("%s is not a regular file", name)
	}
	return root.ReadFile(name)
}

// writeRootAtomic keeps the temporary file and rename inside the open root.
func writeRootAtomic(root *os.Root, name string, data []byte) error {
	dir := filepath.Dir(name)
	if err := root.MkdirAll(dir, 0o755); err != nil {
		return err
	}
	parent, err := root.OpenRoot(dir)
	if err != nil {
		return err
	}
	defer parent.Close()
	temp := ".tmp-" + rand.Text()
	file, err := parent.OpenFile(temp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return err
	}
	defer parent.Remove(temp)
	if _, err := file.Write(data); err != nil {
		file.Close()
		return err
	}
	if err := file.Chmod(0o644); err != nil {
		file.Close()
		return err
	}
	if err := file.Sync(); err != nil {
		file.Close()
		return err
	}
	if err := file.Close(); err != nil {
		return err
	}
	return parent.Rename(temp, filepath.Base(name))
}

// SafeRel reports whether a slash-separated relative path stays inside its
// root.
func SafeRel(p string) bool {
	if p == "" || strings.HasPrefix(p, "/") || strings.Contains(p, `\`) || strings.Contains(p, ":") {
		return false
	}
	c := path.Clean(p)
	return c == p && c != "." && c != ".." && !strings.HasPrefix(c, "../")
}

func ensureEmpty(dir string) (existed bool, err error) {
	entries, err := os.ReadDir(dir)
	switch {
	case errors.Is(err, fs.ErrNotExist):
		return false, nil
	case err != nil:
		return false, err
	case len(entries) > 0:
		return true, ports.ErrFolderNotEmpty
	}
	return true, nil
}

// cleanup undoes a failed Create. If the folder existed (it was empty) only
// its new contents go; otherwise the folder itself goes.
func cleanup(root string, existed bool) {
	if !existed {
		_ = os.RemoveAll(root)
		return
	}
	entries, _ := os.ReadDir(root)
	for _, e := range entries {
		_ = os.RemoveAll(filepath.Join(root, e.Name()))
	}
}

func writeJSON(p string, v any) error {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return writeFileAtomic(p, append(b, '\n'))
}

// writeFileAtomic writes via a temp file and rename so a crash never leaves
// a truncated file.
func writeFileAtomic(p string, data []byte) error {
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(filepath.Dir(p), ".tmp-*")
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Chmod(0o644); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return os.Rename(tmp.Name(), p)
}

func sortedKeys(m map[string][]byte) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out) // deterministic order keeps failures reproducible
	return out
}
