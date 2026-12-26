package desktop

import (
	"net/http"
	"path"
	"strings"

	"studiora/internal/domain/addon"
	"studiora/internal/ports"
)

// AddOnPrefix is where the screens of add-ons are served:
// /add-on/<id>/<version>/<file>.
const AddOnPrefix = "/add-on/"

// AddOnExtras lists the screens and permissions of the add-ons in use.
func (a *API) AddOnExtras() ports.AddOnExtras {
	if a.Panels == nil {
		return ports.AddOnExtras{Panels: []ports.AddOnPanel{}, Permissions: []string{}}
	}
	return a.Panels.Extras()
}

// AddOnHandler serves the files of add-on screens. They run with the app's
// rights, so only files of a pack that passed its check are ever sent.
type AddOnHandler struct{ Panels ports.AddOnPanels }

func (h AddOnHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	parts := strings.Split(strings.TrimPrefix(r.URL.Path, AddOnPrefix), "/")
	types := map[string]string{addon.PanelFile: "text/javascript; charset=utf-8", addon.PanelStyle: "text/css; charset=utf-8"}
	if len(parts) != 3 || types[path.Base(r.URL.Path)] == "" {
		http.NotFound(w, r)
		return
	}
	data, ok := h.Panels.PanelFile(parts[0], parts[1], parts[2])
	if !ok {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", types[parts[2]])
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(data)
}
