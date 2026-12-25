package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestTextButtonAndMenuSpacing(t *testing.T) {
	d, _ := styledDoc(t)
	d.Schema = design.AuthoringControlsSchemaVersion
	d.Tokens.RegionGap = "0px"
	home := &d.Pages[0]
	home.Nodes = append(home.Nodes,
		design.Node{Type: design.NodeButton, Props: map[string]string{"text": "See the plan", "url": "#", "style": "text", "textDecoration": "none"}},
		design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "overlay": "tablet", "itemGap": "2.5rem"}})
	files := compile(t, ports.Source{Design: d}).Files
	page, css := string(files["site/index.html"]), string(files["site/"+Stylesheet])
	for _, want := range []string{`class="button is-text `, `<nav class="menu overlay-tablet"`, `<div class="menu-bar"><ul style="gap:2.5rem">`} {
		if !strings.Contains(page, want) {
			t.Errorf("page lacks %s", want)
		}
	}
	for _, want := range []string{".button.is-text { padding: 0;", "text-decoration: none;", "body > :not(.skip-link) + * { margin-block-start: 0px; }", ".overlay-tablet > .menu-bar { display: block; }"} {
		if !strings.Contains(css, want) {
			t.Errorf("stylesheet lacks %s", want)
		}
	}
}
