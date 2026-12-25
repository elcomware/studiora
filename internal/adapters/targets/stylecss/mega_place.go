package stylecss

import "studiora/internal/domain/design"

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
	margin := "max(1rem, calc((100% - " + wide + ") / 2))"
	return ":where(header:has(." + MegaUnderHeader + ")) { position: relative; }\n" +
		":root header ." + MegaUnderHeader + ", " + item + in + " { position: static; }\n" +
		item + in + panel + " { position: absolute; inset: 100% " + margin + " auto; margin-block-start: 0; }\n" +
		item + ":is(header ." + MegaWindow + " *)" + panel + " { inset-inline: 0; padding-inline: " + margin + "; }\n" +
		item + in + ":hover::after { content: \"\"; display: block; position: relative; z-index: 1; block-size: 6rem; margin-block-end: -6rem; }\n"
}
