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
		"display: inline-flex; vertical-align: middle",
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
