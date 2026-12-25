package design

import (
	"strings"
	"testing"
)

func TestSidewaysIconsMirror(t *testing.T) {
	for name := range Icons {
		sideways := strings.HasSuffix(name, "-left") || strings.HasSuffix(name, "-right")
		if DirectionalIcon(name) != sideways {
			t.Errorf("%s: directional is %v", name, !sideways)
		}
		if strings.Contains(IconSVG(name, ""), `class="studiora-directional"`) != sideways {
			t.Errorf("%s: the picture and the list disagree", name)
		}
	}
	for _, key := range []string{"name", "icon", "labelIcon", "dividerIcon"} {
		if !UsesDirectionalIcon(Node{Props: map[string]string{key: "arrow-right"}}) {
			t.Errorf("%s is not noticed", key)
		}
	}
	if UsesDirectionalIcon(Node{Props: map[string]string{"labelIcon": "star", "text": "arrow-right"}}) {
		t.Error("words are not an icon")
	}
}
