package design

import "testing"

func TestDividerKindsRetainNativeSeparatorAndAuthorSettings(t *testing.T) {
	d := load(t, "simple")
	page := &d.Pages[0]
	i := len(page.Nodes)
	page.Nodes = append(page.Nodes, Node{Type: NodeSeparator, Props: map[string]string{
		"dividerKind": "line", "dividerStyle": "double", "dividerAlign": "start", "boxWidth": "60%",
		"borderWidth": "3px", "dividerTopic": "true",
	}})
	div := &page.Nodes[i]
	for _, style := range []string{"solid", "dashed", "dotted", "double", "groove", "fade"} {
		div.Props["dividerStyle"] = style
		if err := d.Validate(); err != nil {
			t.Fatalf("authored %s divider refused: %v", style, err)
		}
	}
	div.Props["dividerStyle"] = "unknown-rule"
	if err := d.Validate(); err == nil {
		t.Fatal("unrecognized display style was accepted")
	}
	div.Props = map[string]string{"dividerKind": "text", "dividerText": "Next chapter", "dividerGap": "0.75rem", "dividerAlign": "center"}
	if err := d.Validate(); err != nil {
		t.Fatalf("native text divider refused: %v", err)
	}
	div.Props["dividerImage"] = "assets/unrelated.png"
	if err := d.Validate(); err == nil {
		t.Fatal("accepted two incompatible center types")
	}
	// Existing divider styles remain in the schema and do not acquire new defaults.
	for _, style := range []string{"", "dots", "wide", "wave"} {
		div.Props = map[string]string{"style": style}
		if err := d.Validate(); err != nil {
			t.Fatalf("pre-gallery divider %q no longer reads: %v", style, err)
		}
	}
}
