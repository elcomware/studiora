// Package archive writes export zips.
package archive

import (
	"archive/zip"
	"context"
	"fmt"
	"os"
	"path"
	"path/filepath"
	"slices"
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
			_, err = b.WriteFile(ctx, p, w)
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
	if err := ctx.Err(); err != nil {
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
	if b.Root == "" || len(b.Files)+len(b.Media) == 0 {
		return fmt.Errorf("empty %s bundle", b.Kind)
	}
	if !portableComponent(b.Root) {
		return fmt.Errorf("bundle root %q is not a plain folder name", b.Root)
	}
	for p := range b.Media {
		if _, ok := b.Files[p]; ok {
			return fmt.Errorf("bundle file %q has two sources", p)
		}
	}
	for _, p := range b.Paths() {
		c := path.Clean(p)
		if c != p || !strings.HasPrefix(p, b.Root+"/") {
			return fmt.Errorf("bundle file %q is outside %s/", p, b.Root)
		}
		for _, part := range strings.Split(p, "/") {
			if !portableComponent(part) {
				return fmt.Errorf("bundle file %q has a non-portable name", p)
			}
		}
	}
	return nil
}

// portableComponent treats ZIP names as slash-separated even on Windows:
// each component must also be representable as a normal Windows filename.
func portableComponent(part string) bool {
	if part == "" || strings.HasSuffix(part, ".") || strings.HasSuffix(part, " ") ||
		strings.ContainsAny(part, `/\:<>"|?*`) {
		return false
	}
	for _, r := range part {
		if r < ' ' || r == 0x7f {
			return false
		}
	}
	stem, _, _ := strings.Cut(part, ".")
	stem = strings.ToUpper(strings.TrimRight(stem, " "))
	switch stem {
	case "CON", "PRN", "AUX", "NUL", "CONIN$", "CONOUT$":
		return false
	}
	for _, prefix := range []string{"COM", "LPT"} {
		if suffix, ok := strings.CutPrefix(stem, prefix); ok &&
			slices.Contains([]string{"1", "2", "3", "4", "5", "6", "7", "8", "9", "¹", "²", "³"}, suffix) {
			return false
		}
	}
	return true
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
		out, err := os.OpenFile(file, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o644)
		if err != nil {
			return "", 0, err
		}
		count, writeErr := b.WriteFile(ctx, p, out)
		closeErr := out.Close()
		if writeErr != nil {
			return "", 0, writeErr
		}
		if closeErr != nil {
			return "", 0, closeErr
		}
		n += count
	}
	if err := os.Chmod(filepath.Join(tmp, b.Root), 0o755); err != nil {
		return "", 0, err
	}
	if err := ctx.Err(); err != nil {
		return "", 0, err
	}
	if err := os.Rename(filepath.Join(tmp, b.Root), dest); err != nil {
		return "", 0, err
	}
	return dest, n, nil
}
