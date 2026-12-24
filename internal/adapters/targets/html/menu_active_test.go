package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestMenuMarksActiveItemsOnlyWhenAsked(t *testing.T) {
	d := loadStarter(t, "simple")
	plain := compile(t, ports.Source{Name: "Bakery", Design: d})
	if css := string(plain.Files["site/studiora.css"]); strings.Contains(css, "menu-active") {
		t.Fatal("a site without the control ships its styles")
	}
	d.Schema = design.AuthoringControlsSchemaVersion
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeMenu, Props: map[string]string{
		"menu": d.Menus[0].ID, "submenu": "mega", "activeStyle": "line", "activeColor": d.Tokens.Colors[0].Slug}})
	b := compile(t, ports.Source{Name: "Bakery", Design: d})
	if home := string(b.Files["site/index.html"]); !strings.Contains(home, "menu-active menu-active-line st-") {
		t.Error("the menu lacks its active classes")
	}
	css := string(b.Files["site/studiora.css"])
	for _, want := range []string{
		"--menu-active: var(--",
		`:has(> a[aria-current="page"])`,
		`:has(> :is(ul, details) a[aria-current="page"])`,
		":has(> details[open])",
		") > .studiora-mega-disclosure > summary { color: var(--menu-active, currentColor); }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet lacks %q", want)
		}
	}
}
