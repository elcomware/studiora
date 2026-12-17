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

func balancedListFixture() design.Node {
	n := design.Node{Type: design.NodeList, Props: map[string]string{
		"anchor": "fresh-balanced-list", "listColumns": "2", "ordered": "true", "start": "24", "reversed": "true",
	}}
	for _, text := range []string{"First balanced native item", "Second balanced native item", "Third balanced native item", "Fourth balanced native item",
		"Fifth balanced native item with wrapped text and an editable nested entry", "Sixth balanced native item", "Seventh balanced native item", "Eighth balanced native item"} {
		n.Children = append(n.Children, design.Node{Type: design.NodeListItem, Props: map[string]string{"text": text}})
	}
	n.Children[4].Children = []design.Node{{Type: design.NodeList, Children: []design.Node{{
		Type: design.NodeListItem, Props: map[string]string{"text": "Nested fixture reference", "rich": `<a href="#fresh-balanced-list">Nested fixture reference</a>`},
	}}}}
	return n
}
