package wordpress

import (
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

func (w *blockWriter) menuURL(it design.MenuItem) string {
	if it.Page == "" {
		return it.URL
	}
	url := w.pageURL(it.Page)
	if it.Anchor != "" {
		url += "#" + it.Anchor
	}
	return url
}

func menuAttrs(label, url, description string, classes ...string) map[string]any {
	attrs := map[string]any{"label": label, "kind": "custom"}
	if url != "" {
		attrs["url"] = url
	}
	if description != "" {
		attrs["description"] = description
		classes = append(classes, stylecss.MenuDescribed)
	}
	if cls := strings.Join(strings.Fields(strings.Join(classes, " ")), " "); cls != "" {
		attrs["className"] = cls
	}
	return attrs
}

func (w *blockWriter) submenu(attrs map[string]any, write func()) {
	w.open("navigation-submenu", attrs)
	write()
	w.close("navigation-submenu")
}

func (w *blockWriter) menuBranch(items []design.MenuItem, top, mega bool) {
	for i, it := range items {
		if top {
			w.menuSection = i
		}
		sections := top && mega && it.PanelSections()
		cls := menuItemArtworkClasses(it, top)
		if sections {
			// A caption takes the panel's picture into its own link.
			cls = menuItemArtworkClasses(it, it.Panel == nil || it.Panel.Caption == "") + " " + stylecss.MegaSections
		}
		if section, listed := w.menuCurrent[it.Page]; listed && section != w.menuSection && it.Anchor == "" {
			cls += " " + menuElsewhereClass
		}
		attrs := menuAttrs(it.Label, w.menuURL(it), it.Description, cls)
		switch {
		case sections:
			w.submenu(attrs, func() { w.megaSections(it) })
		case len(it.Items) > 0:
			w.submenu(attrs, func() { w.menuBranch(it.Items, false, false) })
		default:
			w.void("navigation-link", attrs)
		}
	}
}

// megaSections writes an introduction and each link group as a nested submenu,
// so visitors, the block editor and other themes still get plain core links.
func (w *blockWriter) megaSections(it design.MenuItem) {
	// The item itself marks the current page, not the panel's own copies of it.
	copied := ""
	if w.menuCurrent != nil {
		copied = menuElsewhereClass
	}
	panel := it.Panel
	if panel == nil {
		panel = &design.MenuPanel{}
	}
	if panel.HasIntro() {
		title := panel.Title
		if title == "" {
			title = it.Label
		}
		attrs := menuAttrs(title, w.menuURL(it), panel.Intro, stylecss.MegaIntro, copied)
		if panel.Link == "" {
			w.void("navigation-link", attrs)
		} else {
			w.submenu(attrs, func() { w.void("navigation-link", menuAttrs(panel.Link, w.menuURL(it), "", copied)) })
		}
	}
	for _, group := range it.PanelGroups() {
		title, untitled := group.Title, ""
		if title == "" {
			title, untitled = it.Label, stylecss.MegaUntitled
		}
		w.submenu(menuAttrs(title, "", "", stylecss.MegaGroup, untitled), func() { w.menuBranch(group.Items, false, false) })
	}
	if art := panelArtworkClass(it); art != "" && panel.Caption != "" {
		w.void("navigation-link", menuAttrs(panel.Caption, w.menuURL(it.CaptionTarget()), "", stylecss.MegaFeature, art, copied))
	}
}

var megaSelectors = stylecss.MegaSelectors{
	Bar: megaBarPanel,
	// Repeated to outrank core's own submenu rules and the plain Mega grid.
	Panel:       ":root .studiora-mega-menu .has-child." + stylecss.MegaSections + " > " + strings.Repeat(".wp-block-navigation__submenu-container", 4),
	List:        ".wp-block-navigation__submenu-container",
	Content:     ".wp-block-navigation-item__content",
	Title:       ".wp-block-navigation-item__label",
	Description: ".wp-block-navigation-item__description",
}

// menuPanelCSS adds the rules for the menu content a design really uses.
func menuPanelCSS(d *design.Document) string {
	css := ""
	if d.UsesMenuDescriptions() {
		css += stylecss.MenuDescriptionCSS(megaSelectors)
	}
	if d.UsesMenuSections() {
		css += megaSelectors.Panel + " " + megaSelectors.Content + " { padding: 0; }\n" +
			stylecss.MegaSectionsCSS(megaSelectors) +
			megaSelectors.Panel + "::after { grid-column: auto !important; aspect-ratio: 4 / 3 !important; }\n" +
			"@media (min-width: 600px) {\n  :root " + megaBarList + " > .has-child." + stylecss.MegaSections + " > .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container { inset-inline: max(1rem, calc((100% - var(--wp--style--global--wide-size, 1200px)) / 2)); padding: 1.5rem; }\n}\n"
	}
	if d.PlacesPanelsUnderHeader() {
		css += "@media (min-width: 600px) {\n" + stylecss.MegaPlaceCSS(megaBarList+" > .has-child", " > .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container", "var(--wp--style--global--wide-size, 1200px)") + "}\n"
	}
	if d.DimsBehindPanels() {
		css += "@media (min-width: 600px) {\n" + stylecss.MegaDimCSS(megaSelectors) + "}\n"
	}
	if usesNode(d, func(n design.Node) bool { return n.Type == design.NodeMenu && n.Prop("overlay") == "tablet" }) {
		css += menuTabletCSS
	}
	return css
}

const (
	// A copy of a link to a page that counts as current in another section.
	menuElsewhereClass = "studiora-menu-elsewhere"
	menuTabletClass    = "studiora-menu-tablet"
	// Between core's 600px and a desktop, keep the button and hide the bar.
	menuTabletCSS = `@media (600px <= width < 1024px) {
  :root .studiora-menu-tablet .wp-block-navigation__responsive-container-open:not(.always-shown) { display: flex; }
  :root .studiora-menu-tablet .wp-block-navigation__responsive-container:not(.hidden-by-default):not(.is-menu-open) { display: none; }
}
`
)
