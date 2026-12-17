//go:build fresh

package fresh

import "studiora/internal/domain/design"

func gridFixture() design.Node {
	cells := make([]design.Node, 0, 2)
	for _, value := range []string{"First native grid cell body", "Second native grid cell body"} {
		cells = append(cells, design.Node{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"},
			Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": value}}}})
	}
	return design.Node{Type: design.NodeGroup, Props: map[string]string{
		"anchor": "fresh-grid-layout", "layout": "grid", "gridColumns": "2", "gridRows": "1",
		"gap": "14px", "rowGap": "32px", "columnGap": "11px",
	}, Children: cells}
}

// This layout must explicitly become three editable groups on stock CMS
// targets rather than pretending the original two-track span is portable.
func spannedGridFixture() design.Node {
	cells := make([]design.Node, 6)
	for i := range cells {
		cells[i] = design.Node{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"}}
	}
	cells[0].Props["gridColumnSpan"], cells[0].Props["gridRowSpan"] = "2", "2"
	for i, value := range []string{"Spanned native lead", "Spanned native middle", "Spanned native tail"} {
		at := []int{0, 2, 5}[i]
		cells[at].Children = []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": value}}}
	}
	return design.Node{Type: design.NodeGroup, Props: map[string]string{
		"anchor": "fresh-spanned-grid", "layout": "grid", "gridColumns": "3", "gridRows": "2", "rowGap": "18px",
	}, Children: cells}
}

func followGridFixture() design.Node {
	group := func(props map[string]string, children ...design.Node) design.Node {
		return design.Node{Type: design.NodeGroup, Props: props, Children: children}
	}
	cell := func(text string) design.Node {
		return group(map[string]string{"gridCell": "true"}, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": text}})
	}
	nested := group(map[string]string{"anchor": "fresh-follow-grid", "layout": "grid", "gridColumns": "2", "gridRows": "1", "gridFollowParentColumns": "true", "rowGap": "24px"},
		cell("Nested native title"), cell("Nested native price"))
	return group(map[string]string{"layout": "grid", "gridColumns": "2", "gridRows": "1"},
		group(map[string]string{"gridCell": "true", "gridColumnSpan": "2"}, nested), group(map[string]string{"gridCell": "true"}))
}
