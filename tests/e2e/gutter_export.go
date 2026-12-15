//go:build e2e

package e2e

import (
	"archive/zip"
	"io"
	"net/http"
	"path/filepath"
)

// Let Chromium load only the two files from the dedicated synthetic export.
// The browser may run in Docker and cannot read the Go test's temp directory.
// Neither the project nor the entry comes from the request.
func serveGutterExport(parent string) http.HandlerFunc {
	filename := filepath.Join(parent, "readable-gutters", "exports", "readable-gutters-html-site-0.1.0.zip")
	return func(w http.ResponseWriter, r *http.Request) {
		var entry, contentType string
		switch r.URL.Path {
		case "/__e2e__/gutters/about/":
			entry, contentType = "readable-gutters/about/index.html", "text/html; charset=utf-8"
		case "/__e2e__/gutters/studiora.css":
			entry, contentType = "readable-gutters/studiora.css", "text/css; charset=utf-8"
		default:
			http.NotFound(w, r)
			return
		}
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		archive, err := zip.OpenReader(filename)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer archive.Close()
		f, err := archive.Open(entry)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer f.Close()
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("Cache-Control", "no-store")
		_, _ = io.Copy(w, f)
	}
}
