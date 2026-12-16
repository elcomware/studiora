//go:build e2e

package e2e

import (
	"archive/zip"
	"io"
	"net/http"
	"path/filepath"
	"regexp"
	"strings"
)

// This serves only the controlled browser fixture's exported HTML, CSS,
// progressive script and generated test images. It never mounts a directory.
func serveGalleryArchive(parent string) http.HandlerFunc {
	const root = "gallery-editorial-fixture"
	path := filepath.Join(parent, root, "exports", root+"-html-site-0.1.0.zip")
	raster := regexp.MustCompile(`^assets/gallery-(alpha|beta|gamma|photo-[0-9]{2})(-[0-9]+w)?\.(png|webp)$`)
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		entry := strings.TrimPrefix(r.URL.Path, "/__e2e__/gallery-export/")
		var contentType string
		switch {
		case entry == "":
			entry, contentType = "index.html", "text/html; charset=utf-8"
		case entry == "studiora.css":
			contentType = "text/css; charset=utf-8"
		case entry == "studiora-gallery.js":
			contentType = "text/javascript; charset=utf-8"
		case raster.MatchString(entry):
			contentType = "image/" + strings.TrimPrefix(filepath.Ext(entry), ".")
		default:
			http.NotFound(w, r)
			return
		}
		a, err := zip.OpenReader(path)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer a.Close()
		f, err := a.Open(root + "/" + entry)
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
