package desktop

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestCanvasTransportIsAReadOnlyDraftView(t *testing.T) {
	api, _ := newAPI()
	dir := create(t, api)
	w, err := api.LoadWorkspace(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	h := PreviewHandler{Studio: api.Studio}
	url := PreviewURL(w.Manifest.ID, canvasFile)
	shell := httptest.NewRecorder()
	h.ServeHTTP(shell, httptest.NewRequest(http.MethodGet, url, nil))
	if shell.Code != http.StatusOK || strings.Contains(shell.Body.String(), "What we do") {
		t.Fatalf("canvas shell: %d", shell.Code)
	}
	// Nothing else keeps a followed link off the canvas in WebKit.
	if !strings.Contains(shell.Body.String(), `<base target="_blank">`) {
		t.Error("a link on the canvas can replace the page being edited")
	}
	csp := shell.Header().Get("Content-Security-Policy")
	for _, restriction := range []string{"script-src 'none'", "frame-src 'none'", "form-action 'none'", "base-uri 'none'"} {
		if !strings.Contains(csp, restriction) {
			t.Errorf("missing canvas policy %s", restriction)
		}
	}
	w.Design.Pages[0].Nodes = append(w.Design.Pages[0].Nodes,
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Unsaved test preview"}})
	payload, err := json.Marshal(canvasRequest{
		Design: *w.Design, PageID: w.Design.Pages[0].ID,
	})
	if err != nil {
		t.Fatal(err)
	}
	post := func(contentType, site string, body []byte) *httptest.ResponseRecorder {
		req := httptest.NewRequest(http.MethodPost, url, bytes.NewReader(body))
		req.Header.Set("Content-Type", contentType)
		req.Header.Set("Sec-Fetch-Site", site)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, req)
		return rec
	}
	for _, req := range []struct {
		contentType, site string
		body              []byte
		code              int
	}{
		{"text/plain", "same-origin", payload, http.StatusUnsupportedMediaType},
		{"application/json", "cross-site", payload, http.StatusForbidden},
		{"application/json", "same-origin", []byte("{}{}"), http.StatusBadRequest},
		{"application/json", "same-origin", append(bytes.Clone(payload), bytes.Repeat([]byte(" "), canvasDraftLimit)...), http.StatusRequestEntityTooLarge},
	} {
		if rec := post(req.contentType, req.site, req.body); rec.Code != req.code {
			t.Errorf("status %d, want %d", rec.Code, req.code)
		}
	}
	rec := post("application/json", "same-origin", payload)
	var frame ports.CanvasFrame
	if err := json.Unmarshal(rec.Body.Bytes(), &frame); rec.Code != http.StatusOK || err != nil || !strings.Contains(frame.Body, "Unsaved test preview") {
		t.Fatalf("draft: %d, %v", rec.Code, err)
	}
}
