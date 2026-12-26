package html

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// The generated stylesheet puts its defaults in cascade layers, so a node's
// own style (unlayered) always wins over element defaults, and element
// defaults (tokens.elements) win over the built-in look.
const (
	layerBase     = "studiora-base"
	layerElements = "studiora-elements"
)

func styleOptions(preview bool) stylecss.Options {
	v := func(kind string) func(string) string {
		return func(slug string) string { return "var(--" + kind + "-" + slug + ")" }
	}
	return stylecss.Options{Preview: preview, Vars: stylecss.Vars{
		Color: v("color"), Font: v("font"), Size: v("size"), Spacing: v("spacing"),
	}}
}

func styleClass(n design.Node) string {
	return strings.TrimSpace(strings.TrimSpace(stylecss.Class(n)+" "+cardfilter.Class(n)) + " " + photoviewer.Class(n))
}

// nodeRules writes the rule of every styled node in the document once.
func nodeRules(b *strings.Builder, d *design.Document, preview bool) {
	o := styleOptions(preview)
	for _, r := range stylecss.Collect(d) {
		sel := "." + r.Class
		item := sel
		if r.Node.Type == design.NodeButton {
			item = ".buttons:has(> " + sel + ")"
		}
		o.NodeRules(b, d.Tokens, r.Node, sel, item)
		stylecss.AuthoredGutterRules(b, sel, r.Node)
		o.BackgroundRoomRules(b, d.Tokens, sel, r.Node)
	}
}

// elementSelectors maps tokens.elements keys to the selectors they style.
var elementSelectors = map[string]string{
	// A filled button keeps its own text colour, as in WordPress.
	"link": "a:where(:not(.button.is-fill))", "link:hover": "a:where(:not(.button.is-fill)):hover",
	"button": ".button.is-fill", "button:hover": ".button.is-fill:hover",
	"button-outline": ".button.is-outline", "button-outline:hover": ".button.is-outline:hover",
	"button-text": ".button.is-text", "button-text:hover": ".button.is-text:hover",
	"heading": "h1, h2, h3, h4, h5, h6",
	"h1":      "h1", "h2": "h2", "h3": "h3", "h4": "h4", "h5": "h5", "h6": "h6",
	"site-title": ".site-title", "menu": ".menu",
	"paragraph": "p:where(:not(.site-title, .site-tagline, .copyright, .quote p))",
	"quote":     ".quote", "separator": ".separator", "list": ".list",
	"table": ".table", "table-header": ".table thead th",
	"widget": ".area > :where(*)", "widget-title": ".area :where(h1, h2, h3, h4, h5, h6)",
	"post-title": ".studiora-post-title", "post-title:hover": ".studiora-post-title > a:hover",
	"post-meta": ".studiora-post-meta", "pagination": ".studiora-pagination", "breadcrumbs": ".studiora-breadcrumbs",
}

// elementRules writes tokens.body and tokens.elements in their layer.
func elementRules(b *strings.Builder, t design.Tokens, preview bool) {
	if len(t.Body) == 0 && len(t.Elements) == 0 {
		return
	}
	o := styleOptions(preview)
	var inner strings.Builder
	if len(t.Body) > 0 {
		o.Rules(&inner, t, "", "body", t.Body)
	}
	for _, key := range design.ElementKeys {
		if m := t.Elements[key]; len(m) > 0 {
			var kind design.NodeType
			if key == "quote" {
				kind = design.NodeQuote
			}
			o.Rules(&inner, t, kind, elementSelectors[key], m)
		}
	}
	fmt.Fprintf(b, "@layer %s {\n%s}\n", layerElements, inner.String())
}
