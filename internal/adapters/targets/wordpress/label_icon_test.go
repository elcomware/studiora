package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestLabelIconClassesKeepNativeEditableBlocksAndShipStyles(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Read & apply", "url": "/apply/", "style": "outline", "labelIcon": "star"}},
		design.Node{Type: design.NodeHeading, Props: map[string]string{"text": "A heading", "level": "3", "labelIcon": "assets/icon-local.svg", "labelIconPosition": "end"}},
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Plain after a missing icon", "labelIcon": "assets/icon-unavailable.svg"}},
	)
	normalized := d.ForWrite()
	d = &normalized
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Slug: "label-proof", Version: "1.0.0", Design: d, Assets: map[string][]byte{"icon-local.svg": []byte("<svg/>")}})
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	body := string(f["label-proof/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "label icons", body)
	for _, want := range []string{`is-style-outline studiora-label-icon-`, `<a class="wp-block-button__link wp-element-button" href="/apply/">Read &amp; apply</a>`, `>A heading</h3>`, `>Plain after a missing icon</p>`} {
		if !strings.Contains(body, want) {
			t.Errorf("missing %q from %s", want, body)
		}
	}
	css := string(f["label-proof/studiora-assets.css"])
	for _, want := range []string{`> .wp-block-button__link::before`, `::after`, `data:image/svg+xml;base64,`, `assets/icon-local.svg`, `margin-inline-end`, `margin-inline-start`} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q from %s", want, css)
		}
	}
	if strings.Contains(css, "icon-unavailable.svg") || strings.Contains(body, "<svg") {
		t.Error("icon must not inject an SVG into native editable block content, or reference a missing asset")
	}
	files := string(f["label-proof/functions.php"])
	if !strings.Contains(files, "studiora-assets.css") || !strings.Contains(files, "add_editor_style") {
		t.Fatal("icons need a portable stylesheet in both editor and visitor")
	}
}

func TestLabelIconSpaceAndFarEdge(t *testing.T) {
	button := func(gap string) design.Node {
		return design.Node{Type: design.NodeButton, Props: map[string]string{"labelIcon": "star", "labelIconPosition": "edge", "labelIconGap": gap, "labelIconSize": "3rem"}}
	}
	if labelIconClass(button("1rem")) == labelIconClass(button("2rem")) {
		t.Fatal("two spaces share one class")
	}
	var b strings.Builder
	writeLabelIconCSS(&b, &design.Document{Pages: []design.Page{{Nodes: []design.Node{button("2rem")}}}}, nil)
	for _, want := range []string{"justify-content: space-between", "::after", "margin-inline-start: 2rem", "inline-size: 3rem; block-size: 3rem"} {
		if !strings.Contains(b.String(), want) {
			t.Errorf("missing %q from %s", want, b.String())
		}
	}
}

func TestSidewaysLabelIconMirrorsOnRightToLeftPages(t *testing.T) {
	css := func(icon string) string {
		var b strings.Builder
		node := design.Node{Type: design.NodeButton, Props: map[string]string{"labelIcon": icon, "labelIconPosition": "end"}}
		writeLabelIconCSS(&b, &design.Document{Pages: []design.Page{{Nodes: []design.Node{node}}}}, nil)
		return b.String()
	}
	const mirror = "> .wp-block-button__link:dir(rtl)::after { transform: scaleX(-1); }"
	if !strings.Contains(css("arrow-right"), mirror) || strings.Contains(css("star"), ":dir(rtl)") {
		t.Errorf("only sideways icons mirror:\n%s", css("arrow-right"))
	}
}

func TestButtonWidthIsAShareOfItsRow(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{{Type: design.NodeButton, Props: map[string]string{"text": "Go", "url": "#", "boxWidth": "50%"}}}
	css := customCSS(d)
	if !strings.Contains(css, ".wp-block-button { width: 50%; }") || !strings.Contains(css, ".wp-block-button__link { width: 100%; }") {
		t.Errorf("the block should take the width and its link should fill it:\n%s", css)
	}
}
