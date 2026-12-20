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
	css := CSS(":root ", "var(--a)", "var(--b)", "")
	for _, want := range []string{
		":root .to-top { position: fixed;", "border-radius: 50%;", "background: var(--a); color: var(--b);",
		":root .to-top:focus-visible", "prefers-reduced-motion: no-preference",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("CSS lacks %q:\n%s", want, css)
		}
	}
	if strings.Contains(CSS("", "x", "y", ""), ":root") {
		t.Error("an empty prefix must not scope the rules")
	}
}

func TestAppearancePresetsAreOptInAndScriptless(t *testing.T) {
	base := CSS(":root ", "#111111", "#ffffff", "")
	if strings.Contains(base, "border: 2px") || strings.Contains(base, "border-radius: .55rem") {
		t.Fatal("a new preset changed the default")
	}
	if !strings.Contains(Markup, `href="#" aria-label="Back to top"`) {
		t.Fatal("the scriptless accessible link changed")
	}
	for style, want := range map[string]string{"rounded-square": "border-radius: .55rem", "outline": "border: 2px solid #111111"} {
		css := CSS(":root ", "#111111", "#ffffff", style)
		if !strings.Contains(css, want) || !strings.Contains(css, ":root .to-top:focus-visible") || !strings.Contains(css, "prefers-reduced-motion: no-preference") {
			t.Fatalf("unexpected CSS for %s: %s", style, css)
		}
	}
}
