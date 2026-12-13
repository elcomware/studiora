package desktop

import (
	"errors"
	"mime"
	"net/http"
	"path"
	"strings"

	"studiora/internal/application/projects"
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
	id, file, ok := previewRequest(w, r, PreviewPrefix)
	if !ok {
		return
	}
	data, err := h.Studio.PreviewFile(r.Context(), id, file)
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
	servePreview(w, file, data)
}

// StarterPreviewPrefix is where the New Project gallery loads starter
// thumbnails: /starter-preview/<starterID>/<file>.
const StarterPreviewPrefix = "/starter-preview/"

// StarterPreviewHandler serves design starters rendered as the canvas
// shows them (R14), under the same no-script policy as the canvas.
type StarterPreviewHandler struct {
	Projects *projects.Service
}

func (h StarterPreviewHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	id, file, ok := previewRequest(w, r, StarterPreviewPrefix)
	if !ok {
		return
	}
	data, err := h.Projects.StarterPreviewFile(r.Context(), id, file)
	if errors.Is(err, projects.ErrNoStarterPreview) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		http.Error(w, "The starter cannot be previewed.", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Cache-Control", "max-age=3600")
	servePreview(w, file, data)
}

// previewRequest checks a preview GET and splits <prefix><id>/<file>; a
// folder means its index.html. It answers the request itself when not ok.
func previewRequest(w http.ResponseWriter, r *http.Request, prefix string) (id, file string, ok bool) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return "", "", false
	}
	id, file, _ = strings.Cut(strings.TrimPrefix(r.URL.Path, prefix), "/")
	if id == "" {
		http.NotFound(w, r)
		return "", "", false
	}
	if file == "" || strings.HasSuffix(file, "/") {
		file += "index.html"
	}
	clean := path.Clean(file)
	if clean != file || strings.HasPrefix(clean, "../") || clean == ".." {
		http.NotFound(w, r)
		return "", "", false
	}
	return id, clean, true
}

// mediaTypes are content types Go's own table lacks; without them a video
// would depend on the system's mime.types.
var mediaTypes = map[string]string{".mp4": "video/mp4", ".webm": "video/webm"}

// servePreview writes a preview file under the canvas policy: no script,
// nothing from other origins but images and media.
func servePreview(w http.ResponseWriter, name string, data []byte) {
	ct := mediaTypes[path.Ext(name)]
	if ct == "" {
		ct = mime.TypeByExtension(path.Ext(name))
	}
	if ct == "" {
		ct = "application/octet-stream"
	}
	h := w.Header()
	h.Set("Content-Type", ct)
	h.Set("Content-Security-Policy", previewCSP)
	h.Set("X-Content-Type-Options", "nosniff")
	if h.Get("Cache-Control") == "" {
		h.Set("Cache-Control", "no-store")
	}
	_, _ = w.Write(data)
}
