package fsstore

import (
	"context"
	"crypto/rand"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"strings"
)

// openDirectory descends below an anchored real directory without accepting
// linked subdirectories. Each step holds its own root before walking deeper.
func openDirectory(root *os.Root, name string, create bool) (*os.Root, error) {
	if name == "." {
		return root.OpenRoot(".")
	}
	if !SafeRel(name) || !filepath.IsLocal(filepath.FromSlash(name)) {
		return nil, fmt.Errorf("invalid directory %q", name)
	}
	p := root
	defer func() {
		if p != root {
			_ = p.Close()
		}
	}()
	for _, part := range strings.Split(name, "/") {
		info, err := p.Lstat(part)
		if create && errors.Is(err, fs.ErrNotExist) {
			if err = p.Mkdir(part, 0755); err != nil && !errors.Is(err, fs.ErrExist) {
				return nil, err
			}
			info, err = p.Lstat(part)
		}
		if err != nil {
			return nil, err
		}
		if !info.IsDir() {
			return nil, fmt.Errorf("%q is not a real directory", part)
		}
		child, err := p.OpenRoot(part)
		if err != nil {
			return nil, err
		}
		opened, err := child.Stat(".")
		if err != nil || !os.SameFile(info, opened) {
			_ = child.Close()
			return nil, fmt.Errorf("directory %q changed while opening", part)
		}
		if p != root {
			_ = p.Close()
		}
		p = child
	}
	return p.OpenRoot(".")
}

func fileParent(rootDir, name string, create bool) (*os.Root, string, error) {
	if !SafeRel(name) || !filepath.IsLocal(filepath.FromSlash(name)) {
		return nil, "", fmt.Errorf("invalid file path %q", name)
	}
	root, err := openTree(rootDir)
	if err != nil {
		return nil, "", err
	}
	defer root.Close()
	parent, err := openDirectory(root, path.Dir(name), create)
	return parent, path.Base(name), err
}

// WriteFile publishes complete bytes without replacing any existing entry.
// A hard link from a flushed sibling publishes the destination atomically.
// Filesystems without hard links fail without writing a partial destination
// or falling back to a rename that could replace an unrelated file.
func (s *Store) WriteFile(ctx context.Context, rootDir, name string, data []byte) error {
	return writeNewFile(ctx, rootDir, name, data, 0644)
}

func writeNewFile(ctx context.Context, rootDir, name string, data []byte, mode fs.FileMode) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	parent, base, err := fileParent(rootDir, name, true)
	if err != nil {
		return err
	}
	defer parent.Close()
	tmp := ".tmp-" + rand.Text()
	f, err := parent.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0600)
	if err != nil {
		return err
	}
	defer parent.Remove(tmp)
	defer f.Close()
	if _, err := f.Write(data); err != nil {
		return err
	}
	if err := f.Chmod(mode); err != nil {
		return err
	}
	if err := f.Sync(); err != nil {
		return err
	}
	if err := f.Close(); err != nil {
		return err
	}
	if err := ctx.Err(); err != nil {
		return err
	}
	return parent.Link(tmp, base)
}

// RemoveFile removes one exact regular path, never a linked leaf or a tree.
func (s *Store) RemoveFile(ctx context.Context, rootDir, name string) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	parent, base, err := fileParent(rootDir, name, false)
	if err != nil {
		return err
	}
	defer parent.Close()
	info, err := parent.Lstat(base)
	if err != nil {
		return err
	}
	if !info.Mode().IsRegular() {
		return fmt.Errorf("%q is not a regular file", name)
	}
	return parent.Remove(base)
}
