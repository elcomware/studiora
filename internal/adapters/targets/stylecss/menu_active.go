package stylecss

import (
	"strings"

	"studiora/internal/domain/design"
)

// MenuActiveClass carries how a menu marks its active items, or "".
func MenuActiveClass(n design.Node) string {
	if !n.MarksActiveItem() {
		return ""
	}
	class := "menu-active"
	if style := n.Prop("activeStyle"); style != "" {
		class += " menu-active-" + style
	}
	return class
}

// MenuActiveSelectors name one target's menu markup, each relative to an item.
type MenuActiveSelectors struct {
	Item string // a list item, any level
	// Active lists the conditions that make an item active: it links to the
	// current page, its submenu does, or its submenu is open.
	Active []string
	Label  []string // the item's own link or button
	Arrow  []string // its submenu arrow
}

// MenuActiveCSS marks active items. A line and a bolder weight do not depend
// on colour alone; without either, the chosen colour applies to the words.
func MenuActiveCSS(s MenuActiveSelectors) string {
	active := s.Item + ":is(" + strings.Join(s.Active, ", ") + ")"
	list := func(menu string, parts []string) string {
		out := make([]string, len(parts))
		for i, part := range parts {
			out[i] = menu + " " + active + " > " + part
		}
		return strings.Join(out, ",\n")
	}
	const menu = ":root .menu-active"
	return list(menu+":not(.menu-active-line)", s.Label) + " { color: var(--menu-active, currentColor); }\n" +
		list(menu, s.Arrow) + " { color: var(--menu-active, currentColor); }\n" +
		list(menu+".menu-active-line", s.Label) + " { text-decoration: underline 2px var(--menu-active, currentColor); text-underline-offset: .45em; }\n" +
		list(menu+".menu-active-bold", s.Label) + " { font-weight: 700; }\n"
}
