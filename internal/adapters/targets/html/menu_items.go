package html

import (
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// topMenu writes a menu's first level, which decides where a page is current.
func (r *renderer) topMenu(id string, items []design.MenuItem, gap string, click, mega bool) {
	if len(items) == 0 {
		return
	}
	attr := ""
	if gap != "" {
		attr = styleAttr([]string{"gap:" + gap})
	}
	r.w("<ul%s>", attr)
	for i, it := range items {
		r.menuSection = i
		r.menuItem(menuAt(id, i), it, click, mega)
	}
	r.w("</ul>")
}

// menuItems writes the items of the menu or item at a place; first is the
// index of the first one there, because a panel lists its items in groups.
func (r *renderer) menuItems(parent string, first int, items []design.MenuItem, click, mega bool) {
	if len(items) == 0 {
		return
	}
	r.w("<ul>")
	for i, it := range items {
		r.menuItem(menuAt(parent, first+i), it, click, mega)
	}
	r.w("</ul>")
}

// menuTarget is a menu link's address and its aria-current attribute.
func (r *renderer) menuTarget(it design.MenuItem) (href, current string) {
	if it.Page == "" {
		return it.URL, ""
	}
	if it.Anchor != "" {
		// Match the explicitly chosen page: translations can have different sections.
		if p, ok := r.doc.Page(it.Page); ok && r.included(p) {
			return r.exactPageHref(p) + "#" + it.Anchor, ""
		}
		return "#", ""
	}
	if section, listed := r.menuCurrent[it.Page]; listed && section != r.menuSection {
		return r.pageHref(it.Page), ""
	}
	if p, ok := r.linkedPage(it.Page); ok {
		if p.ID == r.pageCur.ID {
			current = ` aria-current="page"`
		} else if owner, ok := r.linkedPage(r.menuOwner()); ok && owner.ID == p.ID {
			// Another page stands for this one in menus.
			current = ` aria-current="true"`
		}
	}
	return r.pageHref(it.Page), current
}

// menuOwner is the page the current page belongs to; a translation follows
// its primary page unless it names its own.
func (r *renderer) menuOwner() string {
	if r.pageCur.BelongsTo != "" {
		return r.pageCur.BelongsTo
	}
	primary, _ := r.doc.Page(r.pageCur.TranslationOf)
	return primary.BelongsTo
}

func (r *renderer) menuItem(at string, it design.MenuItem, click, mega bool) {
	href, current := r.menuTarget(it)
	link := r.menuLinkLabel(it.Icon, r.menuText(at, "label", esc(it.Label))) + r.menuDescription(at, "description", it.Description)
	described := ""
	if it.Description != "" {
		described = stylecss.MenuDescribed
	}
	if click && len(it.Items) > 0 {
		// The label opens the submenu, so the item's own link moves inside it,
		// unless the submenu already leads to that page.
		own := func() {
			if !it.InSubmenu() {
				r.w("<li%s><a href=\"%s\"%s>%s</a></li>", classAttr(described), esc(href), current, link)
			}
		}
		if r.src.Preview {
			// A click selects on the canvas, so there the submenu opens on hover.
			r.w("<li><a href=\"%s\"%s>%s</a><ul>", esc(href), current, link)
			own()
			r.menuBranch(at, it.Items, click)
			r.w("</ul></li>")
			return
		}
		// A shared name leaves one top-level submenu open at a time. A nested
		// one goes without, or opening it would close its parent.
		group := r.menuGroup
		name := ""
		if group != "" {
			name = ` name="` + group + `"`
		}
		r.w("<li class=\"has-submenu\"><details%s><summary>%s</summary><ul>", name, r.menuText(at, "label", esc(it.Label)))
		r.menuGroup = ""
		own()
		r.menuBranch(at, it.Items, click)
		r.menuGroup = group
		r.w("</ul></details></li>")
		return
	}
	if !mega || len(it.Items) == 0 {
		r.w("<li%s><a href=\"%s\"%s>%s</a>", classAttr(described), esc(href), current, link)
		r.menuItems(at, 0, it.Items, click, false)
		r.w("</li>")
		return
	}
	sections := ""
	if it.PanelSections() {
		sections = stylecss.MegaSections
	}
	r.w("<li%s><a href=\"%s\"%s>%s</a>", classAttr("has-studiora-mega", sections, described), esc(href), current, link)
	if r.src.Preview {
		r.megaPanel(at, it, sections != "")
		r.w("</li>")
		return
	}
	// The parent link keeps its destination. An adjacent native disclosure
	// opens the panel without depending on hover or intercepting navigation.
	r.megaDisclosure = true
	name := it.Label + " submenu"
	if strings.HasPrefix(strings.ToLower(r.doc.PageLanguage(r.pageCur)), "fr") {
		name = "Sous-menu : " + it.Label
	}
	r.w(`<details class="studiora-mega-disclosure"><summary aria-label="%s"><span aria-hidden="true"></span></summary>`, esc(name))
	r.megaPanel(at, it, sections != "")
	r.w("</details></li>")
}

func (r *renderer) menuBranch(at string, items []design.MenuItem, click bool) {
	for i, sub := range items {
		r.menuItem(menuAt(at, i), sub, click, false)
	}
}

func (r *renderer) menuDescription(at, field, text string) string {
	if text == "" {
		return ""
	}
	return `<span class="menu-item-description">` + r.menuText(at, field, esc(text)) + `</span>`
}

func (r *renderer) megaPanel(at string, it design.MenuItem, sections bool) {
	r.w(`<ul class="studiora-mega-panel">`)
	if !sections {
		if art := r.megaArt(it.PanelImage); art != "" {
			r.w(`<li class="studiora-mega-art" aria-hidden="true">%s</li>`, art)
		}
		for i, sub := range it.Items {
			r.menuItem(menuAt(at, i), sub, false, false)
		}
		r.w("</ul>")
		return
	}
	panel := it.Panel
	if panel == nil {
		panel = &design.MenuPanel{}
	}
	if panel.HasIntro() {
		title, titleField := panel.Title, "panel.title"
		if title == "" {
			title, titleField = it.Label, "label"
		}
		href, _ := r.menuTarget(it)
		described := ""
		if panel.Intro != "" {
			described = stylecss.MenuDescribed
		}
		r.w(`<li%s><a href="%s"><span class="studiora-mega-title">%s</span>%s</a>`,
			classAttr(stylecss.MegaIntro, described), esc(href), r.menuText(at, titleField, esc(title)), r.menuDescription(at, "panel.intro", panel.Intro))
		if panel.Link != "" {
			r.w(`<ul><li><a href="%s">%s</a></li></ul>`, esc(href), r.menuText(at, "panel.link", esc(panel.Link)))
		}
		r.w("</li>")
	}
	first := 0
	for _, group := range it.PanelGroups() {
		title, untitled := group.Title, ""
		if title == "" {
			title, untitled = it.Label, stylecss.MegaUntitled
		}
		heading := esc(title)
		if group.Title != "" {
			heading = r.menuText(menuAt(at, first), "groupTitle", heading)
		}
		r.w(`<li%s><span class="studiora-mega-title">%s</span>`, classAttr(stylecss.MegaGroup, untitled), heading)
		r.menuItems(at, first, group.Items, false, false)
		first += len(group.Items)
		r.w("</li>")
	}
	if art := r.megaArt(it.PanelImage); art != "" {
		if panel.Caption == "" {
			r.w(`<li class="studiora-mega-art" aria-hidden="true">%s</li>`, art)
		} else {
			href, _ := r.menuTarget(it.CaptionTarget())
			r.w(`<li%s><a href="%s">%s<span class="studiora-mega-caption">%s</span></a></li>`,
				classAttr("studiora-mega-art", stylecss.MegaFeature), esc(href), art, r.menuText(at, "panel.caption", esc(panel.Caption)))
		}
	}
	r.w("</ul>")
}

func (r *renderer) megaArt(ref string) string {
	if !design.MenuPanelImage(ref) || !r.hasMenuAsset(ref) {
		return ""
	}
	attrs := r.imageAttrs(ref, true)
	if attrs == "" {
		attrs = ` decoding="async" loading="lazy"`
	}
	return `<img src="` + esc(r.assetSrc(ref)) + `" alt=""` + attrs + `>`
}

var megaSelectors = stylecss.MegaSelectors{
	Bar:         ".menu-bar .studiora-mega-panel",
	Panel:       ".menu.studiora-mega-menu .has-studiora-mega.studiora-mega-sections .studiora-mega-panel.studiora-mega-panel",
	List:        "ul",
	Content:     ":is(a, .studiora-mega-title)",
	Title:       ".studiora-mega-title",
	Description: ".menu-item-description",
	WithIcon:    " > a:has(> .menu-item-icon)",
	Icon:        " > .menu-item-icon",
}

// menuPanelCSS adds the rules for the menu content a design really uses.
func menuPanelCSS(d *design.Document) string {
	css := ""
	if d.UsesMenuRows() {
		css += stylecss.MenuRowsCSS(stylecss.MenuRowsSelectors{List: ".menu-bar > ul", Item: "li", Link: "a", Icon: " > .menu-item-icon"})
	}
	if d.UsesMenuDescriptions() {
		css += stylecss.MenuDescriptionCSS(megaSelectors)
	}
	if d.UsesMenuSections() {
		css += stylecss.MegaSectionsCSS(megaSelectors) +
			megaSelectors.Panel + " { padding: 1.5rem; }\n" +
			".menu .studiora-mega-caption { display: block; margin: .75rem .75rem 0; font-weight: 700; }\n"
	}
	if d.MarksActiveMenuItems() {
		// On the canvas a panel opens right under its item, so leave room for the
		// line; the padding keeps the pointer on the item across that gap.
		css += ".menu-active-line .menu-bar > ul > .has-studiora-mega:has(> .studiora-mega-panel) { padding-block-end: .4rem; }\n" +
			".menu.menu-active-line .menu-bar > ul > .has-studiora-mega > .studiora-mega-panel { margin-block-start: .4rem; }\n" +
			".menu-active-line:not(.is-vertical) .menu-bar > ul > li:not(.has-studiora-mega):has(> ul) { padding-block-end: .4rem; margin-block-end: -.4rem; }\n"
	}
	if d.PlacesPanelsUnderHeader() {
		css += styleOptions(false).MenuEdgeCSS(d) + stylecss.MegaPlaceCSS(".menu-bar > ul > .has-studiora-mega", " .studiora-mega-panel.studiora-mega-panel.studiora-mega-panel", "var(--wide-width)")
	}
	if d.DimsBehindPanels() {
		css += stylecss.MegaDimCSS(megaSelectors)
	}
	return css
}
