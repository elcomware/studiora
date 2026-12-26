package stylecss

import (
	"slices"
	"strings"

	"studiora/internal/domain/design"
)

// Classes of a menu whose Mega panels open under the whole header.
const (
	MegaUnderHeader = "studiora-mega-header"
	MegaWindow      = "studiora-mega-window" // and as wide as the header
)

// MegaPlaceClass is a menu's Mega panel placement class, or "".
func MegaPlaceClass(n design.Node) string {
	if n.Prop("submenu") != "mega" {
		return ""
	}
	switch n.Prop("panelPlacement") {
	case "header":
		return MegaUnderHeader
	case "window":
		return MegaUnderHeader + " " + MegaWindow
	}
	return ""
}

// MegaPlaceCSS hangs the panels from the header the menu sits in. item is a
// menu row's item that owns a panel, and panel leads from it to its panel.
// Without a header around the menu nothing changes. The bridge keeps the
// pointer on the item on its way down.
func MegaPlaceCSS(item, panel, wide string) string {
	const in = ":is(header ." + MegaUnderHeader + " *)"
	item = ":root " + item
	margin := "max(var(" + menuEdge + ", 1rem), calc((100% - " + wide + ") / 2))"
	return ":where(header:not(.is-sticky):has(." + MegaUnderHeader + ")) { position: relative; }\n" +
		":root header ." + MegaUnderHeader + ", " + item + in + " { position: static; }\n" +
		item + in + panel + " { position: absolute; inset: 100% " + margin + " auto; margin-block-start: 0; }\n" +
		item + ":is(header ." + MegaWindow + " *)" + panel + " { inset-inline: 0; border-inline: 0; padding-inline: " + margin + "; }\n" +
		item + in + ":hover::after { content: \"\"; display: block; position: relative; z-index: 1; block-size: 6rem; margin-block-end: -6rem; }\n"
}

// menuEdge is the side padding of the header row a menu sits in, so that its
// panels start where the row's own content does.
const menuEdge = "--studiora-menu-edge"

// StickyHeaderCSS stops a link to a section below a header that stays in view,
// not behind it. The browser cannot tell how tall that header is, so this
// leaves room for a top bar above a menu.
func StickyHeaderCSS(d *design.Document) string {
	if !slices.ContainsFunc(d.Parts, func(p design.Part) bool { return p.Sticky }) {
		return ""
	}
	return "html { scroll-padding-block-start: 8rem; }\n"
}

// MenuEdgeCSS hands the padding of the box around each menu with panels under
// the header down to those panels, for every device.
func (o Options) MenuEdgeCSS(d *design.Document) string {
	var b strings.Builder
	seen := map[string]bool{}
	padded := func(n design.Node) bool {
		return n.Prop("paddingX") != "" || n.VariesPerDevice("paddingX")
	}
	var walk func([]design.Node, *design.Node)
	walk = func(nodes []design.Node, box *design.Node) {
		for _, n := range nodes {
			if MegaPlaceClass(n) != "" && box != nil && !seen[Class(*box)] {
				seen[Class(*box)] = true
				rule := func(prop string) string {
					if v := box.Prop(prop); v != "" {
						return ":root ." + Class(*box) + " { " + menuEdge + ": " + o.value(d.Tokens, "paddingX", v) + "; }\n"
					}
					return ""
				}
				b.WriteString(rule("paddingX"))
				for _, at := range design.Breakpoints {
					if css := rule("paddingX@" + string(at.Device)); css != "" {
						b.WriteString("@media (min-width: " + at.MinWidth + ") {\n" + css + "}\n")
					}
				}
			}
			inner := box
			if padded(n) {
				inner = &n
			}
			walk(n.Children, inner)
		}
	}
	for _, part := range d.Parts {
		walk(part.Nodes, nil)
	}
	return b.String()
}
