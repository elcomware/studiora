package stylecss

import (
	"strings"
	"testing"
)

func TestMegaSectionsCSS(t *testing.T) {
	s := MegaSelectors{Bar: ".bar ul", Panel: ".p", List: "ul", Content: "a", Title: ".t", Description: ".d", WithIcon: " > a:has(.i)", Icon: " > .i"}
	sections := MegaSectionsCSS(s)
	for _, want := range []string{
		// A panel's only group fills what the introduction and picture leave.
		".p:not(:has(> .studiora-mega-group ~ .studiora-mega-group)) > .studiora-mega-intro ~ .studiora-mega-group { grid-column: 2 / -1; }",
		":has(~ .studiora-mega-feature) { grid-column-end: -2; }",
		".p > .studiora-mega-group > ul > * > a:has(.i) > .i { position: absolute;",
	} {
		if !strings.Contains(sections, want) {
			t.Errorf("missing %q in\n%s", want, sections)
		}
	}
	for css, want := range map[string]string{
		MegaSectionsCSS(s):    ".p > .studiora-mega-group.is-untitled > a { position: absolute;",
		MenuDescriptionCSS(s): ".studiora-menu-described.studiora-menu-described > a > .d { display: inline-block;",
		// The shade stops at the panel's top edge, so the header stays clear.
		MegaDimCSS(s): ".studiora-mega-dim .bar ul { box-shadow: 0 0 0 200vmax rgb(0 0 0 / .35); clip-path: inset(0 -200vmax -200vmax); }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q in\n%s", want, css)
		}
	}
}
