//go:build e2e

package e2e

import (
	"archive/zip"
	"io"
	"net/http"
	"path/filepath"
)

// Let Chromium load only the allowlisted files from the dedicated synthetic export.
// The browser may run in Docker and cannot read the Go test's temp directory.
// Neither the project nor the entry comes from the request.
func serveGutterExport(parent string) http.HandlerFunc {
	return serveStaticFixtureExport(parent, "readable-gutters", "/__e2e__/gutters", "about")
}

func serveStaticFixtureExport(parent, project, prefix, page string, assets ...string) http.HandlerFunc {
	filename := filepath.Join(parent, project, "exports", project+"-html-site-0.1.0.zip")
	pageURL := prefix + "/"
	pageEntry := project + "/index.html"
	if page != "" {
		pageURL += page + "/"
		pageEntry = project + "/" + page + "/index.html"
	}
	return func(w http.ResponseWriter, r *http.Request) {
		var entry, contentType string
		switch r.URL.Path {
		case pageURL:
			entry, contentType = pageEntry, "text/html; charset=utf-8"
		case prefix + "/studiora.css":
			entry, contentType = project+"/studiora.css", "text/css; charset=utf-8"
		default:
			for _, asset := range assets {
				if r.URL.Path == prefix+"/"+asset {
					switch filepath.Ext(asset) {
					case ".png":
						entry, contentType = project+"/"+asset, "image/png"
					case ".svg":
						entry, contentType = project+"/"+asset, "image/svg+xml"
					case ".js":
						entry, contentType = project+"/"+asset, "text/javascript"
					case ".pdf":
						entry, contentType = project+"/"+asset, "application/pdf"
					}
					break
				}
			}
			if entry == "" {
				http.NotFound(w, r)
				return
			}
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
