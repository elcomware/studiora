package targetcoverage

import (
	"encoding/json"
	"reflect"
	"slices"
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestDesignCapabilitiesAreDeclaredByEveryRegisteredTarget(t *testing.T) {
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
			required := []string{}
			for domain, fields := range map[string]reflect.Type{
				"site":   reflect.TypeFor[design.Site](),
				"tokens": reflect.TypeFor[design.Tokens](),
			} {
				for i := range fields.NumField() {
					key, _, _ := strings.Cut(fields.Field(i).Tag.Get("json"), ",")
					required = append(required, domain+"."+key)
				}
			}
			for kind := range design.Vocabulary {
				required = append(required, "node."+string(kind))
			}
			for key := range design.StyleProps {
				required = append(required, "style."+key)
			}
			for _, key := range design.CommonProps {
				required = append(required, "node.common."+key)
			}
			slices.Sort(required)
			for _, feature := range required {
				if _, ok := defined[feature]; !ok {
					t.Errorf("missing adapter capability for %s", feature)
				}
			}
		})
	}
}
