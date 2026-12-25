package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestMenuActiveMarksOnlyMenusThatAskForIt(t *testing.T) {
	menu := design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": "main"}}
	if got := MenuActiveClass(menu); got != "" {
		t.Fatalf("an untouched menu got %q", got)
	}
	menu.Props["activeColor"] = "accent"
	var b strings.Builder
	opts.NodeRules(&b, tokens, menu, ".m", ".m")
	if MenuActiveClass(menu) != "menu-active" || !strings.Contains(b.String(), ".m { --menu-active: C(accent); }") {
		t.Fatalf("class %q, rules %s", MenuActiveClass(menu), b.String())
	}
	menu.Props["activeStyle"] = "line"
	if got := MenuActiveClass(menu); got != "menu-active menu-active-line" {
		t.Fatalf("got %q", got)
	}
	menu.Props["menuDisplay"] = "resources"
	if got := MenuActiveClass(menu); got != "" {
		t.Fatalf("resource links have no active item, got %q", got)
	}
}

func TestMenuActiveCSSKeepsTheLineAndTheWordsApart(t *testing.T) {
	css := MenuActiveCSS(MenuActiveSelectors{Item: "li", Active: []string{":has(> a[aria-current])"}, Label: []string{"a", "button"}, Arrow: []string{"i"}})
	for _, want := range []string{
		":root .menu-active:not(.menu-active-line) li:is(:has(> a[aria-current])) > a,\n",
		":root .menu-active.menu-active-line li:is(:has(> a[aria-current])) > button { text-decoration: underline 2px var(--menu-active, currentColor);",
		":root .menu-active li:is(:has(> a[aria-current])) > i { color: var(--menu-active, currentColor); }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in\n%s", want, css)
		}
	}
}
