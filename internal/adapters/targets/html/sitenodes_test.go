package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func siteDoc(t *testing.T) *design.Document {
	t.Helper()
	d := loadStarter(t, "simple")
	d.Meta.Description = "Bread & cakes"
	d.Parts[0].Sticky = true
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeSiteLogo, Props: map[string]string{"src": "assets/logo.png", "width": "120px"}},
		design.Node{Type: design.NodeSiteTagline, Props: map[string]string{"align": "center"}},
		design.Node{Type: design.NodeSocialLinks, Props: map[string]string{"size": "large", "justify": "end"}, Children: []design.Node{
			{Type: design.NodeSocialLink, Props: map[string]string{"service": "instagram", "url": "https://instagram.com/bakery"}},
			{Type: design.NodeSocialLink, Props: map[string]string{"service": "mail", "url": "mailto:hi@example.com", "label": "Write to us"}},
		}},
		design.Node{Type: design.NodeCopyright, Props: map[string]string{"from": "2019"}},
	)
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	return d
}

func TestSiteNodes(t *testing.T) {
	d := siteDoc(t)
	d.Meta.Name = "Bakery"
	b := compile(t, ports.Source{Name: "Bakery project", Design: d, Year: 2026})
	home, about := string(b.Files["site/index.html"]), string(b.Files["site/about/index.html"])
	for _, want := range []string{
		`class="part part-` + d.Parts[0].ID + ` is-sticky"`,
		`<a class="site-logo" href="./"><img src="assets/logo.png" alt="Bakery" style="width:120px"></a>`,
		`<p class="site-tagline has-text-align-center">Bread &amp; cakes</p>`,
		`<ul class="social-links is-size-large justify-end">`,
		`<a class="social-link is-instagram" href="https://instagram.com/bakery" rel="me noopener"><svg`,
		`<span class="screen-reader-text">Instagram</span>`,
		`<a class="social-link is-mail" href="mailto:hi@example.com"><svg`,
		`<span class="screen-reader-text">Write to us</span>`,
		`<p class="copyright">© 2019–2026 Bakery</p>`,
	} {
		if !strings.Contains(home, want) {
			t.Errorf("home lacks %q", want)
		}
	}
	if !strings.Contains(about, `<img src="../assets/logo.png"`) || !strings.Contains(about, `<a class="site-logo" href="../">`) {
		t.Error("the logo on an inner page must point back to the root")
	}
	if strings.Contains(home, "<script") {
		t.Error("S2 output must work without script")
	}
}

func TestMenuOverlayAndSubmenus(t *testing.T) {
	d := loadStarter(t, "simple")
	var menu *design.Node
	var find func([]design.Node)
	find = func(ns []design.Node) {
		for i := range ns {
			if ns[i].Type == design.NodeMenu && menu == nil {
				menu = &ns[i]
			}
			find(ns[i].Children)
		}
	}
	find(d.Parts[0].Nodes)
	if menu == nil {
		t.Fatal("simple has no menu in its header")
	}
	d.Menus[0].Items[0].Items = []design.MenuItem{{Label: "Team", URL: "https://example.com/team"}}

	render := func(props map[string]string) string {
		for k, v := range props {
			menu.Props[k] = v
		}
		if err := d.Validate(); err != nil {
			t.Fatal(err)
		}
		return string(compile(t, ports.Source{Design: d}).Files["site/index.html"])
	}
	mobile := render(nil)
	if !strings.Contains(mobile, `<details class="menu-overlay"><summary aria-label="Menu">`) || !strings.Contains(mobile, `<div class="menu-bar">`) {
		t.Error("the default menu needs both the phone toggle and the row")
	}
	never := render(map[string]string{"overlay": "never", "orientation": "vertical"})
	if strings.Contains(never, "menu-overlay") || !strings.Contains(never, `class="menu overlay-never is-vertical"`) {
		t.Error("overlay never: no toggle; vertical: a class")
	}
	always := render(map[string]string{"overlay": "always", "submenu": "click"})
	if strings.Contains(always, "menu-bar") {
		t.Error("overlay always: no row")
	}
	first := d.Menus[0].Items[0].Label
	if !strings.Contains(always, `<li class="has-submenu"><details name="menu-1-overlay"><summary>`+first+`</summary><ul>`) ||
		!strings.Contains(always, `>Team</a>`) {
		t.Errorf("submenu click must open with a details element:\n%s", always)
	}
}

func TestMegaMenuGroupsNestedItemsInBothMenuLayouts(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Menus[0].Items[0].Items = []design.MenuItem{
		{Label: "First column", Page: "home"},
		{Label: "Second column", Page: "home"},
	}
	var menu *design.Node
	var setMega func([]design.Node)
	setMega = func(nodes []design.Node) {
		for i := range nodes {
			if nodes[i].Type == design.NodeMenu {
				nodes[i].Props["submenu"] = "mega"
				menu = &nodes[i]
			}
			setMega(nodes[i].Children)
		}
	}
	for _, part := range d.Parts {
		setMega(part.Nodes)
	}
	bundle := compile(t, ports.Source{Design: d})
	markup := string(bundle.Files["site/index.html"])
	if strings.Count(markup, `<ul class="studiora-mega-panel">`) != 2 || strings.Count(markup, `>Second column</a>`) != 2 {
		t.Error("both the mobile overlay and desktop bar must group top-level mega items")
	}
	// Test the column's links at the renderer boundary while schema validation
	// rejects the empty children of third-level menu items.
	d.Menus[0].Items[0].Items[0].Items = []design.MenuItem{{Label: "Nested link", Page: "home"}}
	if menu == nil {
		t.Fatal("simple has no menu")
	}
	r := renderer{doc: d}
	r.menu(*menu, "", "")
	if markup := r.b.String(); strings.Count(markup, `>Nested link</a>`) != 2 || strings.Count(markup, `class="studiora-mega-panel"`) != 2 {
		t.Error("a column's links must be rendered in both menus without creating a second panel")
	}
	css := string(bundle.Files["site/"+Stylesheet])
	for _, selector := range []string{`.has-studiora-mega:is(:hover, :focus-within) > .studiora-mega-panel`,
		`.menu-overlay .has-studiora-mega > .studiora-mega-panel`} {
		if !strings.Contains(css, selector) {
			t.Errorf("mega menu CSS is missing %s", selector)
		}
	}
}

func TestMenuSectionHrefKeepsDestinationOnEveryPage(t *testing.T) {
	d := loadStarter(t, "simple")
	for i := range d.Pages {
		d.Pages[i].Nodes = append(d.Pages[i].Nodes, design.Node{Type: design.NodeHeading, Props: map[string]string{"text": "Story", "anchor": "story"}})
	}
	about := &d.Pages[1]
	about.Slug = "our-company"
	d.Menus[0].Items[0].Items = []design.MenuItem{
		{Label: "Company Story", Page: about.ID, Anchor: "story"},
		{Label: "Home Story", Page: d.Pages[0].ID, Anchor: "story"},
		{Label: "Local Story", URL: "#story"},
	}
	for _, preview := range []bool{false, true} {
		b := compile(t, ports.Source{Design: d, Preview: preview})
		for path, want := range map[string][]string{
			"site/index.html":             {`href="our-company/#story">Company Story`, `href="./#story">Home Story`, `href="#story">Local Story`},
			"site/our-company/index.html": {`href="../our-company/#story">Company Story`, `href="../#story">Home Story`, `href="#story">Local Story`, `id="story"`},
		} {
			for _, marker := range want {
				if !strings.Contains(withoutWritable(string(b.Files[path])), marker) {
					t.Errorf("preview=%t %s lacks %s", preview, path, marker)
				}
			}
		}
	}
}
