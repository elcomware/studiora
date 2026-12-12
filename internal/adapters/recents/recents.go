// Package recents keeps the recent projects list in a JSON file in the
// user's config folder.
package recents

import (
	"context"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
	"sync"

	"studiora/internal/ports"
)

// Max is how many projects the list remembers.
const Max = 20

// File implements ports.RecentProjects.
type File struct {
	Path string
	mu   sync.Mutex
}

var _ ports.RecentProjects = (*File)(nil)

func (f *File) List(context.Context) ([]ports.RecentEntry, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.read()
}

func (f *File) Touch(_ context.Context, e ports.RecentEntry) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	list, err := f.read()
	if err != nil {
		return err
	}
	out := []ports.RecentEntry{e}
	for _, x := range list {
		if x.Dir != e.Dir {
			out = append(out, x)
		}
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].OpenedAt.After(out[j].OpenedAt) })
	if len(out) > Max {
		out = out[:Max]
	}
	return f.write(out)
}

func (f *File) Forget(_ context.Context, dir string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	list, err := f.read()
	if err != nil {
		return err
	}
	out := list[:0]
	for _, x := range list {
		if x.Dir != dir {
			out = append(out, x)
		}
	}
	return f.write(out)
}

// read treats a missing or corrupt file as an empty list: losing the recent
// list must never stop the app from opening.
func (f *File) read() ([]ports.RecentEntry, error) {
	b, err := os.ReadFile(f.Path)
	if errors.Is(err, fs.ErrNotExist) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var list []ports.RecentEntry
	if json.Unmarshal(b, &list) != nil {
		return nil, nil
	}
	return list, nil
}

func (f *File) write(list []ports.RecentEntry) error {
	if err := os.MkdirAll(filepath.Dir(f.Path), 0o755); err != nil {
		return err
	}
	b, err := json.MarshalIndent(list, "", "  ")
	if err != nil {
		return err
	}
	tmp := f.Path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return err
	}
	return os.Rename(tmp, f.Path)
}
