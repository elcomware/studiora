package wordpress

import (
	"strings"

	"studiora/internal/domain/design"
)

const megaMenuClass = "studiora-mega-menu"

func usesMegaMenu(d *design.Document) bool {
	var found bool
	visit := func(_ string, n design.Node) {
		found = found || n.Type == design.NodeMenu && n.Prop("submenu") == "mega"
	}
	for _, part := range d.Parts {
		walkAnchorNodes("", part.Nodes, visit)
	}
	for _, tpl := range d.Templates {
		walkAnchorNodes("", tpl.Nodes, visit)
	}
	for _, page := range d.Pages {
		walkAnchorNodes("", page.Nodes, visit)
	}
	return found
}

// Core still opens, closes and focuses the top-level submenu. The grid
// applies only to a nonmodal desktop menu, including overlay: never.
func writeMegaCSS(b *strings.Builder) {
	const list = `:is(.studiora-mega-menu > .wp-block-navigation__container, .studiora-mega-menu .wp-block-navigation__responsive-container:not(.is-menu-open) .wp-block-navigation__container)`
	const item = ":root " + list + " > .has-child"
	const panel = item + " > .wp-block-navigation__submenu-container"
	b.WriteString(`@media (min-width: 600px) {
  :root .studiora-mega-menu { position: relative; }
  ` + item + ` { position: static; }
  ` + panel + ` { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); inset-inline: auto 0; text-align: start; }
  ` + item + `:is(:hover, :focus-within, :has(> .wp-block-navigation-submenu__toggle[aria-expanded="true"])) > .wp-block-navigation__submenu-container {
    width: min(34rem, calc(100vw - 2rem)); min-width: 0;
  }
  ` + panel + ` .wp-block-navigation__submenu-container {
    position: static; visibility: inherit; opacity: 1; width: auto; height: auto; border: 0; min-width: 0; overflow: visible;
  }
  ` + panel + ` .wp-block-navigation__submenu-icon { display: none; }
}
`)
}
