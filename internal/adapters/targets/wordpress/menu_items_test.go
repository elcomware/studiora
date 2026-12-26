package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestMegaPanelColumnsStayCoreNavigationBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Schema = design.AuthoringControlsSchemaVersion
	about := d.Pages[1]
	d.Menus[0].Items = []design.MenuItem{{Label: "Work", Page: about.ID, PanelImage: "assets/card.webp",
		Panel: &design.MenuPanel{Title: "Our work", Intro: "Clean", Link: "See all", Caption: "Report"},
		Items: []design.MenuItem{{Label: "Wells", URL: "/wells/", GroupTitle: "Water", Description: "Repairs"}}}}
	d.Pages[0].BelongsTo = about.ID
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeMenu, Props: map[string]string{
		"menu": d.Menus[0].ID, "submenu": "mega", "panelBackdrop": "dim", "panelPlacement": "header", "activeStyle": "line"}})
	bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Name: "Bakery", Slug: "my-site", Design: d, Assets: map[string][]byte{"card.webp": []byte("art")}})
	if err != nil {
		t.Fatal(err)
	}
	files := bundles[0].Files
	part := string(files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	for _, want := range []string{
		`studiora-mega-menu studiora-mega-dim studiora-mega-header menu-active`,
		`"className":"studiora-mega-sections"`,
		`"className":"studiora-mega-intro studiora-menu-elsewhere studiora-menu-described","description":"Clean","kind":"custom","label":"Our work"`,
		`"className":"studiora-mega-group","kind":"custom","label":"Water"`,
		`"className":"studiora-menu-described","description":"Repairs"`,
		`"className":"studiora-mega-feature studiora-menu-panel-`,
	} {
		if !strings.Contains(part, want) {
			t.Errorf("missing %s in\n%s", want, part)
		}
	}
	if php := string(files["my-site/functions.php"]); !strings.Contains(php, "'/' => '/"+about.Slug+"/',") {
		t.Error("functions.php does not say which page stands for the front page")
	}
}

func TestSubmenusOnAClickKeepTheLinkOfTheirLabel(t *testing.T) {
	d := loadStarter(t, "simple")
	about := d.Pages[1]
	d.Menus[0].Items = []design.MenuItem{
		{Label: "Portals", Page: about.ID, Items: []design.MenuItem{{Label: "Families", Page: about.ID, Anchor: "families"}}},
		{Label: "Contact", Page: about.ID, Items: []design.MenuItem{{Label: "Map", URL: "/map/"}}},
	}
	part := func(submenu string) string {
		d.Parts[0].Nodes = []design.Node{{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "submenu": submenu}}}
		bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Name: "Bakery", Slug: "my-site", Design: d})
		if err != nil {
			t.Fatal(err)
		}
		out := string(bundles[0].Files["my-site/parts/"+d.Parts[0].ID+".html"])
		checkBlocks(t, "part", out)
		return out
	}
	click := part("click")
	if strings.Count(click, `"label":"Contact"`) != 2 || strings.Count(click, `"label":"Portals"`) != 1 {
		t.Errorf("only a page the submenu does not lead to needs its link inside:\n%s", click)
	}
	if hover := part("hover"); strings.Count(hover, `"label":"Contact"`) != 1 {
		t.Errorf("a label that is a link needs no second one:\n%s", hover)
	}
}
