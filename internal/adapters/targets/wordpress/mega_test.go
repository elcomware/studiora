package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestMegaPanelUsesViewportInsetsBelowItsTrigger(t *testing.T) {
	var css strings.Builder
	writeMegaCSS(&css)
	got := css.String()
	for _, want := range []string{
		".studiora-mega-menu > .wp-block-navigation__container",
		".wp-block-navigation__responsive-container:not(.is-menu-open)",
		".has-child { display: block; }",
		" > .wp-block-navigation-item__content { display: inline-block; }",
		"position: fixed; inset-block: auto;",
		"inset-inline: max(1rem, calc((100% - 34rem) / 2))",
		":is(:hover, :focus-within, :has(> .wp-block-navigation-submenu__toggle[aria-expanded=\"true\"]))",
		"width: auto; min-width: 0; max-block-size: 65dvh; overflow: auto",
	} {
		if !strings.Contains(got, want) {
			t.Errorf("mega menu CSS lacks %q", want)
		}
	}
}

// A phone menu is laid out by the theme; one with Mega panels also folds.
func TestPhoneMenuDialog(t *testing.T) {
	for _, c := range []struct {
		submenu, overlay string
		dialog, folds    bool
	}{
		{"", "", true, false}, {"mega", "", true, true}, {"mega", "always", true, true}, {"mega", "never", false, false},
	} {
		src := liveSource(t, project.KindSite, false)
		for p := range src.Design.Parts {
			for i := range src.Design.Parts[p].Nodes {
				setMenus(&src.Design.Parts[p].Nodes[i], c.submenu, c.overlay)
			}
		}
		out, err := (Target{}).Compile(src)
		if err != nil {
			t.Fatal(err)
		}
		files := out[0].Files
		css, enqueued := string(files["acme/theme.json"]), strings.Contains(string(files["acme/functions.php"]), menuScript)
		if got := strings.Contains(css, ".is-menu-open { padding: 1rem 1.25rem 2rem; }"); got != c.dialog {
			t.Errorf("%+v: dialog styles = %v", c, got)
		}
		_, shipped := files["acme/"+menuScript]
		if shipped != c.folds || enqueued != c.folds || strings.Contains(css, ".studiora-folds") != c.folds {
			t.Errorf("%+v: script shipped %v, loaded %v", c, shipped, enqueued)
		}
	}
}

func setMenus(n *design.Node, submenu, overlay string) {
	if n.Type == design.NodeMenu {
		n.Props = map[string]string{"menu": n.Prop("menu"), "submenu": submenu, "overlay": overlay}
	}
	for i := range n.Children {
		setMenus(&n.Children[i], submenu, overlay)
	}
}

// A shortcut rail is an expandable section with a menu in rows.
func TestShortcutRail(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	d := src.Design
	d.Schema = design.AuthoringControlsSchemaVersion
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeDetails, Props: map[string]string{"summary": "Guest desk", "labelIcon": "bell"},
		Children: []design.Node{{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "menuDisplay": "rows", "orientation": "vertical", "overlay": "never"}}}})
	out, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	header, css := string(out[0].Files["acme/parts/header.html"]), ""
	for name, file := range out[0].Files {
		if strings.HasSuffix(name, ".css") || strings.HasSuffix(name, "theme.json") {
			css += string(file)
		}
	}
	icon := labelIconClass(d.Parts[0].Nodes[len(d.Parts[0].Nodes)-1])
	if !strings.Contains(header, `"className":"menu-in-rows menu-as-rows"`) || icon == "" || !strings.Contains(header, icon+`"><summary>Guest desk</summary>`) {
		t.Errorf("rail lost its look: %s", header)
	}
	if !strings.Contains(css, "."+icon) || !strings.Contains(css, ".menu-in-rows .wp-block-navigation__container") {
		t.Error("the theme has no rules for the rail")
	}
}

// A sticky header sits in a wrapper; the page keeps its own gap after it.
func TestStickyHeaderKeepsRegionGap(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.Design.Tokens.RegionGap = "0px"
	if css := customCSS(src.Design); !strings.Contains(css, ":has(> header) + *") {
		t.Error("a sticky header leaves a gap above the page")
	}
}

// The arrow and plain submenus look as on the canvas; the dialog keeps core's.
func TestMenuBarLooksLikeTheCanvas(t *testing.T) {
	const bar = ":root .wp-block-navigation .wp-block-navigation__container:not(.is-menu-open *)"
	for _, want := range []string{
		bar + " > .has-child > .wp-block-navigation__submenu-icon > svg { display: none; }",
		"border: solid currentColor; border-width: 0 .085em .085em 0;",
		"box-sizing: border-box; min-inline-size: 12rem; padding: .5rem;",
	} {
		if !strings.Contains(menuBarCSS, want) {
			t.Errorf("menu bar CSS lacks %q", want)
		}
	}
	for _, line := range strings.Split(menuBarCSS, "\n") {
		if strings.HasPrefix(line, ":root") && !strings.HasPrefix(line, bar) {
			t.Errorf("a rule reaches the phone dialog: %s", line)
		}
	}
}
