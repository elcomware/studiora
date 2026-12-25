package html

import (
	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/domain/design"
)

// cardFilter asks for the script that draws a group's filter buttons. The
// canvas runs no scripts, so it shows them still.
func (r *renderer) cardFilter(n design.Node) {
	labels := n.CardFilterLabels()
	if len(labels) < 2 {
		return
	}
	if !r.src.Preview {
		r.hasCardFilter = true
		return
	}
	r.w(`<div class="studiora-filter-buttons" aria-hidden="true"><span aria-pressed="true">%s</span>`, esc(cardfilter.AllLabel(n, r.doc.PageLanguage(r.pageCur))))
	for _, label := range labels {
		r.w("<span>%s</span>", esc(label))
	}
	r.w("</div>")
}
