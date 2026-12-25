package html

import (
	"fmt"

	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/domain/design"
)

// tabs writes native expandable sections, which the script turns into tabs.
// The canvas runs no scripts, so it gets the finished tabs: each label names
// the same element as its panel, and the list comes last so that looking an
// element up finds the panel.
func (r *renderer) tabs(np string, n design.Node, m, sc string) {
	first := tabs.First(n)
	r.hasTabs = r.hasTabs || !r.src.Preview
	r.w("<div%s%s>\n", classAttr(tabs.Classes(n), sc), m)
	for i, tab := range n.Children {
		at := fmt.Sprintf("%s/%d", np, i)
		class, attrs := classAttr(tabs.Panel, styleClass(tab)), r.nodeAttrs(at, tab)
		if r.src.Preview {
			r.w("<div%s%s%s>\n", class, attrs, flag("hidden", i != first))
			r.nodes(at, tab.Children)
			r.w("</div>\n")
			continue
		}
		r.w("<details%s%s%s><summary>%s</summary>\n", class, attrs, flag("open", i == first), esc(tab.Prop("text")))
		r.nodes(at, tab.Children)
		r.w("</details>\n")
	}
	if r.src.Preview {
		r.w(`<div class="studiora-tab-list">`)
		for i, tab := range n.Children {
			r.w(`<div class="studiora-tab-label" aria-selected="%t" data-studiora-tab%s><span%s>%s</span></div>`,
				i == first, r.mark(fmt.Sprintf("%s/%d", np, i)), r.writable("text"), esc(tab.Prop("text")))
		}
		r.w("</div>\n")
	}
	r.w("</div>")
}

func flag(name string, on bool) string {
	if on {
		return " " + name
	}
	return ""
}
