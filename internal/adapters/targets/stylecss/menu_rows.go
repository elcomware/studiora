package stylecss

import "studiora/internal/domain/design"

// MenuRowsClass is the class of a menu shown as rows or as tiles, or "".
func MenuRowsClass(n design.Node) string {
	if !n.MenuInRows() {
		return ""
	}
	return "menu-in-rows menu-as-" + n.Prop("menuDisplay")
}

// MenuRowsSelectors name one target's menu markup.
type MenuRowsSelectors struct {
	List string // within the menu
	Item string // a direct child of List
	Link string // a direct child of Item
	Icon string // appended to Link
}

// MenuRowsCSS draws a menu as a panel of shortcuts, each large enough for a
// finger: ruled rows, or tiles with the icon above the words. An expandable
// section around such a menu gets a toggle of the same size.
func MenuRowsCSS(s MenuRowsSelectors) string {
	const menu = ":root .menu-in-rows"
	list := menu + " " + s.List
	item := list + " > " + s.Item
	link := item + " > " + s.Link
	const tiles = ":root .menu-as-tiles"
	tile := tiles + " " + s.List + " > " + s.Item + " > " + s.Link
	return menu + " { inline-size: 100%; }\n" +
		list + " { flex-wrap: nowrap; align-items: stretch; gap: 0; inline-size: 100%; }\n" +
		menu + ":not(.menu-as-tiles) " + s.List + " { flex-direction: column; }\n" +
		menu + ":not(.menu-as-tiles) " + s.List + " > " + s.Item + " + " + s.Item + " { border-block-start: 1px solid color-mix(in srgb, currentColor 16%, transparent); }\n" +
		item + " { display: block; margin: 0; }\n" +
		link + " { display: flex; align-items: center; gap: .65rem; box-sizing: border-box; min-block-size: 44px; padding: .45rem .75rem; line-height: 1.25; }\n" +
		link + ":hover { text-decoration: none; background: color-mix(in srgb, currentColor 9%, transparent); }\n" +
		link + ":focus-visible { outline-offset: -3px; }\n" +
		link + s.Icon + " { flex: none; margin: 0; color: var(--menu-active, currentColor); }\n" +
		tile + " { flex-direction: column; justify-content: center; gap: .25rem; inline-size: 4.25rem; max-inline-size: 100%; min-block-size: 3.1rem; padding: .3rem .2rem; line-height: 1.15; text-align: center; }\n" +
		tile + s.Icon + " { font-size: 1.6em; }\n" +
		`:root details:has(> .menu-in-rows) > summary { display: flex; align-items: center; gap: .3rem; box-sizing: border-box; min-block-size: 44px; padding: .45rem .75rem; white-space: nowrap; }
:root details[open]:has(> .menu-in-rows) > summary { border-block-end: 1px solid color-mix(in srgb, currentColor 16%, transparent); }
:root details[class] > summary + .menu-in-rows { margin-block-start: 0; }
:root details:has(> .menu-in-rows)[class*="is-mark-"] > summary::after { flex: none; margin-inline-start: auto; }
`
}
