package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestDividerGalleryRendersNativeSemanticsAndScopedStyles(t *testing.T) {
	doc := loadStarter(t, "simple")
	p := &doc.Pages[0]
	p.Nodes = append(p.Nodes,
		design.Node{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "line", "dividerStyle": "double", "dividerAlign": "start"}},
		design.Node{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "text", "dividerText": "A <new> chapter", "dividerTopic": "true"}},
		design.Node{Type: design.NodeSeparator, Props: map[string]string{"dividerKind": "shape", "dividerShape": "zigzag"}},
		design.Node{Type: design.NodeSpacer, Props: map[string]string{"height": "2rem", "dividerSpecimen": "true"}},
	)
	published := compile(t, ports.Source{Design: doc})
	page := string(published.Files["site/index.html"])
	for _, item := range []string{
		`data-divider-style="double" aria-hidden="true"`, `role="separator"`, `A &lt;new&gt; chapter`,
		`data-divider-shape="zigzag"`, `data-divider-style="space"`,
	} {
		if !strings.Contains(page, item) {
			t.Errorf("published page missing %s", item)
		}
	}
	if strings.Contains(page, "divider-space-preview") {
		t.Fatal("published space carries editor decoration")
	}
	css := string(published.Files["site/studiora.css"])
	if !strings.Contains(css, `[data-divider-style="double"]`) || !strings.Contains(css, `clip-path:`) {
		t.Fatal("portable line and edge styles missing")
	}
	preview := compile(t, ports.Source{Design: doc, Preview: true})
	if !strings.Contains(string(preview.Files["site/index.html"]), "divider-space-preview") {
		t.Fatal("gallery spacer needs a visible editor-only marker")
	}
}

func TestDividerSpacerResolvesEditedTokenAndKeepsBreakpoints(t *testing.T) {
	doc := loadStarter(t, "simple")
	doc.Tokens.Spacing = append(doc.Tokens.Spacing, design.Size{Slug: "curated", Value: "26px"})
	p := &doc.Pages[0]
	p.Nodes = append(p.Nodes, design.Node{Type: design.NodeSpacer, Props: map[string]string{
		"height": "2rem", "dividerSpecimen": "true", "dividerSpace": "curated", "dividerSpaceTablet": "20px", "dividerSpaceMobile": "14px",
	}})
	check := func(value string) {
		t.Helper()
		b := compile(t, ports.Source{Design: doc})
		html := string(b.Files["site/index.html"])
		if !strings.Contains(html, "--divider-space:"+value+";--divider-space-tablet:20px;--divider-space-mobile:14px") {
			t.Fatal("configured desktop, tablet and phone spacing was not compiled")
		}
	}
	check("26px")
	doc.Tokens.Spacing[len(doc.Tokens.Spacing)-1].Value = "42px"
	check("42px")
}

func TestShapeDividerTracksAdjacentResponsiveSolidPalette(t *testing.T) {
	doc := loadStarter(t, "simple")
	before := design.Node{Type: design.NodeGroup, Props: map[string]string{
		"tag": "section", "background": "base", "background@mobile": "accent", "background@tablet": "contrast",
	}}
	after := design.Node{Type: design.NodeGroup, Props: map[string]string{
		"tag": "section", "background": "contrast", "background@desktop": "accent",
	}}
	doc.Pages[0].Nodes = []design.Node{before, {Type: design.NodeSeparator, Props: map[string]string{
		"dividerKind": "shape", "dividerShape": "cloud",
	}}, after}
	for _, preview := range []bool{false, true} {
		b := compile(t, ports.Source{Design: doc, Preview: preview})
		page := string(b.Files["site/index.html"])
		for _, decl := range []string{
			"--divider-before:var(--color-base)", "--divider-before-mobile:var(--color-accent)",
			"--divider-before-tablet:var(--color-contrast)", "--divider-after:var(--color-contrast)",
			"--divider-after-desktop:var(--color-accent)",
		} {
			if !strings.Contains(page, decl) {
				t.Errorf("preview=%t: shaped join is missing adjacent palette %s", preview, decl)
			}
		}
	}
}

func TestColumnSeparatorsAreOptInAndNotContent(t *testing.T) {
	doc := loadStarter(t, "simple")
	row := &doc.Pages[0].Nodes[0]
	if row.Type != design.NodeColumns || len(row.Children) != 2 {
		t.Fatal("fixture no longer has a two-column row")
	}
	plain := compile(t, ports.Source{Design: doc})
	if strings.Contains(string(plain.Files["site/studiora.css"]), "studiora-column-separators") {
		t.Fatal("default project gained unrequested divider styling")
	}
	if row.Props == nil {
		row.Props = map[string]string{}
	}
	row.Props["columnSeparators"] = "true"
	styled := compile(t, ports.Source{Design: doc})
	html, css := string(styled.Files["site/index.html"]), string(styled.Files["site/studiora.css"])
	if !strings.Contains(html, "columns studiora-column-separators") || strings.Count(html, "studiora-column-separators") != 1 ||
		!strings.Contains(css, "border-inline-start") || !strings.Contains(css, "border-block-start") ||
		strings.Contains(html, `role="separator"`) {
		t.Fatal("decorative responsive column separator was not confined to the opted-in row")
	}
	row.Props["columnSeparators"] = "arbitrary"
	if doc.Validate() == nil {
		t.Fatal("unexpected arbitrary serialization for the checked control")
	}
}

func TestMobileKeepIsOptInInPreviewAndExport(t *testing.T) {
	doc := loadStarter(t, "simple")
	row := &doc.Pages[0].Nodes[0]
	if row.Type != design.NodeColumns || len(row.Children) != 2 {
		t.Fatal("fixture needs 2 real columns")
	}
	if row.Props == nil {
		row.Props = map[string]string{}
	}
	row.Props["mobileColumns"] = "keep"
	row.Props["columnSeparators"] = "true"
	for _, preview := range []bool{false, true} {
		bundle := compile(t, ports.Source{Design: doc, Preview: preview})
		html, css := string(bundle.Files["site/index.html"]), string(bundle.Files["site/studiora.css"])
		if strings.Count(html, "studiora-columns-keep") != 1 {
			t.Errorf("preview=%t: mobile Keep must apply only to the authored row", preview)
		}
		if !strings.Contains(css, ".columns.studiora-columns-keep { flex-direction: row; align-items: var(--columns-align); }") ||
			!strings.Contains(css, ".studiora-column-separators:not(.studiora-columns-keep, .studiora-columns-pairs, .studiora-columns-scroll) > .column + .column") {
			t.Errorf("preview=%t: mobile Keep lost the row direction or separator axis", preview)
		}
	}
	row.Props["mobileColumns"] = "unrecognized"
	if doc.Validate() == nil {
		t.Fatal("unexpected mobile columns value is accepted")
	}
}
