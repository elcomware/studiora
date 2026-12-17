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
