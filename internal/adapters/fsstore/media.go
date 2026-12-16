package fsstore

import (
	"context"
	"errors"
	"io"
	"io/fs"
	"os"
	"strings"

	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// ListMedia inventories regular files under design/assets without opening them.
func (s *Store) ListMedia(ctx context.Context, l project.Layout) (map[string]ports.MediaInfo, error) {
	files := map[string]ports.MediaInfo{}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	root, err := mediaRoot(l)
	if errors.Is(err, fs.ErrNotExist) {
		return files, nil
	}
	if err != nil {
		return nil, err
	}
	defer root.Close()
	err = fs.WalkDir(root.FS(), ".", func(name string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if !entry.Type().IsRegular() {
			return nil
		}
		info, err := entry.Info()
		if err == nil && info.Mode().IsRegular() {
			files[name] = ports.MediaInfo{Size: info.Size(), Modified: info.ModTime()}
		}
		return err
	})
	return files, err
}

// OpenMedia opens just the selected regular file. Parent-directory handles
// keep lookup inside the actual project even if the tree is moved concurrently.
func (s *Store) OpenMedia(ctx context.Context, l project.Layout, name string) (io.ReadSeekCloser, error) {
	if !SafeRel(name) || strings.ContainsRune(name, 0) {
		return nil, fs.ErrNotExist
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	root, err := mediaRoot(l)
	if err != nil {
		return nil, err
	}
	defer func() { _ = root.Close() }()
	parts := strings.Split(name, "/")
	for _, part := range parts[:len(parts)-1] {
		next, err := realChildRoot(root, part)
		if err != nil {
			return nil, err
		}
		_ = root.Close()
		root = next
	}
	leaf := parts[len(parts)-1]
	before, err := root.Lstat(leaf)
	if err != nil {
		return nil, err
	}
	if !before.Mode().IsRegular() {
		return nil, fs.ErrNotExist
	}
	file, err := root.Open(leaf)
	if err != nil {
		return nil, err
	}
	opened, err := file.Stat()
	if err != nil || !opened.Mode().IsRegular() || !os.SameFile(before, opened) {
		_ = file.Close()
		if err != nil {
			return nil, err
		}
		return nil, fs.ErrNotExist
	}
	return file, nil
}

func mediaRoot(l project.Layout) (*os.Root, error) {
	root, err := openTree(l.Root)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	design, err := realChildRoot(root, "design")
	if err != nil {
		return nil, err
	}
	defer design.Close()
	return realChildRoot(design, "assets")
}

// Refuse links, then verify the open handle corresponds to the directory
// we checked. A concurrent replacement is not accepted as the checked entry.
func realChildRoot(parent *os.Root, name string) (*os.Root, error) {
	before, err := parent.Lstat(name)
	if err != nil {
		return nil, err
	}
	if !before.IsDir() {
		return nil, fs.ErrNotExist
	}
	child, err := parent.OpenRoot(name)
	if err != nil {
		return nil, err
	}
	opened, err := child.Stat(".")
	if err != nil || !os.SameFile(before, opened) {
		_ = child.Close()
		if err != nil {
			return nil, err
		}
		return nil, fs.ErrNotExist
	}
	return child, nil
}
