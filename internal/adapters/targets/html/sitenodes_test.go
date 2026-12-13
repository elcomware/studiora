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
	b := compile(t, ports.Source{Name: "Bakery", Design: d, Year: 2026})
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
	if !strings.Contains(always, `<li class="has-submenu"><details><summary>`+first+`</summary><ul>`) ||
		!strings.Contains(always, `>Team</a>`) {
		t.Errorf("submenu click must open with a details element:\n%s", always)
	}
}
