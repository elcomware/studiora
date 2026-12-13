// Package archive writes export zips.
package archive

import (
	"archive/zip"
	"context"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"

	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

// Zip implements ports.Archiver.
type Zip struct{}

var _ ports.Archiver = Zip{}

// Zip writes a bundle to dest. Every file must sit under the bundle's root
// folder (WordPress and other CMS installers expect a single top folder).
// It writes a temp file and renames, so a failed export never replaces a
// good zip. Files get a fixed timestamp so equal bundles give equal zips.
func (Zip) Zip(ctx context.Context, b export.Bundle, dest string) (int64, error) {
	if err := checkBundle(b); err != nil {
		return 0, err
	}
	if err := os.MkdirAll(filepath.Dir(dest), 0o755); err != nil {
		return 0, err
	}
	tmp, err := os.CreateTemp(filepath.Dir(dest), ".export-*")
	if err != nil {
		return 0, err
	}
	defer os.Remove(tmp.Name())

	stamp := time.Date(2020, 1, 1, 0, 0, 0, 0, time.UTC)
	zw := zip.NewWriter(tmp)
	for _, p := range b.Paths() {
		if err := ctx.Err(); err != nil {
			tmp.Close()
			return 0, err
		}
		h := &zip.FileHeader{Name: p, Method: zip.Deflate, Modified: stamp}
		h.SetMode(0o644)
		w, err := zw.CreateHeader(h)
		if err == nil {
			_, err = w.Write(b.Files[p])
		}
		if err != nil {
			tmp.Close()
			return 0, err
		}
	}
	if err := zw.Close(); err != nil {
		tmp.Close()
		return 0, err
	}
	if err := tmp.Close(); err != nil {
		return 0, err
	}
	// CreateTemp makes 0600 files; an export is handed to other programs
	// (a browser upload, a CMS, a file share), so give it normal bits.
	if err := os.Chmod(tmp.Name(), 0o644); err != nil {
		return 0, err
	}
	if err := os.Rename(tmp.Name(), dest); err != nil {
		return 0, err
	}
	fi, err := os.Stat(dest)
	if err != nil {
		return 0, err
	}
	return fi.Size(), nil
}

// ZipNew is Zip into a folder the user chose: the folder must exist and
// dest must not, so nothing of theirs is replaced.
func (z Zip) ZipNew(ctx context.Context, b export.Bundle, dest string) (int64, error) {
	if fi, err := os.Stat(filepath.Dir(dest)); err != nil || !fi.IsDir() {
		return 0, fmt.Errorf("%s is not a folder", filepath.Dir(dest))
	}
	if _, err := os.Lstat(dest); err == nil {
		return 0, fmt.Errorf("%s already exists; choose another place or remove it first", dest)
	}
	return z.Zip(ctx, b, dest)
}

// checkBundle refuses an empty bundle or one with a file outside its root.
func checkBundle(b export.Bundle) error {
	if b.Root == "" || len(b.Files) == 0 {
		return fmt.Errorf("empty %s bundle", b.Kind)
	}
	if b.Root != path.Base(b.Root) || b.Root == "." || b.Root == ".." {
		return fmt.Errorf("bundle root %q is not a plain folder name", b.Root)
	}
	for p := range b.Files {
		c := path.Clean(p)
		if c != p || !strings.HasPrefix(p, b.Root+"/") || strings.Contains(p, "/../") {
			return fmt.Errorf("bundle file %q is outside %s/", p, b.Root)
		}
	}
	return nil
}

// Folder writes a bundle as the folder parent/<root> and returns its path
// and the bytes written. It never writes into a folder that exists: it
// builds the bundle in a temporary folder beside it and renames that into
// place, so the result is all or nothing.
func (Zip) Folder(ctx context.Context, b export.Bundle, parent string, mkdir bool) (string, int64, error) {
	if err := checkBundle(b); err != nil {
		return "", 0, err
	}
	if mkdir {
		if err := os.MkdirAll(parent, 0o755); err != nil {
			return "", 0, err
		}
	}
	fi, err := os.Stat(parent)
	if err != nil || !fi.IsDir() {
		return "", 0, fmt.Errorf("%s is not a folder", parent)
	}
	dest := filepath.Join(parent, b.Root)
	if _, err := os.Lstat(dest); err == nil {
		return "", 0, fmt.Errorf("%s already exists; choose another place or remove it first", dest)
	}
	tmp, err := os.MkdirTemp(parent, ".export-*")
	if err != nil {
		return "", 0, err
	}
	defer os.RemoveAll(tmp) // left only when something failed
	var n int64
	for _, p := range b.Paths() {
		if err := ctx.Err(); err != nil {
			return "", 0, err
		}
		file := filepath.Join(tmp, filepath.FromSlash(p))
		if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
			return "", 0, err
		}
		if err := os.WriteFile(file, b.Files[p], 0o644); err != nil {
			return "", 0, err
		}
		n += int64(len(b.Files[p]))
	}
	if err := os.Chmod(filepath.Join(tmp, b.Root), 0o755); err != nil {
		return "", 0, err
	}
	if err := os.Rename(filepath.Join(tmp, b.Root), dest); err != nil {
		return "", 0, err
	}
	return dest, n, nil
}
