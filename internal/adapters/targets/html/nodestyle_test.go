package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func styledDoc(t *testing.T) (*design.Document, design.Node) {
	t.Helper()
	d := loadStarter(t, "simple")
	d.Tokens.Spacing = []design.Size{{Slug: "md", Name: "Medium", Value: "1.5rem"}}
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/paper.png", "backgroundSize": "cover"}
	d.Tokens.Elements = map[string]map[string]string{
		"link:hover": {"color": d.Tokens.Colors[0].Slug},
		"h2":         {"fontSize": "2rem", "fontSize@desktop": "3rem"},
	}
	n := design.Node{Type: design.NodeParagraph, Props: map[string]string{
		"text":           "Styled",
		"padding":        "md 2px",
		"padding@tablet": "3rem",
		"padding@mobile": "0.75rem",
		"background":     d.Tokens.Colors[1].Slug,
		"shadow":         "small",
		"fontFamily":     d.Tokens.Fonts[0].Slug,
		"hidden@desktop": "true",
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	return d, n
}

func TestNodeStylesCompileMobileFirst(t *testing.T) {
	d, n := styledDoc(t)
	b := compile(t, ports.Source{Design: d})
	css := string(b.Files["site/"+Stylesheet])
	page := string(b.Files["site/index.html"])
	cls := styleClass(n)
	if cls == "" || !strings.Contains(page, `<p class="`+cls+`">Styled</p>`) {
		t.Fatalf("page does not carry %q:\n%s", cls, page)
	}
	c, f := d.Tokens.Colors[1].Slug, d.Tokens.Fonts[0].Slug
	for _, want := range []string{
		"--spacing-md: 1.5rem;",
		"." + cls + " { background-color: var(--color-" + c + "); font-family: var(--font-" + f + "); padding: var(--spacing-md) 2px; box-shadow: " + design.Shadows["small"] + "; }",
		"@media (min-width: 600px) {\n  ." + cls + " { padding: 3rem; }\n}",
		"@media (width < 600px) {\n  ." + cls + " { padding: 0.75rem; }\n}",
		"@media (min-width: 1024px) {\n  ." + cls + " { display: none !important; }\n}",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet lacks %q", want)
		}
	}
	if strings.Contains(css, "@media (max-width: 599.98px) {\n  ."+cls) {
		t.Error("hidden@desktop leaked to phones")
	}
}

func TestHiddenFollowsTheCascadeAcrossDevices(t *testing.T) {
	d := loadStarter(t, "simple")
	n := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "x", "hidden": "true", "hidden@desktop": "false"}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
	css := string(compile(t, ports.Source{Design: d}).Files["site/"+Stylesheet])
	cls := styleClass(n)
	for _, want := range []string{
		"@media (max-width: 599.98px) {\n  ." + cls + " { display: none !important; }",
		"@media (min-width: 600px) and (max-width: 1023.98px) {\n  ." + cls + " { display: none !important; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet lacks %q", want)
		}
	}
	if strings.Contains(css, "@media (min-width: 1024px) {\n  ."+cls) {
		t.Error("node hidden on desktop although hidden@desktop is false")
	}
	preview := string(compile(t, ports.Source{Design: d, Preview: true}).Files["site/"+Stylesheet])
	if strings.Contains(preview, "."+cls+" { display: none") || !strings.Contains(preview, "."+cls+" { opacity: .35;") {
		t.Error("preview must dim hidden nodes, not remove them, so they stay selectable")
	}
}

func TestBodyAndElementDefaults(t *testing.T) {
	d, _ := styledDoc(t)
	css := string(compile(t, ports.Source{Design: d}).Files["site/"+Stylesheet])
	for _, want := range []string{
		"@layer studiora-base, studiora-elements;",
		`body { background-image: url("assets/paper.png"); background-size: cover; }`,
		"a:where(:not(.button.is-fill)):hover { color: var(--color-" + d.Tokens.Colors[0].Slug + "); }",
		"h2 { font-size: 2rem; }",
		"@media (min-width: 1024px) {\n  h2 { font-size: 3rem; }\n}",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet lacks %q", want)
		}
	}
	// Element defaults sit in their own layer after the base layer, so a
	// node's own (unlayered) style always wins.
	if i, j := strings.Index(css, "@layer studiora-elements {"), strings.Index(css, "@layer studiora-base {"); i < 0 || j < 0 || i < j {
		t.Error("element defaults must come in their layer after the base layer")
	}
}

func TestResponsiveLayoutProps(t *testing.T) {
	d := loadStarter(t, "simple")
	g := design.Node{Type: design.NodeGroup, Props: map[string]string{"layout": "stack", "layout@tablet": "row", "gap@tablet": "2rem", "justify@desktop": "end"},
		Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "a"}}}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, g)
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	css := string(compile(t, ports.Source{Design: d}).Files["site/"+Stylesheet])
	cls := styleClass(g)
	for _, want := range []string{
		"@media (min-width: 600px) {\n  ." + cls + " { --gap: 2rem; gap: 2rem; display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; }",
		"@media (min-width: 1024px) {\n  ." + cls + " { justify-content: flex-end; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet lacks %q\n%s", want, css[strings.Index(css, "."+cls):])
		}
	}
}

func TestStyleClassIsStable(t *testing.T) {
	a := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "a", "padding": "1rem"}}
	b := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "b", "padding": "1rem"}}
	if styleClass(a) != styleClass(b) || styleClass(a) == "" {
		t.Error("equal styles must share a class, whatever the content")
	}
	if styleClass(design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "x"}}) != "" {
		t.Error("a node without style must get no class")
	}
}

func TestContainerWidthPresets(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{"containerWidth": "full"}, Children: []design.Node{
		{Type: design.NodeGroup, Props: map[string]string{"containerWidth": "content"}},
		{Type: design.NodeColumns, Props: map[string]string{"containerWidth": "wide"}, Children: []design.Node{{Type: design.NodeColumn}}},
	}})
	b := compile(t, ports.Source{Design: d})
	page, css := string(b.Files["site/index.html"]), string(b.Files["site/"+Stylesheet])
	for _, want := range []string{"group studiora-width-full", "group studiora-width-content", "columns studiora-width-wide"} {
		if !strings.Contains(page, want) {
			t.Errorf("missing %q from page", want)
		}
	}
	if !strings.Contains(css, "--studiora-container-limit: min(100%, var(--content-width))") || !strings.Contains(css, "--studiora-container-limit: min(100%, var(--wide-width))") || !strings.Contains(css, "--studiora-container-limit: 100%") {
		t.Error("presets must use theme widths and never add viewport units")
	}
}
