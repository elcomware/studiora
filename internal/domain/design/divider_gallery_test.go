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

func TestFixedDividerColorOnlyAllowsOpaqueHexOnGalleryLines(t *testing.T) {
	for _, c := range []struct {
		kind, value string
		valid       bool
	}{
		{"line", "#2c3C76", true}, {"line", "#123", false}, {"line", "#aabbccff", false},
		{"line", "var(--untrusted)", false}, {"line", "#112233; color:red", false},
		{"shape", "#2c3c76", false}, {"", "#2c3c76", false},
	} {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSeparator, Props: map[string]string{
			"dividerKind": c.kind, "dividerFixedColor": c.value,
		}})
		if c.kind == "shape" {
			d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Props["dividerShape"] = "wave"
		}
		err := d.ForWrite().Validate()
		if (err == nil) != c.valid {
			t.Errorf("%s %q: valid=%v, got %v", c.kind, c.value, c.valid, err)
		}
	}
}

func TestFixedDividerOnlyUpgradesWhenAuthoredAndKeepsItsSchema(t *testing.T) {
	d := load(t, "simple")
	if got := d.ForWrite().Schema; got != d.Schema {
		t.Fatalf("unmodified document schema became %d", got)
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeSeparator, Props: map[string]string{"dividerKind": "line", "dividerFixedColor": "#2c3c76"}})
	if err := d.Validate(); err == nil {
		t.Fatal("old reader would not be warned about fixed divider support")
	}
	d = d.ForWrite()
	if d.Schema != 17 || d.Validate() != nil || d.PublishedDesign().Schema != 17 {
		t.Fatalf("author/export schema not protected: %d %v", d.Schema, d.Validate())
	}
	d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Props["dividerFixedColor"] = ""
	if d.ForWrite().Schema != 17 || d.PublishedDesign().Schema != 1 {
		t.Fatal("stored schema should remain sticky; public projection no longer needs the feature")
	}
}
