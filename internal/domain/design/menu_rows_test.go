package design

import "testing"

func TestShortcutPanelsNeedAuthoringControls(t *testing.T) {
	for _, n := range []Node{
		{Type: NodeMenu, Props: map[string]string{"menuDisplay": "rows"}},
		{Type: NodeMenu, Props: map[string]string{"menuDisplay": "tiles"}},
		{Type: NodeDetails, Props: map[string]string{"labelIcon": "bell"}},
		{Type: NodeGroup, Props: map[string]string{"appears@mobile": "scrolled"}},
	} {
		if !n.usesAuthoringControls() {
			t.Errorf("%+v needs schema 28", n)
		}
	}
	if (Node{Type: NodeMenu, Props: map[string]string{"menuDisplay": "resources"}}).usesAuthoringControls() {
		t.Error("resource links are older than schema 28")
	}
}
