package desktop

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"studiora/internal/ports"
)

type onePanel struct{}

func (onePanel) Extras() ports.AddOnExtras {
	return ports.AddOnExtras{Panels: []ports.AddOnPanel{{ID: "words"}}}
}

func (onePanel) PanelFile(id, version, name string) ([]byte, bool) {
	return []byte("export default 1"), id == "words" && version == "1.0.0"
}

func TestAddOnHandlerServesOnlyScreenFiles(t *testing.T) {
	for address, want := range map[string]int{
		"GET /add-on/words/1.0.0/ui.js": 200, "GET /add-on/words/1.0.0/ui.css": 200,
		"GET /add-on/words/2.0.0/ui.js": 404, "GET /add-on/words/1.0.0/manifest.json": 404,
		"GET /add-on/words/1.0.0/x/ui.js": 404, "GET /add-on/ui.js": 404, "POST /add-on/words/1.0.0/ui.js": 405,
	} {
		method, target, _ := strings.Cut(address, " ")
		rec := httptest.NewRecorder()
		AddOnHandler{Panels: onePanel{}}.ServeHTTP(rec, httptest.NewRequest(method, target, nil))
		if rec.Code != want {
			t.Errorf("%s: %d, want %d", address, rec.Code, want)
		}
		if want == http.StatusOK && rec.Header().Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("%s: the browser may guess its type", address)
		}
	}
}

func TestExtrasAreNeverNull(t *testing.T) {
	if extras := (&API{}).AddOnExtras(); extras.Panels == nil || extras.Permissions == nil {
		t.Errorf("%+v", extras)
	}
	if extras := (&API{Panels: onePanel{}}).AddOnExtras(); len(extras.Panels) != 1 {
		t.Errorf("%+v", extras)
	}
}
