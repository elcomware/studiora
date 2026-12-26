package photoviewer

import (
	"testing"

	"studiora/internal/domain/design"
)

func TestClassCarriesTheChoice(t *testing.T) {
	for want, props := range map[string]map[string]string{
		"studiora-viewer studiora-viewer-panel studiora-viewer-sign studiora-viewer-original": {"photoViewer": "panel", "viewerSign": "true", "viewerOriginal": "true"},
		"studiora-viewer studiora-viewer-simple":                                              {"photoViewer": "simple"},
		"":                                                                                    {"viewerSign": "true"},
	} {
		if got := Class(design.Node{Type: design.NodeGroup, Props: props}); got != want {
			t.Errorf("%v = %q, want %q", props, got, want)
		}
	}
}
