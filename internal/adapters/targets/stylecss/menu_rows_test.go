package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestMenuRowsClass(t *testing.T) {
	for display, want := range map[string]string{"": "", "resources": "", "rows": "menu-in-rows menu-as-rows", "tiles": "menu-in-rows menu-as-tiles"} {
		if got := MenuRowsClass(design.Node{Type: design.NodeMenu, Props: map[string]string{"menuDisplay": display}}); got != want {
			t.Errorf("%q = %q, want %q", display, got, want)
		}
	}
}

func TestMenuRowsCSS(t *testing.T) {
	css := MenuRowsCSS(MenuRowsSelectors{List: "ul", Item: "li", Link: "a", Icon: "::before"})
	for _, want := range []string{
		":root .menu-in-rows ul > li > a { display: flex;", "min-block-size: 44px",
		":root .menu-as-tiles ul > li > a { flex-direction: column;", "a::before { flex: none; margin: 0; color: var(--menu-active, currentColor); }",
		"details:has(> .menu-in-rows) > summary {",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("no %q in %s", want, css)
		}
	}
}
