package stylecss

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

// SectionLanguagesClass names the languages a section shows in, on one page
// that holds them all. An add-on's plugin takes the others off the page.
func SectionLanguagesClass(n design.Node) string {
	if len(n.Languages) == 0 {
		return ""
	}
	out := "studiora-only"
	for _, tag := range n.Languages {
		out += " studiora-in-" + strings.ToLower(tag)
	}
	return out
}

// SectionLanguagesCSS hides the sections of other languages also when nothing
// takes them off the page, but not where the page is edited.
func SectionLanguagesCSS(d *design.Document) string {
	held := d.HeldLanguages()
	if len(held) == 0 {
		return ""
	}
	var b strings.Builder
	rule := func(page, tag string) {
		fmt.Fprintf(&b, "html%s body:not(.block-editor-iframe__body, .wp-admin) .studiora-only:not(.studiora-in-%s) { display: none !important; }\n", page, strings.ToLower(tag))
	}
	others := make([]string, len(held))
	for i, tag := range held {
		others[i] = fmt.Sprintf("[lang=%q i]", tag)
		rule(others[i], tag)
	}
	rule(":not("+strings.Join(others, ", ")+")", design.InOriginal)
	return b.String()
}
