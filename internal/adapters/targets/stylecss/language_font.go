package stylecss

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

// LanguageFontCSS gives every text in a language the font chosen for it. The
// page says its language, so one rule serves a page made for each language and
// one page that shows them all. Code keeps its own font. shell is what holds
// the design on the page; except names what is not part of the design.
func LanguageFontCSS(d *design.Document, shell, except string, font func(slug string) string) string {
	kept := "code, pre, kbd, samp, code *, pre *"
	if except != "" {
		kept += ", " + except + ", " + except + " *"
	}
	var b strings.Builder
	for _, locale := range d.LanguageStyles() {
		if locale.Font != "" {
			fmt.Fprintf(&b, ":is(%[1]s, %[1]s *):lang(%[2]s):not(%[3]s) { font-family: %[4]s !important; }\n", shell, locale.Tag, kept, font(locale.Font))
		}
		if locale.HeadingLineHeight != "" {
			fmt.Fprintf(&b, "%s :is(h1, h2, h3, h4, h5, h6):lang(%s) { line-height: %s !important; }\n", shell, locale.Tag, locale.HeadingLineHeight)
		}
	}
	return b.String()
}
