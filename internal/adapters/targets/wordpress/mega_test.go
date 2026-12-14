package wordpress

import (
	"strings"
	"testing"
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
