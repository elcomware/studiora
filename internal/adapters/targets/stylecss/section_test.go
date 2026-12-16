package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestSectionCSSIsAdditiveAndUsesAllowlistedClasses(t *testing.T) {
	n := design.Node{Type: design.NodeGroup, Props: map[string]string{"sectionCategory": "faq", "sectionFrame": "left"}}
	if got := SectionClasses(n); got != "studiora-section section-category-faq section-frame-left" {
		t.Fatalf("section class = %q", got)
	}
	var d design.Document
	if css := SectionCSS(&d); css != "" {
		t.Fatalf("legacy documents acquired section CSS: %q", css)
	}
	d.Parts = []design.Part{{Nodes: []design.Node{n}}}
	if css := SectionCSS(&d); !strings.Contains(css, "@container studiora-section") {
		t.Fatal("section used in a part did not bring its stylesheet")
	}
	n.Props["sectionFrame"] = "left broken"
	if got := SectionClasses(n); got != "" {
		t.Fatalf("invalid option became a class: %q", got)
	}
}
