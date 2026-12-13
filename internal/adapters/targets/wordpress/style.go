package wordpress

import (
	"fmt"
	"strings"
	"studiora/internal/adapters/targets/totop"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// Style properties (schema batch S1) on WordPress. Core blocks have no
// per-device styles, so a styled node's block carries a class (className)
// and theme.json styles.css holds the rules, the same rules the canvas and
// the static site use. theme.json custom CSS needs no plugin, so the theme
// keeps its look on a fresh WordPress.
//
// Selectors start with :root so they outrank WordPress's own block and
// element styles (mostly :root :where(...), specificity 0,1,0).

var styleOpts = stylecss.Options{Vars: stylecss.Vars{
	Color:   func(s string) string { return "var(--wp--preset--color--" + s + ")" },
	Font:    func(s string) string { return "var(--wp--preset--font-family--" + s + ")" },
	Size:    func(s string) string { return "var(--wp--preset--font-size--" + s + ")" },
	Spacing: func(s string) string { return "var(--wp--preset--spacing--" + s + ")" },
}}

var wpElementSelectors = map[string]string{
	"link":                 ":root a:where(:not(.wp-element-button))",
	"link:hover":           ":root a:where(:not(.wp-element-button)):hover",
	"button":               ":root .wp-block-button:not(.is-style-outline) .wp-block-button__link",
	"button:hover":         ":root .wp-block-button:not(.is-style-outline) .wp-block-button__link:hover",
	"button-outline":       ":root .wp-block-button.is-style-outline .wp-block-button__link",
	"button-outline:hover": ":root .wp-block-button.is-style-outline .wp-block-button__link:hover",
	"heading":              ":root :is(h1, h2, h3, h4, h5, h6)",
	"h1":                   ":root h1", "h2": ":root h2", "h3": ":root h3", "h4": ":root h4", "h5": ":root h5", "h6": ":root h6",
	"site-title": ":root .wp-block-site-title", "menu": ":root .wp-block-navigation",
}

// withoutAssets drops background images from design assets: theme.json
// custom CSS is printed into the page and cannot point into the theme
// folder, so those rules go to studiora-assets.css instead (assets.go).
func withoutAssets(props map[string]string) map[string]string {
	out := map[string]string{}
	for k, v := range props {
		if base, _ := design.SplitProp(k); base == "backgroundImage" && strings.HasPrefix(v, "assets/") {
			continue
		}
		out[k] = v
	}
	return out
}

// nodeSelector is where a node's style goes: buttons style their link, as
// the canvas does, everything else its block wrapper.
func nodeSelector(n design.Node, class string) string {
	if n.Type == design.NodeButton {
		return ":root ." + class + " .wp-block-button__link"
	}
	return ":root ." + class
}

// linkReach gives the link colour to the links WordPress keeps from it, as
// the canvas does: there every <a> takes the element layer's link colour
// unless a rule of that layer is more specific. Core Navigation sets its
// links to inherit at (0,2,0), above the global link rule, and the outline
// button variation colours its text and border with currentColor.
func linkReach(b *strings.Builder, t design.Tokens) {
	for _, state := range []string{"", ":hover"} {
		color := map[string]string{}
		for k, v := range t.Elements["link"+state] {
			if base, _ := design.SplitProp(k); base == "color" {
				color[k] = v
			}
		}
		if len(color) == 0 {
			continue
		}
		styleOpts.Rules(b, t, "", ":root .wp-block-navigation a.wp-block-navigation-item__content"+state, color)
		outline := map[string]string{}
		for k, v := range color {
			if _, own := t.Elements["button-outline"+state][k]; !own {
				outline[k] = v
			}
		}
		if len(outline) > 0 {
			styleOpts.Rules(b, t, "", ":root .wp-block-button.is-style-outline > .wp-block-button__link:not(.has-text-color)"+state, outline)
		}
	}
}

// customCSS is theme.json styles.css: body, element defaults, node styles.
func customCSS(d *design.Document) string {
	var b strings.Builder
	t := d.Tokens
	b.WriteString(layoutCSS(d))
	if usesType(d, design.NodeIcon) {
		b.WriteString(".studiora-icon { display: inline-flex; line-height: 1; font-size: 1.5rem; }\n")
	}
	if t.ScrollToTop {
		b.WriteString(totop.CSS(":root ", "var(--wp--preset--color--"+t.Base.Text+")", "var(--wp--preset--color--"+t.Base.Background+")"))
	}
	if len(t.Body) > 0 {
		styleOpts.Rules(&b, t, "", ":root body", withoutAssets(t.Body))
	}
	for _, key := range design.ElementKeys {
		if m := t.Elements[key]; len(m) > 0 {
			styleOpts.Rules(&b, t, "", wpElementSelectors[key], withoutAssets(m))
		}
	}
	linkReach(&b, t)
	for _, r := range stylecss.Collect(d) {
		styleOpts.Rules(&b, t, r.Node.Type, nodeSelector(r.Node, r.Class), withoutAssets(stylecss.Props(r.Node)))
	}
	return b.String()
}

// styleIssues reports style values WordPress output leaves out.
func styleIssues(d *design.Document) []design.Issue {
	var out []design.Issue
	report := func(path string, props map[string]string) {
		for _, k := range design.SortedKeys(props) {
			if base, _ := design.SplitProp(k); base == "backgroundImage" && strings.HasPrefix(props[k], "assets/") && themeAsset(props[k]) == "" {
				out = append(out, design.Issue{Path: path,
					Message: fmt.Sprintf("%s %q is not a file name WordPress can ship; rename it in Images.", k, props[k])})
			}
		}
	}
	report("tokens.body", d.Tokens.Body)
	for _, key := range sortedKeys(d.Tokens.Elements) {
		report("tokens.elements."+key, d.Tokens.Elements[key])
	}
	var visit func(string, []design.Node)
	visit = func(p string, ns []design.Node) {
		for i, n := range ns {
			np := fmt.Sprintf("%s/%d", p, i)
			report(np, n.Props)
			visit(np, n.Children)
		}
	}
	for _, p := range d.Parts {
		visit("part:"+p.ID, p.Nodes)
	}
	for _, tpl := range d.Templates {
		visit("template:"+tpl.ID, tpl.Nodes)
	}
	for _, p := range d.Pages {
		visit("page:"+p.ID, p.Nodes)
	}
	return out
}

// classed adds a node's style class to a block's attributes and returns it
// for the saved markup ("" when the node has no style).
func classed(n design.Node, attrs map[string]any) string {
	c := stylecss.Class(n)
	if c == "" {
		return ""
	}
	if prev, ok := attrs["className"].(string); ok && prev != "" {
		attrs["className"] = prev + " " + c
	} else {
		attrs["className"] = c
	}
	return c
}

// join adds a class to a class list when it is set.
func join(classes, c string) string {
	if c == "" {
		return classes
	}
	return classes + " " + c
}

// usesType reports whether any part, template or page has a node of type.
func usesType(d *design.Document, nt design.NodeType) bool {
	var walk func([]design.Node) bool
	walk = func(ns []design.Node) bool {
		for _, n := range ns {
			if n.Type == nt || walk(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Parts {
		if walk(p.Nodes) {
			return true
		}
	}
	for _, t := range d.Templates {
		if walk(t.Nodes) {
			return true
		}
	}
	for _, p := range d.Pages {
		if walk(p.Nodes) {
			return true
		}
	}
	return false
}
