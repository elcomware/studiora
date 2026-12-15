package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestListMarkerCSSAndClass(t *testing.T) {
	css := ListMarkerCSS()
	for _, marker := range design.ListMarkers {
		n := design.Node{Type: design.NodeList, Props: map[string]string{"marker": marker}}
		if class := ListMarkerClass(n); class == "" || !strings.Contains(css, "ul."+class+" > li") {
			t.Errorf("unavailable marker %q in canvas/theme CSS", marker)
		}
		n.Props["ordered"] = "true"
		if Class := ListMarkerClass(n); Class != "" {
			t.Errorf("marker must not override ordered numbering: %s", Class)
		}
	}
	n := design.Node{Type: design.NodeList, Props: map[string]string{"marker": "evil; }"}}
	if ListMarkerClass(n) != "" {
		t.Fatal("only enumerated markers may become CSS classes")
	}
}
