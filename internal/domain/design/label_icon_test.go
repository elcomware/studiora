package design

import (
	"strings"
	"testing"
)

func TestLabelIconSchemaAndResourceValidation(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		Node{Type: NodeSlideshow, Props: map[string]string{"indicatorStyle": "numbers"}, Children: []Node{{Type: NodeSlide}}},
		Node{Type: NodeButton, Props: map[string]string{"text": "Label", "url": "/", "labelIcon": "assets/icon-approved.svg", "labelIconPosition": "end"}},
	)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "authored label icon requires schema 27") {
		t.Fatalf("unprotected icon did not warn: %v", err)
	}
	upgraded := d.ForWrite()
	if upgraded.Schema != 27 || upgraded.PublishedDesign().Schema != 27 {
		t.Fatalf("a preceding slideshow must not hide label icon schema: %d", upgraded.Schema)
	}
	if count := d.AssetUses("icon-approved.svg"); count != 1 {
		t.Fatalf("deletions must account for the SVG, got %d uses", count)
	}
	button := &upgraded.Pages[0].Nodes[len(upgraded.Pages[0].Nodes)-1]
	for _, ref := range []string{"https://example.com/icon.svg", "assets/icon-a..b.svg", "assets/not-an-icon.svg", "unicorn"} {
		button.Props["labelIcon"] = ref
		if err := upgraded.Validate(); err == nil || !strings.Contains(err.Error(), "choose a built-in or imported label icon") {
			t.Fatalf("invalid label icon accepted %q: %v", ref, err)
		}
	}
	delete(button.Props, "labelIcon")
	if err := upgraded.Validate(); err == nil || !strings.Contains(err.Error(), "position requires a label icon") {
		t.Fatalf("orphaned position accepted: %v", err)
	}
	delete(button.Props, "labelIconPosition")
	if got := upgraded.ForWrite().Schema; got != 27 {
		t.Fatalf("saved document downgraded to %d", got)
	}
	if got := upgraded.PublishedDesign().Schema; got != 25 {
		t.Fatalf("published copy should require only slideshow schema, got %d", got)
	}
}
