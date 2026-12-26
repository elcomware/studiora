package html

import (
	"strconv"
	"strings"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/domain/design"
)

// cardFilter asks for the script that draws a group's filter buttons. The
// canvas runs no scripts, so it shows them still.
func (r *renderer) cardFilter(np string, n design.Node) {
	labels := n.CardFilterLabels()
	buttons := r.filterButtonsNear(np)
	if len(labels) < 2 && !buttons {
		return
	}
	if !r.src.Preview {
		r.hasCardFilter = true
		return
	}
	if buttons {
		return
	}
	r.w(`<div class="studiora-filter-buttons" aria-hidden="true"><span aria-pressed="true">%s</span>`, esc(cardfilter.AllLabel(n, r.doc.PageLanguage(r.pageCur))))
	for _, label := range labels {
		r.w("<span>%s</span>", esc(label))
	}
	r.w("</div>")
}

// filterButtonsNear reports whether the author placed buttons for the group.
func (r *renderer) filterButtonsNear(np string) bool {
	owner, rest, _ := strings.Cut(np, "/")
	var indexes []int
	for _, part := range strings.Split(rest, "/") {
		i, err := strconv.Atoi(part)
		if err != nil {
			return false
		}
		indexes = append(indexes, i)
	}
	kind, id, _ := strings.Cut(owner, ":")
	switch kind {
	case "page":
		return design.FilteredByButtons(r.pageCur.Nodes, indexes)
	case "part":
		for _, part := range r.doc.Parts {
			if part.ID == id {
				return design.FilteredByButtons(part.Nodes, indexes)
			}
		}
	case "template":
		return design.FilteredByButtons(r.tplCur.Nodes, indexes)
	}
	return false
}
