package totop

import (
	"strings"
	"testing"
)

func TestMarkupIsAnAccessibleLinkToTheTop(t *testing.T) {
	for _, want := range []string{`href="#"`, `aria-label="Back to top"`, `class="to-top"`} {
		if !strings.Contains(Markup, want) {
			t.Errorf("Markup lacks %s: %s", want, Markup)
		}
	}
}

func TestCSSScopesAndColours(t *testing.T) {
	css := CSS(":root ", "var(--a)", "var(--b)")
	for _, want := range []string{
		":root .to-top { position: fixed;", "border-radius: 50%;", "background: var(--a); color: var(--b);",
		":root .to-top:focus-visible", "prefers-reduced-motion: no-preference",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("CSS lacks %q:\n%s", want, css)
		}
	}
	if strings.Contains(CSS("", "x", "y"), ":root") {
		t.Error("an empty prefix must not scope the rules")
	}
}
