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
// Inline triggers in a block item keep the panel's static vertical
// position below them while fixed inline insets bound it to the viewport.
func writeMegaCSS(b *strings.Builder) {
	const list = `:is(.studiora-mega-menu > .wp-block-navigation__container, .studiora-mega-menu .wp-block-navigation__responsive-container:not(.is-menu-open) .wp-block-navigation__container)`
	const item = ":root " + list + " > .has-child"
	const panel = item + " > .wp-block-navigation__submenu-container"
	b.WriteString(`@media (min-width: 600px) {
  ` + item + ` { display: block; }
  ` + item + ` > :is(.wp-block-navigation-item__content, .wp-block-navigation__submenu-icon) { display: inline-flex; vertical-align: middle; }
  ` + panel + ` {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); text-align: start;
    position: fixed; inset-block: auto;
    inset-inline: max(1rem, calc((100% - 34rem) / 2));
  }
  ` + item + `:is(:hover, :focus-within, :has(> .wp-block-navigation-submenu__toggle[aria-expanded="true"])) > .wp-block-navigation__submenu-container {
    width: auto; min-width: 0; max-block-size: 65dvh; overflow: auto;
  }
  ` + panel + ` .wp-block-navigation__submenu-container {
    position: static; visibility: inherit; opacity: 1; width: auto; height: auto; border: 0; min-width: 0; overflow: visible;
  }
  ` + panel + ` .wp-block-navigation__submenu-icon { display: none; }
}
`)
}

// Decorative extras currently belong to the HTML renderer, not unsupported
// markup inside a core navigation-link. Keep native WordPress editing intact.
func menuArtworkIssues(d *design.Document) []design.Issue {
	var hasArtwork func([]design.MenuItem) bool
	hasArtwork = func(items []design.MenuItem) bool {
		for _, item := range items {
			if item.Icon != "" || item.PanelImage != "" || hasArtwork(item.Items) {
				return true
			}
		}
		return false
	}
	var out []design.Issue
	for _, menu := range d.Menus {
		if hasArtwork(menu.Items) {
			out = append(out, design.Issue{Path: "menu:" + menu.ID,
				Message: "WordPress keeps this menu’s editable links and nesting. Decorative link icons and mega-panel images are only shown in the canvas and Static HTML export."})
		}
	}
	return out
}
