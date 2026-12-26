package html

import (
	"fmt"

	"studiora/internal/domain/design"
)

// The canvas marks where each authored text is drawn, so a click can edit
// the words in place. The value names what the words belong to:
//
//	text, cite, caption, summary, richItemSummary, …  a prop of the element
//	site:title, site:tagline, page:title              the site and the page
//	menu:<id>/<index>/<index>…:label                  a menu item's words
//
// Published output never carries these markers.
const writableAttr = "data-studiora-text"

func (r *renderer) writable(field string) string {
	if !r.src.Preview {
		return ""
	}
	return " " + writableAttr + `="` + esc(field) + `"`
}

// writableText wraps words that share their element with something else.
func (r *renderer) writableText(field, escaped string) string {
	if !r.src.Preview {
		return escaped
	}
	return "<span" + r.writable(field) + ">" + escaped + "</span>"
}

// menuText wraps one text of the menu item at a place such as main/0/1.
func (r *renderer) menuText(at, field, escaped string) string {
	return r.writableText(r.doc.OriginPath("menu:"+at)+":"+field, escaped)
}

func menuAt(parent string, index int) string { return fmt.Sprintf("%s/%d", parent, index) }

// labelMarker marks a button or an element whose label has no icon beside it.
func (r *renderer) labelMarker(n design.Node) string {
	if r.hasLabelArtwork(n) {
		return ""
	}
	return r.writable("text")
}
