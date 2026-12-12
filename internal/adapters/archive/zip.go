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
	if b.Root == "" || len(b.Files) == 0 {
		return 0, fmt.Errorf("empty %s bundle", b.Kind)
	}
	for p := range b.Files {
		c := path.Clean(p)
		if c != p || !strings.HasPrefix(p, b.Root+"/") || strings.Contains(p, "/../") {
			return 0, fmt.Errorf("bundle file %q is outside %s/", p, b.Root)
		}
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
