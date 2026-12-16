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

func TestMarkerAppearanceCSSScopesToDirectItemsAndKeepsNativeNumbering(t *testing.T) {
	tokens := design.Tokens{Colors: []design.Color{{Slug: "accent", Value: "#3858e9"}}}
	n := design.Node{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "7", "marker": "arrow", "markerColor": "accent", "markerScale": "large"}}
	doc := &design.Document{Tokens: tokens, Pages: []design.Page{{ID: "home", Nodes: []design.Node{n}}}}
	if class := ListMarkerAppearanceClass(n, tokens); class != "studiora-marker-color-accent studiora-marker-size-large" {
		t.Fatalf("marker appearance class %q", class)
	}
	if ListMarkerClass(n) != "" {
		t.Fatal("ordered list still must not get an unordered glyph")
	}
	css := ListMarkerAppearanceCSS(doc, func(token string) string { return "var(--palette-" + token + ")" })
	for _, want := range []string{
		".studiora-marker-color-accent > li::marker { color: var(--palette-accent); }",
		".studiora-marker-size-large > li::marker { font-size: 1.25em; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("marker CSS missing %q: %s", want, css)
		}
	}
	n.Props["markerColor"] = "wrong; }"
	n.Props["markerScale"] = "unbounded"
	if class := ListMarkerAppearanceClass(n, tokens); class != "" {
		t.Fatalf("invalid marker class escaped validation: %q", class)
	}
	if css := ListMarkerAppearanceCSS(doc, func(token string) string { return "raw(" + token + ")" }); css != "" {
		t.Fatalf("invalid or unset marker appearance emitted CSS: %s", css)
	}
}

func TestOpticalMarkerStylesAreExplicitAndNeverReplaceNumbers(t *testing.T) {
	tokens := design.Tokens{Colors: []design.Color{{Slug: "accent", Value: "#3858e9"}}}
	n := design.Node{Type: design.NodeList, Props: map[string]string{
		"marker": "arrow", "markerAlign": "optical", "markerColor": "accent", "markerScale": "large",
	}}
	wantClass := "studiora-marker-color-accent studiora-marker-size-large studiora-marker-optical"
	if got := ListMarkerAppearanceClass(n, tokens); got != wantClass {
		t.Fatalf("explicit optical arrow class = %q, want %q", got, wantClass)
	}
	n.Props["marker"] = "chevron"
	if got := ListMarkerAppearanceClass(n, tokens); got != wantClass {
		t.Fatalf("explicit optical chevron class = %q, want %q", got, wantClass)
	}
	d := &design.Document{Tokens: tokens, Pages: []design.Page{{ID: "home", Nodes: []design.Node{n}}}}
	css := ListMarkerAppearanceCSS(d, func(slug string) string { return "var(--palette-" + slug + ")" })
	for _, part := range []string{
		"@media screen and (forced-colors: none)", "(height: 1lh)",
		"ul.studiora-marker-optical > li::marker", "ul.studiora-marker-optical > li::before",
		"calc((1lh - var(--studiora-optical-size)) / 2)", "> li:dir(rtl)::before",
		"studiora-marker-optical.studiora-marker-color-accent", "--studiora-optical-ink: var(--palette-accent)",
		"studiora-marker-optical.studiora-marker-size-large", "--studiora-optical-size: 1.25em",
	} {
		if !strings.Contains(css, part) {
			t.Errorf("missing opt-in CSS %q", part)
		}
	}
	n.Props["ordered"] = "true"
	n.Props["start"] = "7"
	if class := ListMarkerAppearanceClass(n, tokens); strings.Contains(class, "optical") {
		t.Errorf("ordered numbering gained an optical class: %s", class)
	}
	if css := ListMarkerAppearanceCSS(d, nil); strings.Contains(css, "optical") {
		t.Error("a document with only opted-in ordered markers must keep native styles")
	}
	delete(n.Props, "ordered")
	for _, value := range []string{"", "disc", "star", "unsafe"} {
		n.Props["marker"] = value
		if class := ListMarkerAppearanceClass(n, tokens); strings.Contains(class, "optical") {
			t.Errorf("unexpected optical marker for %q", value)
		}
	}
	n.Props["marker"] = "arrow"
	delete(n.Props, "markerAlign")
	if class := ListMarkerAppearanceClass(n, tokens); strings.Contains(class, "optical") {
		t.Error("legacy arrows must not change without opting in")
	}
}
