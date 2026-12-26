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
	for _, want := range []string{"inset: 100% max(var(--studiora-menu-edge, 1rem), calc((100% - 70rem) / 2)) auto", "inset-inline: 0; border-inline: 0; padding-inline: max(var(--studiora-menu-edge, 1rem)", ":where(header:not(.is-sticky):has("} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in %s", want, css)
		}
	}
}

// Panels start where the header row's own content does, on every device.
func TestMenuEdgeCSS(t *testing.T) {
	menu := design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": "main", "submenu": "mega", "panelPlacement": "window"}}
	row := design.Node{Type: design.NodeGroup, Children: []design.Node{menu}}
	bar := design.Node{Type: design.NodeGroup, Props: map[string]string{"paddingX": "1rem", "paddingX@desktop": "5vw"}, Children: []design.Node{row}}
	d := &design.Document{Parts: []design.Part{{ID: "header", Nodes: []design.Node{bar}}}}
	want := ":root ." + Class(bar) + " { --studiora-menu-edge: 1rem; }\n@media (min-width: 1024px) {\n:root ." + Class(bar) + " { --studiora-menu-edge: 5vw; }\n}\n"
	if got := (Options{}).MenuEdgeCSS(d); got != want {
		t.Errorf("got\n%s\nwant\n%s", got, want)
	}
	menu.Props["panelPlacement"] = ""
	if got := (Options{}).MenuEdgeCSS(d); got != "" {
		t.Errorf("a menu that opens panels under its words needs no edge: %s", got)
	}
}

func TestStickyHeaderStaysInViewAndLeavesRoom(t *testing.T) {
	if css := MegaPlaceCSS(".item", " > ul", "70rem"); !strings.Contains(css, "header:not(.is-sticky):has(") {
		t.Error("a header with panels under it must keep its sticky position")
	}
	d := &design.Document{Parts: []design.Part{{ID: "header", Area: design.AreaHeader}}}
	if StickyHeaderCSS(d) != "" {
		t.Error("only a sticky header covers a section")
	}
	d.Parts[0].Sticky = true
	if !strings.Contains(StickyHeaderCSS(d), "scroll-padding-block-start") {
		t.Error("a link to a section stops behind the sticky header")
	}
}
