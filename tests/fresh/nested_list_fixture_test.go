//go:build fresh

package fresh

import "studiora/internal/domain/design"

func nestedListFixture() design.Node {
	return design.Node{Type: design.NodeList, Props: map[string]string{"anchor": "fresh-nested-list", "marker": "chevron", "markerColor": "accent", "markerScale": "large", "markerGap": "wide"}, Children: []design.Node{
		{Type: design.NodeListItem, Props: map[string]string{"text": "Parent native list item"}, Children: []design.Node{
			{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "4", "reversed": "true", "numberStyle": "upper-roman"}, Children: []design.Node{
				{Type: design.NodeListItem, Props: map[string]string{"text": "First nested native item"}},
				{Type: design.NodeListItem, Props: map[string]string{"text": "Second nested native item"}},
			}},
		}},
		{Type: design.NodeListItem, Props: map[string]string{"text": "Following native list item"}},
	}}
}

func opticalListFixture() design.Node {
	n := nestedListFixture()
	n.Props["anchor"] = "fresh-optical-list"
	n.Props["markerAlign"] = "optical"
	n.Children[0].Props["text"] = "Optical chevron with editable text"
	return n
}
