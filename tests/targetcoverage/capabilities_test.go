package targetcoverage

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestSiteCapabilitiesAreDeclaredByEveryRegisteredTarget(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			// Assert the published shape too: a private adapter map is not
			// enough when Studio and the export report need the same facts.
			raw, err := json.Marshal(target.Info())
			if err != nil {
				t.Fatal(err)
			}
			var payload struct {
				Capabilities []struct {
					Feature   string
					Support   string
					Note      string
					Companion string
				}
			}
			if err := json.Unmarshal(raw, &payload); err != nil {
				t.Fatal(err)
			}
			defined := map[string]string{}
			for _, cap := range payload.Capabilities {
				if _, dup := defined[cap.Feature]; dup {
					t.Errorf("capability %q declared twice", cap.Feature)
				}
				defined[cap.Feature] = cap.Support
				switch cap.Support {
				case "native", "emulated", "companion", "none":
				default:
					t.Errorf("unknown support %q for %s", cap.Support, cap.Feature)
				}
				if cap.Support != "native" && strings.TrimSpace(cap.Note) == "" {
					t.Errorf("capability %s does not describe its limitation", cap.Feature)
				}
				if cap.Support == "companion" && strings.TrimSpace(cap.Companion) == "" {
					t.Errorf("capability %s does not name the optional companion", cap.Feature)
				}
			}
			fields := reflect.TypeFor[design.Site]()
			for i := range fields.NumField() {
				name, _, _ := strings.Cut(fields.Field(i).Tag.Get("json"), ",")
				if _, ok := defined["site."+name]; !ok {
					t.Errorf("missing adapter capability for site.%s", name)
				}
			}
		})
	}
}
