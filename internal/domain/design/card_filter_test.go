package design

import (
	"slices"
	"strings"
	"testing"
)

func TestCardFilterLabels(t *testing.T) {
	card := func(labels string) Node {
		return Node{Type: NodeParagraph, Props: map[string]string{"text": "x", "filterLabels": labels}}
	}
	group := Node{Type: NodeGroup, Props: map[string]string{"filterCards": "true"}, Children: []Node{card("Guides, Events"), card(" Events ,, News,Events"), {Type: NodeParagraph}}}
	if got := group.CardFilterLabels(); !slices.Equal(got, []string{"Guides", "Events", "News"}) {
		t.Fatalf("labels = %q", got)
	}
	issues := func(n Node, schema int) int {
		v := &validator{doc: Document{Schema: schema}}
		v.cardFilter("x", n)
		return len(v.issues)
	}
	if issues(card("Guides"), AuthoringControlsSchemaVersion) != 0 || issues(card(strings.Repeat("a", 41)), AuthoringControlsSchemaVersion) != 1 ||
		issues(card("a,b,c,d,e,f,g,h,i"), AuthoringControlsSchemaVersion) != 1 ||
		issues(Node{Type: NodeGroup, Props: map[string]string{"filterAll": "All"}}, AuthoringControlsSchemaVersion) != 1 {
		t.Error("the label limits are not kept")
	}
	if !group.usesAuthoringControls() || !card("Guides").usesAuthoringControls() {
		t.Error("filters need the protected schema")
	}
}
