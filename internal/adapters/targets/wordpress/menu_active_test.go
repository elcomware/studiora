package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestPageInTwoSectionsIsCurrentInOne(t *testing.T) {
	d := loadStarter(t, "simple")
	page := d.Pages[1].ID
	d.Menus[0].Items = []design.MenuItem{
		{Label: "First", URL: "/first/", Items: []design.MenuItem{{Label: "Copy", Page: page}}},
		{Label: "Own", Page: page},
	}
	w := blockWriter{doc: d}
	w.menu(design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "activeStyle": "line"}})
	if strings.Count(w.b.String(), menuElsewhereClass) != 1 || !strings.Contains(menuActivePHP(d), "'"+menuElsewhereClass+"'") {
		t.Errorf("only the copy should be left unmarked:\n%s", w.b.String())
	}
}

func TestMenuActiveItemReachesTheNavigationBlock(t *testing.T) {
	d := loadStarter(t, "simple")
	theme := func() map[string][]byte {
		t.Helper()
		bundles, err := Target{}.Compile(ports.Source{Kind: project.KindTheme, Name: "Bakery", Slug: "my-site", Design: d})
		if err != nil {
			t.Fatal(err)
		}
		return bundles[0].Files
	}
	if strings.Contains(string(theme()["my-site/functions.php"]), "studiora_mark_current_menu_item") {
		t.Fatal("a theme without the control ships its hook")
	}
	d.Schema = design.AuthoringControlsSchemaVersion
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeMenu, Props: map[string]string{
		"menu": d.Menus[0].ID, "submenu": "mega", "activeStyle": "bold", "activeColor": d.Tokens.Colors[0].Slug}})
	files := theme()
	part := string(files["my-site/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	if !strings.Contains(part, megaMenuClass+" menu-active menu-active-bold st-") {
		t.Errorf("the navigation block lacks its active classes:\n%s", part)
	}
	// WordPress marks only links that carry a post ID, so the theme does it.
	php := string(files["my-site/functions.php"])
	for _, want := range []string{"render_block_core/navigation-link", "render_block_core/navigation-submenu", "set_attribute( 'aria-current', $current )"} {
		if !strings.Contains(php, want) {
			t.Errorf("functions.php lacks %q", want)
		}
	}
	if css := string(files["my-site/theme.json"]); !strings.Contains(css, `[aria-expanded=\"true\"]`) || !strings.Contains(css, "--menu-active: ") {
		t.Error("the stylesheet lacks the open submenu state or its colour")
	}
}
