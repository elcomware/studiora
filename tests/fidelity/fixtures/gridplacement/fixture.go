package gridplacement

import "studiora/internal/domain/design"

// Magazine makes a real six-cell grid whose lead covers three blank slots.
func Magazine() design.Node {
	cells := make([]design.Node, 6)
	for i := range cells {
		cells[i] = design.Node{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"}}
	}
	cells[0].Props["gridColumnSpan"] = "2"
	cells[0].Props["gridRowSpan"] = "2"
	for _, item := range []struct {
		index     int
		id, label string
	}{{0, "span-lead", "Leading spanned story"}, {2, "span-aside", "Aside spanned story"}, {5, "span-end", "Closing spanned story"}} {
		cells[item.index].Props["anchor"] = item.id
		cells[item.index].Children = []design.Node{
			{Type: design.NodeParagraph, Props: map[string]string{"text": item.label, "rich": "<a href=\"#" + item.id + "\">" + item.label + "</a>"}},
		}
	}
	return design.Node{Type: design.NodeGroup, Props: map[string]string{
		"anchor": "span-grid", "layout": "grid", "gridColumns": "3", "gridRows": "2", "gap": "12px",
	}, Children: cells}
}
