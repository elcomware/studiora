// Package pluginfs materialises the embedded Studiora plugin on disk so the
// local WordPress runtime can mount it.
package pluginfs

import (
	"crypto/sha256"
	"encoding/hex"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
)

// Extract writes the plugin into <cacheDir>/studiora-<hash> and returns that
// path. The hash covers every file's path and bytes, so a new app version
// gets a fresh folder and an unchanged one is reused without rewriting.
func Extract(src fs.FS, cacheDir string) (string, error) {
	sum, err := hashFS(src)
	if err != nil {
		return "", err
	}
	dst := filepath.Join(cacheDir, "studiora-"+sum[:12])
	if _, err := os.Stat(filepath.Join(dst, ".complete")); err == nil {
		return dst, nil
	}
	if err := os.MkdirAll(cacheDir, 0o755); err != nil {
		return "", err
	}
	tmp, err := os.MkdirTemp(cacheDir, ".plugin-*")
	if err != nil {
		return "", err
	}
	defer os.RemoveAll(tmp)
	if err := os.CopyFS(tmp, src); err != nil {
		return "", err
	}
	if err := os.WriteFile(filepath.Join(tmp, ".complete"), nil, 0o644); err != nil {
		return "", err
	}
	_ = os.RemoveAll(dst)
	if err := os.Rename(tmp, dst); err != nil {
		return "", err
	}
	return dst, nil
}

func hashFS(src fs.FS) (string, error) {
	var files []string
	err := fs.WalkDir(src, ".", func(p string, d fs.DirEntry, err error) error {
		if err == nil && !d.IsDir() {
			files = append(files, p)
		}
		return err
	})
	if err != nil {
		return "", err
	}
	sort.Strings(files)
	h := sha256.New()
	for _, p := range files {
		io.WriteString(h, p+"\x00")
		f, err := src.Open(p)
		if err != nil {
			return "", err
		}
		_, err = io.Copy(h, f)
		f.Close()
		if err != nil {
			return "", err
		}
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}
