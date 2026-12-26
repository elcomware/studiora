package wordpress

import (
	_ "embed"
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
			w.submenu(attrs, func() {
				if w.menuClick && !it.InSubmenu() {
					// Core makes the label a button without its link, so that moves inside.
					w.void("navigation-link", attrs)
				}
				w.menuBranch(it.Items, false, false)
			})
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
	WithIcon:    `[class*="studiora-menu-icon-"] > .wp-block-navigation-item__content`,
	Icon:        "::before",
}

// menuPanelCSS adds the rules for the menu content a design really uses.
func menuPanelCSS(d *design.Document) string {
	css := ""
	if d.UsesMenuRows() {
		css += stylecss.MenuRowsCSS(stylecss.MenuRowsSelectors{List: ".wp-block-navigation__container", Item: ".wp-block-navigation-item", Link: ".wp-block-navigation-item__content", Icon: "::before"})
	}
	if d.UsesMenuDescriptions() {
		css += stylecss.MenuDescriptionCSS(megaSelectors)
	}
	if d.UsesMenuSections() {
		css += megaSelectors.Panel + " " + megaSelectors.Content + " { padding: 0; }\n" +
			stylecss.MegaSectionsCSS(megaSelectors) +
			megaSelectors.Panel + " > ." + stylecss.MegaFeature + " .wp-block-navigation-item__label { display: block; margin: .75rem .75rem 0; font-weight: 700; }\n" +
			megaSelectors.Panel + "::after { grid-column: auto !important; aspect-ratio: 4 / 3 !important; }\n" +
			"@media (min-width: 600px) {\n  :root " + megaBarList + " > .has-child." + stylecss.MegaSections + " > .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container { inset-inline: max(1rem, calc((100% - var(--wp--style--global--wide-size, 1200px)) / 2)); padding: 1.5rem; }\n}\n"
	}
	if d.PlacesPanelsUnderHeader() {
		css += styleOpts.MenuEdgeCSS(d)
		css += "@media (min-width: 600px) {\n" + stylecss.MegaPlaceCSS(megaBarList+" > .has-child", " > .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container", "var(--wp--style--global--wide-size, 1200px)") + "}\n"
	}
	if usesNode(d, opensMenuDialog) {
		css += menuDialogCSS
		if foldsMenus(d) {
			css += megaDialogCSS
		}
	}
	if d.DimsBehindPanels() {
		css += "@media (min-width: 600px) {\n" + stylecss.MegaDimCSS(megaSelectors) + "}\n"
	}
	if usesNode(d, func(n design.Node) bool { return n.Type == design.NodeMenu && n.Prop("overlay") == "tablet" }) {
		css += menuTabletCSS
	}
	return css
}

func opensMenuDialog(n design.Node) bool {
	return n.Type == design.NodeMenu && !n.ResourceMenu() && n.Prop("overlay") != "never"
}

// foldsMenus reports a phone dialog whose Mega sections fold.
func foldsMenus(d *design.Document) bool {
	return usesNode(d, func(n design.Node) bool { return opensMenuDialog(n) && n.Prop("submenu") == "mega" })
}

const menuScript = "studiora-menu.js"

//go:embed studiora-menu.js
var menuJS []byte

const (
	menuDialog = ":root .wp-block-navigation__responsive-container.is-menu-open"
	menuRows   = menuDialog + " .wp-block-navigation__container"
	// Core takes the dialog's padding from the theme's root padding, which
	// these themes do not have, and leaves its links loose on the page.
	menuDialogCSS = menuDialog + ` { padding: 1rem 1.25rem 2rem; }
` + menuDialog + ` .wp-block-navigation__responsive-container-content { align-items: stretch; padding-block-start: 3.5rem; }
` + menuRows + ` { align-items: stretch; gap: 0; inline-size: 100%; }
` + menuRows + ` > .wp-block-navigation-item { align-items: stretch; border-block-end: 1px solid color-mix(in srgb, currentColor 18%, transparent); }
` + menuRows + ` > .wp-block-navigation-item > .wp-block-navigation-item__content { padding-block: .8rem; }
` + menuRows + `:not(.studiora-mega-menu) .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container { align-items: stretch; gap: .9rem; padding: .25rem 0 1rem 1rem; }
` + menuDialog + ` .wp-block-navigation__responsive-container-close { padding: .5rem; }
`
	// Core opens every submenu in the dialog and hides their buttons. The
	// theme's script folds them again; without it everything stays open.
	megaRows      = menuDialog + " .wp-block-navigation__container.studiora-mega-menu > .has-child"
	megaDialogCSS = megaRows + ` { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
` + megaRows + `:is(.studiora-folds *) > .wp-block-navigation__submenu-icon { display: grid; place-items: center; inline-size: 3rem; block-size: 3rem; margin: 0; }
` + megaRows + ` > .wp-block-navigation__submenu-icon > svg { inline-size: .8rem; block-size: .8rem; margin: 0; }
` + megaRows + ` > .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container { grid-column: 1 / -1; align-items: stretch; gap: 1.5rem; padding: .5rem 0 1.5rem; }
.is-menu-open .` + stylecss.MegaFeature + ` > .wp-block-navigation-item__content { inline-size: 100%; }
` + megaRows + `:is(.studiora-folds *):not(.is-unfolded) > .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container { display: none; }
`
	// A copy of a link to a page that counts as current in another section.
	menuElsewhereClass = "studiora-menu-elsewhere"
	menuTabletClass    = "studiora-menu-tablet"
	// Between core's 600px and a desktop, keep the button and hide the bar.
	menuTabletCSS = `@media (600px <= width < 1024px) {
  :root .studiora-menu-tablet .wp-block-navigation__responsive-container-open:not(.always-shown) { display: flex; }
  :root .studiora-menu-tablet .wp-block-navigation__responsive-container:not(.hidden-by-default):not(.is-menu-open) { display: none; }
}
`

	menuBar     = ":root .wp-block-navigation .wp-block-navigation__container:not(.is-menu-open *)"
	menuBarIcon = menuBar + " > .has-child > .wp-block-navigation__submenu-icon"
	// The arrow and the plain submenus of the canvas and the static site, in
	// place of core's. Core's own button is as small as its arrow, so the arrow
	// brings room to press.
	menuBarCSS = menuBarIcon + ` { position: relative; flex: none; inline-size: .36em; block-size: .36em; margin: 0; margin-inline-start: .42em; vertical-align: .15em; }
` + menuBarIcon + ` > svg { display: none; }
` + menuBarIcon + `::before { content: ""; position: absolute; inset: -12px -8px; }
` + menuBarIcon + `::after {
  content: ""; position: absolute; inset: 0; box-sizing: border-box; border: solid currentColor; border-width: 0 .085em .085em 0;
  transform: translateY(-25%) rotate(45deg); transition: transform .15s;
}
` + menuBar + ` > .has-child:is(:hover, :focus-within, :has(> [aria-expanded="true"])) > .wp-block-navigation__submenu-icon::after { transform: translateY(25%) rotate(225deg); }
` + menuBar + ` > .open-on-click > .wp-block-navigation-submenu__toggle { padding-inline-end: .78em; }
` + menuBar + ` > .open-on-click > .wp-block-navigation__submenu-icon { margin-inline-start: -.36em; }
@media (prefers-reduced-motion: reduce) { ` + menuBarIcon + `::after { transition: none; } }
` + menuBar + `:not(.studiora-mega-menu, .studiora-mega-menu *) .wp-block-navigation__submenu-container { gap: .25rem; inset-inline-start: 0; border: 0; box-shadow: 0 2px 8px rgba(0,0,0,.15); }
` + menuBar + `:not(.studiora-mega-menu, .studiora-mega-menu *) .has-child:is(:hover, :focus-within, :has(> [aria-expanded="true"])) > .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container { box-sizing: border-box; min-inline-size: 12rem; padding: .5rem; }
` + menuBar + `:not(.studiora-mega-menu, .studiora-mega-menu *) .wp-block-navigation__submenu-container.wp-block-navigation__submenu-container > .wp-block-navigation-item > .wp-block-navigation-item__content { padding: 0; }
`
)
