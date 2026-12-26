package desktop

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net/http"
	"path"
	"strings"
	"time"

	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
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

const previewCSP = "default-src 'none'; script-src 'none'; object-src 'none'; img-src 'self' https: data:; media-src 'self' https:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'self'"

const canvasFile = ".studiora-canvas.html"
const canvasDraftLimit = 8 << 20

// The base target keeps the page on the canvas. WebKit reports no click from
// this scriptless frame, so the editor cannot stop one that follows a link.
// A link that asks for a new window is refused by the frame's sandbox.
const canvasShell = `<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_blank"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>`

type canvasRequest struct {
	Design design.Document `json:"design"`
	PageID string          `json:"pageId"`
	View   string          `json:"view"`
	// Language shows the page in one of the languages it holds.
	Language string `json:"language,omitempty"`
}

func (h PreviewHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	isCanvasPost := r.Method == http.MethodPost && strings.HasSuffix(r.URL.Path, "/"+canvasFile)
	id, file, ok := previewRequest(w, r, PreviewPrefix, isCanvasPost)
	if !ok {
		return
	}
	if file == canvasFile {
		if _, loaded := h.Studio.Dir(id); !loaded {
			http.NotFound(w, r)
		} else if isCanvasPost {
			h.renderCanvas(w, r, id)
		} else {
			servePreview(w, file, []byte(canvasShell))
		}
		return
	}
	if isCanvasPost {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	if name, ok := strings.CutPrefix(file, "thumbnails/"); ok {
		digest, data, err := h.Studio.AssetThumbnail(r.Context(), id, name, r.URL.Query().Get("v"))
		if err != nil {
			http.NotFound(w, r)
			return
		}
		if digest != "" {
			previewHeaders(w, "thumbnail.jpg")
			if r.URL.Query().Get("v") != "" {
				w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
			}
			http.Redirect(w, r, PreviewURL(id, "thumb-cache/"+digest+".jpg"), http.StatusTemporaryRedirect)
			return
		}
		previewHeaders(w, "thumbnail.jpg")
		http.ServeContent(w, r, "thumbnail.jpg", time.Time{}, bytes.NewReader(data))
		return
	}
	if slug, ok := strings.CutPrefix(file, "thumb-cache/"); ok {
		digest, hasExt := strings.CutSuffix(slug, ".jpg")
		if !hasExt {
			http.NotFound(w, r)
			return
		}
		data, err := h.Studio.CachedThumbnail(r.Context(), id, digest)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
		w.Header().Set("ETag", `"`+digest+`"`)
		previewHeaders(w, "thumbnail.jpg")
		http.ServeContent(w, r, "thumbnail.jpg", time.Time{}, bytes.NewReader(data))
		return
	}
	var data []byte
	var media io.ReadSeekCloser
	var err error
	isAsset := strings.HasPrefix(file, "assets/")
	if isAsset {
		media, err = h.Studio.CanvasAsset(r.Context(), id, strings.TrimPrefix(file, "assets/"))
	} else {
		data, err = h.Studio.PreviewFile(r.Context(), id, file)
	}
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
	if isAsset {
		defer media.Close()
		previewHeaders(w, file)
		http.ServeContent(w, r, path.Base(file), time.Time{}, media)
		return
	}
	servePreview(w, file, data)
}

// renderCanvas is a read-only JSON endpoint for the current editor's draft.
func (h PreviewHandler) renderCanvas(w http.ResponseWriter, r *http.Request, id string) {
	if site := r.Header.Get("Sec-Fetch-Site"); site != "" && site != "same-origin" && site != "none" {
		http.Error(w, "cross-origin canvas request", http.StatusForbidden)
		return
	}
	ct, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if ct != "application/json" {
		http.Error(w, "expected application/json", http.StatusUnsupportedMediaType)
		return
	}
	if r.ContentLength > canvasDraftLimit {
		http.Error(w, "canvas draft too large", http.StatusRequestEntityTooLarge)
		return
	}
	body := http.MaxBytesReader(w, r.Body, canvasDraftLimit)
	defer body.Close()
	d := json.NewDecoder(body)
	var request canvasRequest
	err := d.Decode(&request)
	if err == nil {
		if trailing := d.Decode(new(any)); trailing != io.EOF {
			err = trailing
			if err == nil {
				err = errors.New("unexpected second JSON value")
			}
		}
	}
	if err != nil {
		var tooLarge *http.MaxBytesError
		if errors.As(err, &tooLarge) {
			http.Error(w, "canvas draft too large", http.StatusRequestEntityTooLarge)
		} else {
			http.Error(w, "invalid canvas request", http.StatusBadRequest)
		}
		return
	}
	frame, err := h.Studio.RenderCanvas(r.Context(), id, request.Design, request.PageID, request.View, request.Language)
	if studio.IsNotFound(err) || errors.Is(err, ports.ErrNotAProject) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		http.Error(w, "This draft cannot be rendered.", http.StatusUnprocessableEntity)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	enc := json.NewEncoder(w)
	// The response is JSON, never embedded in the editor page. JSON escaping
	// still applies, without inflating every HTML bracket and ampersand.
	enc.SetEscapeHTML(false)
	_ = enc.Encode(frame)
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
	id, file, ok := previewRequest(w, r, StarterPreviewPrefix, false)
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

// previewRequest checks the method and splits <prefix><id>/<file>; a
// folder means its index.html. It answers the request itself when not ok.
func previewRequest(w http.ResponseWriter, r *http.Request, prefix string, allowPost bool) (id, file string, ok bool) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead && !allowPost {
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

// mediaTypes pins MIME types that otherwise depend on the system mime.types.
var mediaTypes = map[string]string{".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2"}

// servePreview writes a preview file under the canvas policy: no script,
// nothing from other origins but images and media.
func servePreview(w http.ResponseWriter, name string, data []byte) {
	previewHeaders(w, name)
	_, _ = w.Write(data)
}

func previewHeaders(w http.ResponseWriter, name string) {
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
}
