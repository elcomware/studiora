package wordpress

import (
	"strings"

	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/domain/design"
)

func (w *blockWriter) details(n design.Node, class, summary string, open bool) {
	attrs := map[string]any{}
	state := ""
	if open {
		attrs["showContent"], state = true, " open"
	}
	c := strings.TrimSpace(join(join(classed(n, attrs), class), labelIconClass(n)))
	if c != "" {
		attrs["className"] = c
	}
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("details", attrs)
	w.raw(`<details class="` + join("wp-block-details", c) + `"` + id + state + `><summary>` + esc(summary) + `</summary>`)
	w.nodes(n.Children)
	w.raw("</details>")
	w.close("details")
}

// tabs keeps each tab an editable core Details block in a Group; the theme's
// script turns them into tabs for visitors.
func (w *blockWriter) tabs(n design.Node) {
	first := tabs.First(n)
	w.plainGroup(join(tabs.Classes(n), classedName(n)), n.Prop("anchor"), func() {
		for i, tab := range n.Children {
			w.details(tab, tabs.Panel, tab.Prop("text"), i == first)
		}
	})
}
