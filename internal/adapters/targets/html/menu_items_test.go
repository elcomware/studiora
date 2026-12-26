package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestMegaPanelColumnsAndPageOwnership(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.AuthoringControlsSchemaVersion
	home, about := d.Pages[0].ID, d.Pages[1].ID
	d.Menus[0].Items = []design.MenuItem{{Label: "Work", Page: about, PanelImage: "assets/card.webp",
		Panel: &design.MenuPanel{Intro: "Clean & green", Link: "See all", Caption: "Report", CaptionURL: "/report/"},
		Items: []design.MenuItem{{Label: "First", URL: "/first/"}, {Label: "Wells", URL: "/wells/", GroupTitle: "Water", Description: "Repairs"}}}}
	d.Pages[0].BelongsTo = about
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeMenu, Props: map[string]string{
		"menu": d.Menus[0].ID, "overlay": "never", "submenu": "mega", "panelBackdrop": "dim", "panelPlacement": "window"}})
	src := ports.Source{Design: d, Assets: map[string][]byte{"card.webp": []byte("art")}}
	b := compile(t, src)
	body := string(b.Files["site/index.html"])
	for _, want := range []string{
		`studiora-mega-menu studiora-mega-header studiora-mega-window studiora-mega-dim`,
		`<li class="has-studiora-mega studiora-mega-sections"><a href="about/" aria-current="true">Work</a>`,
		// Without a heading of its own the panel uses the item's label.
		`<li class="studiora-mega-intro studiora-menu-described"><a href="about/"><span class="studiora-mega-title">Work</span><span class="menu-item-description">Clean &amp; green</span></a><ul><li><a href="about/">See all</a></li></ul></li>`,
		`<li class="studiora-mega-group is-untitled"><span class="studiora-mega-title">Work</span><ul><li><a href="/first/">First</a></li></ul></li>`,
		`<li class="studiora-mega-group"><span class="studiora-mega-title">Water</span><ul><li class="studiora-menu-described"><a href="/wells/">Wells<span class="menu-item-description">Repairs</span></a></li></ul></li>`,
		`<li class="studiora-mega-art studiora-mega-feature"><a href="/report/"><img src="assets/card.webp" alt="" decoding="async" loading="lazy"><span class="studiora-mega-caption">Report</span></a></li>`,
	} {
		if !strings.Contains(body, want) {
			t.Errorf("missing %s", want)
		}
	}
	if css := string(b.Files["site/studiora.css"]); !strings.Contains(css, "200vmax") || !strings.Contains(css, "header:not(.is-sticky):has(.studiora-mega-header)") || !strings.Contains(css, ".studiora-mega-feature") ||
		// A tall phone menu scrolls; wrapping would push its items off the side.
		!strings.Contains(css, "z-index: 30; flex-direction: column; flex-wrap: nowrap;") {
		t.Error("the stylesheet lacks the panel rules")
	}
	// A hover menu keeps the same links as a plain list.
	d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Props["submenu"] = ""
	body = string(compile(t, src).Files["site/index.html"])
	if strings.Contains(body, "studiora-mega-intro") || !strings.Contains(body, `<li><a href="/first/">First</a></li><li class="studiora-menu-described">`) {
		t.Error("a hover menu should list its links without the panel's columns")
	}
	if d.Pages[0].ID != home {
		t.Fatal("fixture changed")
	}
}

func TestTranslatedPageIsCurrentInASharedMenu(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.AuthoringControlsSchemaVersion
	d.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
	about := d.Pages[1]
	d.Pages = append(d.Pages, design.Page{ID: "about-fr", Slug: "a-propos", Title: "À propos", Status: design.PagePublished,
		Language: "fr", TranslationOf: about.ID, Nodes: []design.Node{{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "overlay": "never"}}}})
	d.Menus[0].Items = []design.MenuItem{{Label: "About", Page: about.ID}}
	b := compile(t, ports.Source{Design: d})
	found := false
	for name, file := range b.Files {
		if strings.Contains(name, "a-propos") {
			found = strings.Contains(string(file), `aria-current="page">About</a>`)
		}
	}
	if !found {
		t.Error("the French page is not marked in a menu that names its English page")
	}
}

func TestPageInTwoSectionsIsCurrentInOne(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.AuthoringControlsSchemaVersion
	page := d.Pages[1].ID
	d.Menus[0].Items = []design.MenuItem{
		{Label: "First", URL: "/first/", Items: []design.MenuItem{{Label: "Copy", Page: page}}},
		{Label: "Own", Page: page},
	}
	d.Parts[0].Nodes = []design.Node{{Type: design.NodeMenu, Props: map[string]string{
		"menu": d.Menus[0].ID, "overlay": "never", "activeStyle": "line"}}}
	body := string(compile(t, ports.Source{Design: d}).Files["site/"+d.Pages[1].Slug+"/index.html"])
	if strings.Contains(body, `aria-current="page">Copy`) || !strings.Contains(body, `aria-current="page">Own`) {
		t.Error("the page should be current only at its own item")
	}
}

func TestSubmenuArrowsAreDrawnAndTurn(t *testing.T) {
	css := string(compile(t, ports.Source{Design: loadStarter(t, "simple")}).Files["site/studiora.css"])
	if strings.Contains(css, "▾") || !strings.Contains(css, "rotate(45deg)") || !strings.Contains(css, "rotate(225deg)") {
		t.Error("submenu arrows should be thin, turn when open and stay out of the item's name")
	}
}

func TestSubmenusOnAClickKeepTheirPageAndTakeTurns(t *testing.T) {
	d := loadStarter(t, "simple")
	about := d.Pages[1]
	d.Menus[0].Items = []design.MenuItem{
		{Label: "Portals", Page: about.ID, Items: []design.MenuItem{{Label: "Families", Page: about.ID, Anchor: "families"}}},
		{Label: "Contact", Page: about.ID, Items: []design.MenuItem{{Label: "Map", URL: "/map/", Items: []design.MenuItem{{Label: "Parking", URL: "/parking/"}}}}},
	}
	d.Parts[0].Nodes = []design.Node{{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "overlay": "never", "submenu": "click"}}}
	page := string(compile(t, ports.Source{Design: d}).Files["site/index.html"])
	for _, want := range []string{
		`<details name="menu-1"><summary>Portals</summary><ul><li><a href="about/#families">Families</a></li></ul>`,
		`<details name="menu-1"><summary>Contact</summary><ul><li><a href="about/">Contact</a></li>`,
		`<details><summary>Map</summary><ul><li><a href="/map/">Map</a></li>`,
	} {
		if !strings.Contains(page, want) {
			t.Errorf("missing %s in\n%s", want, page)
		}
	}
	canvas := string(compile(t, ports.Source{Design: d, Preview: true}).Files["site/index.html"])
	if strings.Contains(canvas, "has-submenu\"") || !strings.Contains(canvas, `Families</`) {
		t.Error("the canvas selects on a click, so its submenus must open on hover")
	}
	css := string(compile(t, ports.Source{Design: d}).Files["site/studiora.css"])
	if !strings.Contains(css, ".menu li ul { display: none; position: absolute; top: 100%; inset-inline-start: 0;") {
		t.Error("a submenu must start at its item in right-to-left pages too")
	}
	if !strings.Contains(css, "min-width: 12rem; color: var(--color-") {
		t.Error("a submenu has the page's background, so it needs the page's text colour in a dark header")
	}
}
