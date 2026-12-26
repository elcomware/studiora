package html

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// Schema batch S2: site logo, tagline, social links, copyright, and the
// menu's orientation, overlay and submenu behaviour. Everything works
// without script: the canvas forbids it, and a static site should not need
// it for navigation.

func (r *renderer) home() string {
	for _, page := range r.doc.Pages {
		if page.Home && r.included(page) {
			return r.pageHref(page.ID)
		}
	}
	if h := r.rel(); h != "" {
		return h
	}
	return "./"
}

func (r *renderer) assetSrc(src string) string {
	if strings.HasPrefix(src, "assets/") {
		return r.rel() + src
	}
	return src
}

func (r *renderer) siteLogo(n design.Node, m, sc string) {
	alt := n.Prop("alt")
	if alt == "" {
		alt = r.siteName()
	}
	width := ""
	if w := n.Prop("width"); w != "" {
		width = styleAttr([]string{"width:" + w})
	}
	r.w("<a%s href=\"%s\"%s><img src=\"%s\" alt=\"%s\"%s></a>", classAttr("site-logo", sc), r.home(), m,
		esc(r.assetSrc(n.Prop("src"))), esc(alt), width+r.imageAttrs(n.Prop("src"), false))
}

func (r *renderer) siteTagline(n design.Node, m, sc string) {
	r.w("<p%s%s%s>%s</p>", classAttr("site-tagline", alignClass(n), sc), m, r.writable("site:tagline"), r.taglineText())
}

func (r *renderer) copyright(n design.Node, m, sc string) {
	r.w("<p%s%s>%s</p>", classAttr("copyright", sc), m, esc(design.CopyrightText(n, r.siteName(), r.src.Year)))
}

func (r *renderer) socialLinks(np string, n design.Node, m, sc string) {
	size := n.Prop("size")
	if size == "" {
		size = "normal"
	}
	classes := []string{"social-links", "is-size-" + size, sc}
	if j := n.Prop("justify"); j != "" {
		classes = append(classes, "justify-"+j)
	}
	r.w("<ul%s%s>", classAttr(classes...), m)
	for i, c := range n.Children {
		if code, message := design.MediaPlaceholder(c); code != "" {
			if r.src.Preview {
				r.w(`<li%s%s data-studiora-placeholder="%s"><span>%s</span></li>`,
					classAttr("studiora-media-placeholder", styleClass(c)), r.nodeAttrs(fmt.Sprintf("%s/%d", np, i), c), esc(code), esc(message))
			}
			continue
		}
		service := c.Prop("service")
		rel := ` rel="me noopener"`
		if service == "mail" {
			rel = ""
		}
		r.w("<li%s%s><a class=\"social-link is-%s\" href=\"%s\"%s>%s<span class=\"screen-reader-text\">%s</span></a></li>",
			classAttr(styleClass(c)), r.nodeAttrs(fmt.Sprintf("%s/%d", np, i), c), esc(service), esc(c.Prop("url")), rel,
			socialGlyph(service), esc(design.SocialLabel(c)))
	}
	r.w("</ul>")
}

// monograms are the letters on Studiora's own social glyphs. Brand logos
// are not copied: a service shows as a rounded badge with its initials.
var monograms = map[string]string{
	"bluesky": "Bs", "facebook": "f", "github": "GH", "instagram": "IG", "linkedin": "in",
	"mastodon": "M", "pinterest": "P", "threads": "Th", "tiktok": "TT", "whatsapp": "WA",
	"x": "X", "youtube": "YT",
}

func socialGlyph(service string) string {
	switch service {
	case "mail":
		return design.IconSVG("mail", "")
	case "link":
		return design.IconSVG("globe", "")
	}
	text := monograms[service]
	size := "10"
	if len(text) == 1 {
		size = "12"
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" focusable="false">` +
		`<rect x="1.5" y="1.5" width="21" height="21" rx="6" fill="none" stroke="currentColor" stroke-width="1.8"/>` +
		`<text x="12" y="16" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="` + size +
		`" fill="currentColor">` + esc(text) + `</text></svg>`
}

const menuGlyph = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`

// menu renders a navigation menu. overlay "mobile" (the default) shows the
// links in a row from 600px and behind a toggle button below; "tablet"
// does the same from 1024px; "always"
// always uses the toggle; "never" never does. A details element is the
// toggle, so it works without script.
func (r *renderer) menu(n design.Node, m, sc string) {
	if n.ResourceMenu() {
		r.resourceMenu(n, m, sc)
		return
	}
	menu, _ := r.doc.Menu(n.Prop("menu"))
	overlay := n.Prop("overlay")
	if overlay == "" {
		overlay = "mobile"
	}
	classes := []string{"menu", "overlay-" + overlay, stylecss.MenuActiveClass(n), stylecss.MenuRowsClass(n), sc}
	if n.Prop("orientation") == "vertical" {
		classes = append(classes, "is-vertical")
	}
	click := n.Prop("submenu") == "click"
	mega := n.Prop("submenu") == "mega"
	if click {
		classes = append(classes, "submenu-click")
	}
	if mega {
		classes = append(classes, "studiora-mega-menu", stylecss.MegaPlaceClass(n))
		if n.Prop("panelBackdrop") == "dim" {
			classes = append(classes, stylecss.MegaDim)
		}
	}
	r.menuCurrent = nil
	if n.MarksActiveItem() {
		r.menuCurrent = r.doc.MenuCurrentSections(menu.Items)
	}
	r.w("<nav%s aria-label=\"%s\"%s>", classAttr(classes...), esc(menu.Name), m)
	r.menuCount++
	if overlay != "never" {
		r.menuGroup = fmt.Sprintf("menu-%d-overlay", r.menuCount)
		r.w("<details class=\"menu-overlay\"><summary aria-label=\"Menu\">%s</summary>", menuGlyph)
		r.menuLinks(n, menu, "", click, mega)
		r.w("</details>")
	}
	if overlay != "always" {
		r.menuGroup = fmt.Sprintf("menu-%d", r.menuCount)
		r.w("<div class=\"menu-bar\">")
		r.menuLinks(n, menu, n.Prop("itemGap"), click, mega)
		r.w("</div>")
	}
	r.w("</nav>")
}
