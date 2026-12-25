package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestMegaPlacement(t *testing.T) {
	menu := func(submenu, place string) design.Node {
		return design.Node{Type: design.NodeMenu, Props: map[string]string{"submenu": submenu, "panelPlacement": place}}
	}
	for _, c := range []struct{ submenu, place, want string }{
		{"mega", "", ""}, {"mega", "header", MegaUnderHeader}, {"mega", "window", MegaUnderHeader + " " + MegaWindow}, {"click", "window", ""},
	} {
		if got := MegaPlaceClass(menu(c.submenu, c.place)); got != c.want {
			t.Errorf("%s %s = %q, want %q", c.submenu, c.place, got, c.want)
		}
	}
	css := MegaPlaceCSS(".item", " > .panel", "70rem")
	for _, want := range []string{"inset: 100% max(1rem, calc((100% - 70rem) / 2)) auto", "inset-inline: 0; padding-inline: max(1rem", ":where(header:has("} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in %s", want, css)
		}
	}
}
