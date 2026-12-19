//go:build e2e

package e2e

import (
	"encoding/json"
	"net/http"
	"strconv"
	"studiora/internal/bootstrap"
	"studiora/internal/presentation/httpbridge"
)

// Only the browser test binary contains this native-binding simulation.
// Ordinary requests and the actual server shell have no writer API.
func studioTestBridge(s *bootstrap.Services) http.Handler {
	editor := httpbridge.New(s.API)
	writer := httpbridge.New(s.NativeWriter)
	root := "studiora/internal/application/studio.WriterCheckpoints."
	private := map[string]bool{}
	for _, name := range []string{"Begin", "Capture", "CaptureColours", "List", "Review", "Discard", "FinishApplied"} {
		private[httpbridge.Prefix+strconv.FormatUint(uint64(httpbridge.ID(root+name)), 10)] = true
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Studiora-Writer-Fixture") != "yes" {
			editor.ServeHTTP(w, r)
			return
		}
		if r.URL.Path == httpbridge.Prefix+strconv.FormatUint(uint64(httpbridge.ID("studiora/internal/presentation/desktop.API.Shell")), 10) {
			w.Header().Set("Content-Type", "application/json")
			_ = json.NewEncoder(w).Encode(map[string]bool{"browser": false, "nativeWriter": true})
			return
		}
		if private[r.URL.Path] {
			writer.ServeHTTP(w, r)
			return
		}
		editor.ServeHTTP(w, r)
	})
}
