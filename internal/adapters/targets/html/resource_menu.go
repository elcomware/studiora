package html

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
)

func (r *renderer) resourceMenu(node design.Node, attrs, sc string) {
	menu, err := design.ProjectResourceMenu(*r.doc, node.Prop("menu"))
	if err != nil {
		return
	}
	if len(menu.Entries) == 0 {
		if r.src.Preview {
			r.w("<p%s%s>No published links in this menu.</p>", classAttr("studiora-resource-list", sc), attrs)
		}
		return
	}
	r.resourceMenus++
	id := fmt.Sprintf("studiora:resource-outside:%d", r.resourceMenus)
	r.w(`<nav%s aria-label="%s"%s>`, classAttr("studiora-resource-list", sc), esc(menu.Name), attrs)
	if hasOutsideResource(menu.Entries) {
		label := resourceOutsideLabel(r.doc.PageLanguage(r.pageCur))
		r.w(`<span id="%s" class="screen-reader-text">%s</span>`, esc(id), esc(label))
	}
	r.resourceItems(menu.Entries, id)
	r.w("</nav>")
}

func hasOutsideResource(items []design.ResourceEntry) bool {
	for _, e := range items {
		if e.Relation == design.ResourceOutside || hasOutsideResource(e.Children) {
			return true
		}
	}
	return false
}

func resourceOutsideLabel(language string) string {
	language, _, _ = strings.Cut(strings.ToLower(language), "-")
	switch language {
	case "fr":
		return "Site externe"
	case "pt":
		return "Site externo"
	case "ar":
		return "موقع خارجي"
	case "es":
		return "Sitio externo"
	default:
		return "External site"
	}
}

func (r *renderer) resourceItems(items []design.ResourceEntry, id string) {
	if len(items) == 0 {
		return
	}
	r.w("<ul>")
	for _, e := range items {
		href := e.URL
		if e.PageID != "" {
			if p, ok := r.doc.Page(e.PageID); ok && r.included(p) {
				if e.Anchor != "" {
					href = r.exactPageHref(p) + "#" + e.Anchor
				} else {
					href = r.pageHref(e.PageID)
				}
			}
		}
		r.w("<li>")
		if href != "" {
			desc, mark := "", ""
			if e.Relation == design.ResourceOutside {
				desc = ` aria-describedby="` + esc(id) + `"`
				mark = `<span class="studiora-resource-mark" aria-hidden="true">↗</span>`
			}
			r.w(`<a href="%s"%s>%s%s</a>`, esc(href), desc, r.menuLinkLabel(e.Icon, esc(e.Label)), mark)
		} else {
			r.w("<span>%s</span>", esc(e.Label))
		}
		r.resourceItems(e.Children, id)
		r.w("</li>")
	}
	r.w("</ul>")
}

const resourceMenuCSS = `
.studiora-resource-list ul { padding-inline-start: 1.5em; }
.studiora-resource-list li + li { margin-block-start: .32em; }
.studiora-resource-list li > ul { margin-block-start: .28em; }
.studiora-resource-list a { text-decoration: underline; text-underline-offset: .18em; overflow-wrap: anywhere; }
.studiora-resource-list a:hover { text-decoration-thickness: .12em; }
.studiora-resource-list a:focus-visible { outline: 2px solid currentColor; outline-offset: .15em; }
.studiora-resource-list .menu-item-icon { display: inline-block; max-inline-size: 1em; margin-inline-end: .35em; vertical-align: -.1em; }
.studiora-resource-list .menu-item-icon img { inline-size: 1em; block-size: 1em; object-fit: contain; }
.studiora-resource-mark { margin-inline-start: .32em; font-size: .82em; }
`
