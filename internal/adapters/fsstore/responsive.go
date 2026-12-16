package fsstore

import (
	"context"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"os"
	"path"
	"strings"

	"studiora/internal/domain/project"
)

const responsiveCacheDir = ".studiora/cache/responsive-v1"

func validResponsiveName(name string) bool {
	suffix := path.Ext(name)
	if suffix != ".jpg" && suffix != ".png" && suffix != ".json" {
		return false
	}
	key := strings.TrimSuffix(name, suffix)
	if len(key) != 64 || strings.ToLower(key) != key {
		return false
	}
	_, err := hex.DecodeString(key)
	return err == nil
}

func (s *Store) OpenResponsiveCache(ctx context.Context, l project.Layout, name string) (io.ReadSeekCloser, error) {
	if !validResponsiveName(name) {
		return nil, fs.ErrNotExist
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	root, leaf, err := fileParent(l.Root, responsiveCacheDir+"/"+name, false)
	if err != nil {
		return nil, err
	}
	defer root.Close()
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
		return nil, fs.ErrNotExist
	}
	return file, nil
}

func (s *Store) WriteResponsiveCache(ctx context.Context, l project.Layout, name string, data []byte) error {
	if !validResponsiveName(name) || len(data) > 10<<20 {
		return fs.ErrInvalid
	}
	err := s.WriteFile(ctx, l.Root, responsiveCacheDir+"/"+name, data)
	if errors.Is(err, fs.ErrExist) {
		file, openErr := s.OpenResponsiveCache(ctx, l, name)
		if openErr != nil {
			return openErr
		}
		n, seekErr := file.Seek(0, io.SeekEnd)
		closeErr := file.Close()
		if seekErr != nil || n != int64(len(data)) {
			return fs.ErrInvalid
		}
		return closeErr
	}
	return err
}
