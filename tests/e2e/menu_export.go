//go:build e2e

package e2e

import (
	"archive/zip"
	"io"
	"net/http"
	"path/filepath"
	"strings"
)

// Serve only fixed entries from the synthetic menu artwork export.
func serveMenuArtworkExport(parent string) http.HandlerFunc {
	const project = "menu-artwork-proof"
	filename := filepath.Join(parent, project, "exports", project+"-html-site-0.1.0.zip")
	types := map[string]string{
		"": "text/html; charset=utf-8", "about/": "text/html; charset=utf-8",
		"studiora.css": "text/css; charset=utf-8", "studiora-menu.js": "text/javascript; charset=utf-8",
		"assets/panel-art.png": "image/png",
	}
	return func(w http.ResponseWriter, r *http.Request) {
		entry := strings.TrimPrefix(r.URL.Path, "/__e2e__/menu-art/")
		contentType, ok := types[entry]
		if !ok || r.Method != http.MethodGet {
			http.NotFound(w, r)
			return
		}
		if entry == "" || entry == "about/" {
			entry += "index.html"
		}
		archive, err := zip.OpenReader(filename)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer archive.Close()
		body, err := archive.Open(project + "/" + entry)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer body.Close()
		w.Header().Set("Content-Type", contentType)
		w.Header().Set("Cache-Control", "no-store")
		_, _ = io.Copy(w, body)
	}
}
