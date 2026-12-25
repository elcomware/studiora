package wordpress

import (
	"strings"

	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// Schema batch S4 on WordPress.
//   - Sidebar: the template's content slot becomes a core columns block
//     holding the post content and the sidebar part (stacked on phones, as
//     core columns do; a left sidebar is moved by CSS so phones still see
//     the content first, like the canvas).
//   - Slideshow (ADR 0013): core groups carrying the shared slideshow
//     classes; the theme ships the shared CSS (theme.json styles.css) and
//     script (functions.php enqueues it).
//   - Widget areas: one template part each, filled in the Site Editor.

// wpArea maps a design part area to WordPress's template part areas.
func wpArea(a design.PartArea) string {
	switch a {
	case design.AreaHeader, design.AreaFooter:
		return string(a)
	}
	return "uncategorized"
}

func (w *blockWriter) content(n design.Node) {
	attrs := map[string]any{"layout": map[string]any{"type": "constrained"}}
	classed(n, attrs)
	dynamicAnchor(n, attrs)
	if w.tpl == nil || w.tpl.Sidebar == nil {
		w.void("post-content", attrs)
		return
	}
	side := w.tpl.Sidebar
	part, _ := w.doc.Part(side.Part)
	width := side.Width
	if width == "" {
		width = "30%"
	}
	class := "with-sidebar sidebar-" + side.Side
	w.open("columns", map[string]any{"className": class})
	w.raw(`<div class="wp-block-columns ` + class + `">`)
	w.open("column", nil)
	w.raw(`<div class="wp-block-column">`)
	w.void("post-content", attrs)
	w.raw(`</div>`)
	w.close("column")
	w.open("column", map[string]any{"width": width})
	w.raw(`<div class="wp-block-column" style="flex-basis:` + esc(width) + `">`)
	sidebarClass := "sidebar"
	if side.Height == "full" {
		sidebarClass = join(sidebarClass, sidebarFullClass)
	}
	w.void("template-part", map[string]any{"slug": part.ID, "area": "uncategorized", "tagName": "aside", "className": sidebarClass})
	w.raw(`</div>`)
	w.close("column")
	w.raw(`</div>`)
	w.close("columns")
}

func (w *blockWriter) plainGroup(className, anchor string, write func()) {
	attrs := map[string]any{"className": className, "layout": map[string]any{"type": "default"}}
	id := blockAnchor(anchor, attrs)
	w.open("group", attrs)
	w.raw(`<div class="wp-block-group ` + className + `"` + id + `>`)
	write()
	w.raw(`</div>`)
	w.close("group")
}

func (w *blockWriter) slideshow(n design.Node) {
	classes := slideshow.Classes(n)
	if c := classedName(n); c != "" {
		classes = append(classes, c)
	}
	w.plainGroup(strings.Join(classes, " "), n.Prop("anchor"), func() {
		w.plainGroup("slides", "", func() {
			for _, s := range n.Children {
				name := "slide"
				if c := classedName(s); c != "" {
					name += " " + c
				}
				w.plainGroup(name, s.Prop("anchor"), func() { w.nodes(s.Children) })
			}
		})
	})
}

// classedName is a node's style class, for blocks built by hand.
func classedName(n design.Node) string { return classed(n, map[string]any{}) }

// areaSlug is a widget area's template part slug.
func areaSlug(n design.Node) string { return "area-" + n.Prop("name") }

// areas lists the design's widget areas (names are unique).
func areas(d *design.Document) []design.Node {
	var out []design.Node
	var walk func([]design.Node)
	walk = func(ns []design.Node) {
		for _, n := range ns {
			if n.Type == design.NodeArea {
				out = append(out, n)
			}
			walk(n.Children)
		}
	}
	for _, p := range d.Parts {
		walk(p.Nodes)
	}
	for _, t := range d.Templates {
		walk(t.Nodes)
	}
	return out
}

// layoutCSS is what S4 adds to theme.json styles.css.
func layoutCSS(d *design.Document) string {
	var b strings.Builder
	if slideshow.Uses(d) {
		b.WriteString(slideshow.CSS)
	}
	if len(areas(d)) > 0 {
		// Widgets in an area are spaced like the canvas's flow: none above
		// the first, the block gap between (a template part has no layout).
		b.WriteString(":root .wp-block-template-part.area > * { margin-block: 0; }\n:root .wp-block-template-part.area > * + * { margin-block-start: var(--wp--style--block-gap, 1.5rem); }\n")
	}
	// Lists and quotes as the canvas draws them (html/style.go): the block
	// gap above, nothing below or beside, the same indent and quote size.
	if usesNode(d, func(n design.Node) bool { return stylecss.PhoneColumnPairsClass(n) != "" }) {
		b.WriteString(stylecss.PhoneColumnPairsCSS)
	}
	if usesNode(d, func(n design.Node) bool { return n.Type == design.NodeColumns && n.Prop("mobileColumns") == "keep" }) {
		b.WriteString("@media (width < 782px) { .wp-block-columns.is-not-stacked-on-mobile > .wp-block-column { overflow-wrap: anywhere; } }\n")
	}
	if d.ListsDownloads() {
		b.WriteString(stylecss.DownloadListCSS)
		b.WriteString(downloadListIconCSS)
	}
	if d.LevelsCards() {
		b.WriteString(stylecss.EqualCardsCSS)
	}
	if d.StacksOnTablets() {
		b.WriteString(stylecss.TabletColumnsCSS)
	}
	if usesNode(d, func(n design.Node) bool { return stylecss.PhoneColumnScrollClass(n) != "" }) {
		b.WriteString(stylecss.PhoneColumnScrollCSS)
	}
	if usesType(d, design.NodeList) {
		b.WriteString(":root .wp-block-list { margin-inline: 0; margin-block-end: 0; padding-inline-start: 1.5em; }\n")
		b.WriteString(stylecss.ListMarkerCSS())
		b.WriteString(stylecss.ListMarkerAppearanceCSS(d, styleOpts.Vars.Color))
		b.WriteString(stylecss.ListColumnsCSS(d))
		b.WriteString(stylecss.ListInlineCSS(d))
		b.WriteString(stylecss.ListItemMarkerCSS(d))
		b.WriteString(stylecss.FeatureStateCSS(d))
	}
	b.WriteString(stylecss.RichListItemCSS(d))
	b.WriteString(stylecss.DescriptionListCSS(d))
	b.WriteString(stylecss.StepListCSS(d))
	if usesType(d, design.NodeQuote) {
		b.WriteString(":root .wp-block-quote { margin-inline: 0; margin-block-end: 0; padding-inline-start: 1.25em; border-inline-start: 4px solid currentColor; }\n" +
			":root .wp-block-quote p { font-size: var(--studiora-quote-font-size, var(--wp--preset--font-size--large, 1.5rem)); }\n" +
			":root .wp-block-quote cite { display: block; margin-top: .5rem; font-size: var(--wp--preset--font-size--small, .875rem); font-style: normal; }\n")
	}
	for _, t := range d.Templates {
		if t.Sidebar != nil && t.Sidebar.Side == "left" {
			b.WriteString("@media (min-width: 782px) {\n  :root .wp-block-columns.with-sidebar.sidebar-left { flex-direction: row-reverse; }\n}\n")
			break
		}
	}
	return b.String()
}
