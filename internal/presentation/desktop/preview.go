package desktop

import (
	"errors"
	"mime"
	"net/http"
	"path"
	"strings"

	"studiora/internal/application/studio"
	"studiora/internal/ports"
)

// PreviewHandler serves the canvas render of loaded projects at
// /preview/<projectID>/<file>, same-origin with Studio so the canvas can
// read data-studiora marks for click-to-select.
//
// Preview pages carry no script of their own and the CSP forbids any, so
// a design can never run code inside Studio's origin.
type PreviewHandler struct {
	Studio *studio.Service
}

const previewCSP = "default-src 'self'; script-src 'none'; object-src 'none'; img-src 'self' https: data:; media-src 'self' https:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'"

func (h PreviewHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	rest := strings.TrimPrefix(r.URL.Path, PreviewPrefix)
	id, file, _ := strings.Cut(rest, "/")
	if id == "" {
		http.NotFound(w, r)
		return
	}
	if file == "" || strings.HasSuffix(file, "/") {
		file += "index.html"
	}
	clean := path.Clean(file)
	if clean != file || strings.HasPrefix(clean, "../") || clean == ".." {
		http.NotFound(w, r)
		return
	}
	data, err := h.Studio.PreviewFile(r.Context(), id, clean)
	switch {
	case studio.IsNotFound(err), errors.Is(err, ports.ErrNotAProject):
		http.NotFound(w, r)
		return
	case err != nil:
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.WriteHeader(http.StatusUnprocessableEntity)
		_, _ = w.Write([]byte("The design cannot be previewed: " + err.Error()))
		return
	}
	ct := mime.TypeByExtension(path.Ext(clean))
	if ct == "" {
		ct = "application/octet-stream"
	}
	h2 := w.Header()
	h2.Set("Content-Type", ct)
	h2.Set("Content-Security-Policy", previewCSP)
	h2.Set("X-Content-Type-Options", "nosniff")
	h2.Set("Cache-Control", "no-store")
	_, _ = w.Write(data)
}
