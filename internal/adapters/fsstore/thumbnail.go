package fsstore

import (
	"context"
	"encoding/hex"
	"errors"
	"io"
	"io/fs"
	"os"
	"strings"

	"studiora/internal/domain/project"
)

const thumbnailCacheDir = ".studiora/cache/media-thumbnails-v1"

// Keys are opaque SHA-256 aliases (v-) or cache content addresses (h-).
func thumbnailCacheLimit(key string) (int64, bool) {
	if len(key) != 66 || key[1] != '-' || strings.ToLower(key) != key {
		return 0, false
	}
	if _, err := hex.DecodeString(key[2:]); err != nil {
		return 0, false
	}
	switch key[0] {
	case 'v':
		return 64, true
	case 'h':
		return 32 << 10, true
	default:
		return 0, false
	}
}

func (s *Store) ReadThumbnailCache(ctx context.Context, layout project.Layout, key string) ([]byte, error) {
	limit, ok := thumbnailCacheLimit(key)
	if !ok {
		return nil, fs.ErrNotExist
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	root, err := openTree(layout.Root)
	if err != nil {
		return nil, err
	}
	defer root.Close()
	cache, err := openDirectory(root, thumbnailCacheDir, false)
	if err != nil {
		return nil, err
	}
	defer cache.Close()
	info, err := cache.Lstat(key)
	if err != nil {
		return nil, err
	}
	if !info.Mode().IsRegular() || info.Size() > limit {
		return nil, fs.ErrNotExist
	}
	file, err := cache.Open(key)
	if err != nil {
		return nil, err
	}
	defer file.Close()
	opened, err := file.Stat()
	if err != nil || !opened.Mode().IsRegular() || !os.SameFile(info, opened) {
		return nil, fs.ErrNotExist
	}
	data, err := io.ReadAll(io.LimitReader(file, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(data)) > limit {
		return nil, fs.ErrNotExist
	}
	return data, nil
}

func (s *Store) WriteThumbnailCache(ctx context.Context, layout project.Layout, key string, data []byte) error {
	limit, ok := thumbnailCacheLimit(key)
	if !ok || len(data) == 0 || int64(len(data)) > limit {
		return fs.ErrInvalid
	}
	// Publish a complete immutable entry, never replacing existing data.
	err := s.WriteFile(ctx, layout.Root, thumbnailCacheDir+"/"+key, data)
	if errors.Is(err, fs.ErrExist) {
		_, err = s.ReadThumbnailCache(ctx, layout, key)
	}
	return err
}
