package html

import (
	"strings"
	"testing"

	"studiora/internal/ports"
)

func TestTokenStyles(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Fonts[0].Stack = "Verdana, sans-serif"
	d.Tokens.Fonts[1].Stack = "Garamond, serif"
	d.Tokens.Colors[0].Value = "#fefefe"
	d.Tokens.Colors[1].Value = "#222222"
	d.Tokens.FontSizes[1].Value = "1.125rem"
	d.Tokens.ContentWidth, d.Tokens.WideWidth = "62ch", "80rem"
	d.Tokens.Base.LineHeight = "1.75"
	css := string(compile(t, ports.Source{Design: d}).Files["site/"+Stylesheet])
	for _, want := range []string{
		"--font-body: Verdana, sans-serif;",
		"--font-heading: Garamond, serif;",
		"--color-base: #fefefe;",
		"--color-contrast: #222222;",
		"--size-medium: 1.125rem;",
		"--content-width: 62ch;",
		"--wide-width: 80rem;",
		"--body-font: var(--font-body);",
		"--heading-font: var(--font-heading);",
		"--body-line-height: 1.75;",
		"body { margin: 0; background: var(--color-base); color: var(--color-contrast); font-family: var(--body-font);",
		"h1, h2, h3, h4, h5, h6 { font-family: var(--heading-font);",
		"h1 { font-size: var(--size-huge, var(--title-size)); }",
		"h2 { font-size: var(--title-size); }",
		"h3, h4, h5 { font-size: var(--body-size); }",
		"a { color: inherit; text-decoration: underline; }",
		".is-constrained > * { max-width: var(--content-width);",
		".is-stack { display: flex; flex-direction: column; flex-wrap: nowrap; align-items: stretch; gap: var(--gap); }",
		".button { display: inline-block; padding: .6em 1.2em; border: 2px solid currentColor; border-radius: 4px;",
		".button.is-fill { background: var(--color-contrast); color: var(--color-base); border-color: var(--color-contrast); }",
		".site-title { font-family: var(--body-font); font-size: var(--title-size);",
		".menu a { color: inherit; text-decoration: none; }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("compiled stylesheet missing %q", want)
		}
	}
}

func TestTokenStyleFallbacks(t *testing.T) {
	d := loadStarter(t, "blank")
	d.Tokens.FontSizes = nil
	d.Tokens.Base.LineHeight = ""
	css := stylesheet(d, false, nil)
	for _, want := range []string{
		"--body-size: var(--size-medium, 1rem);",
		"--title-size: var(--size-large, 1.5rem);",
		"--heading-font: var(--font-body);",
		"--body-line-height: 1.6;",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("compiled stylesheet missing %q", want)
		}
	}
}

// Found by the fidelity gate: the list, quote and video resets cancelled
// the flow spacing above them, and slides had none, while WordPress spaces
// both with the block gap. Resets now sit in :where(); slides space like
// groups.
func TestFlowSpacingReachesListsQuotesAndSlides(t *testing.T) {
	d := loadStarter(t, "simple")
	css := string(compile(t, ports.Source{Design: d}).Files["site/"+Stylesheet])
	for _, want := range []string{
		":where(.list, .quote, .video) { margin: 0; }",
		".group, .slide { --gap: var(--block-gap); }",
		".slide > * + * { margin-block-start: var(--gap); }",
	} {
		if !strings.Contains(css, want) {
			t.Errorf("missing %q", want)
		}
	}
	for _, gone := range []string{".list { margin: 0", ".quote { margin: 0", ".video { margin: 0"} {
		if strings.Contains(css, gone) {
			t.Errorf("a reset that beats the flow spacing is back: %q", gone)
		}
	}
}
