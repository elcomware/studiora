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

func pastedNativeListFixture() design.Node {
	return design.Node{Type: design.NodeList,
		Props: map[string]string{"anchor": "fresh-native-pasted-list", "ordered": "true", "start": "12", "reversed": "true", "numberStyle": "upper-roman"},
		Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{
				"text": "Alpha About & more",
				"rich": `<strong>Alpha</strong> <a href="https://example.com/about#detail">About &amp; more</a>`,
			}, Children: []design.Node{{Type: design.NodeList, Children: []design.Node{
				{Type: design.NodeListItem, Props: map[string]string{"text": "Nested list entry"}},
			}}}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Beta native item"}},
		}}
}

func inlineListFixture() design.Node {
	return design.Node{Type: design.NodeList, Props: map[string]string{
		"anchor": "fresh-inline-list", "listInlineSeparator": "slash", "listColumns": "3", "marker": "chevron", "markerAlign": "optical",
	}, Children: []design.Node{
		{Type: design.NodeListItem, Props: map[string]string{
			"text": "First inline link", "rich": `<a href="#fresh-inline-list">First inline link</a>`,
		}},
		{Type: design.NodeListItem, Props: map[string]string{"text": "Second inline WordPress item"}},
		{Type: design.NodeListItem, Props: map[string]string{"text": "Third inline WordPress item"}},
	}}
}

// selectedListConversionFixture mirrors the saved native nodes emitted after
// selecting items 2–3 of a reversed list starting at 9 and changing to bullets.
func selectedListConversionFixture() []design.Node {
	item := func(text string) design.Node {
		return design.Node{Type: design.NodeListItem, Props: map[string]string{"text": text}}
	}
	second := item("Second entry")
	second.Props["rich"] = "<strong>Second</strong> entry"
	third := item("Third entry")
	nested := item("Nested link")
	nested.Props["rich"] = `<a href="#native-convert">Nested link</a>`
	third.Children = []design.Node{{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "5"}, Children: []design.Node{nested}}}
	return []design.Node{
		{Type: design.NodeList, Props: map[string]string{"ordered": "true", "reversed": "true", "start": "9", "anchor": "native-convert"}, Children: []design.Node{item("First entry")}},
		{Type: design.NodeList, Children: []design.Node{second, third}},
		{Type: design.NodeList, Props: map[string]string{"ordered": "true", "reversed": "true", "start": "6"}, Children: []design.Node{item("Fourth entry"), item("Fifth entry")}},
		{Type: design.NodeParagraph, Props: map[string]string{"text": "Neighbor stays in place"}},
	}
}

func itemMarkerFixture() design.Node {
	return design.Node{Type: design.NodeList, Props: map[string]string{"anchor": "fresh-per-item-markers", "marker": "chevron", "markerAlign": "optical"},
		Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "Native marked support"}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Native express not included details", "rich": `Native express not included <a href="#fresh-per-item-markers">details</a>`, "itemMarker": "cross"},
				Children: []design.Node{{Type: design.NodeList, Props: map[string]string{"marker": "disc"}, Children: []design.Node{
					{Type: design.NodeListItem, Props: map[string]string{"text": "Native marked nested detail"}},
				}}}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Native marked reporting"}},
		}}
}

func featureStateFixture() design.Node {
	return design.Node{Type: design.NodeList, Props: map[string]string{"anchor": "fresh-feature-availability", "featureList": "true"},
		Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "Priority support", "featureState": "included"}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Express delivery details", "rich": `Express delivery <a href="#fresh-feature-availability">details</a>`, "featureState": "excluded"},
				Children: []design.Node{{Type: design.NodeList, Children: []design.Node{
					{Type: design.NodeListItem, Props: map[string]string{"text": "Separate native detail"}},
				}}}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Historical backup", "featureState": "partial"}},
		}}
}

func descriptionListFixture() design.Node {
	pair := func(term, plain, rich string) design.Node {
		return design.Node{Type: design.NodeDescriptionItem, Props: map[string]string{"text": term}, Children: []design.Node{
			{Type: design.NodeParagraph, Props: map[string]string{"text": plain, "rich": rich}},
		}}
	}
	return design.Node{Type: design.NodeDescriptionList, Props: map[string]string{"anchor": "fresh-description-list", "descriptionLayout": "columns"},
		Children: []design.Node{pair("Service hours", "See the full hours", `See the <a href="#fresh-description-list">full hours</a>`), pair("Response time", "Two working days", "")}}
}

func stepTimelineFixture() design.Node {
	return design.Node{Type: design.NodeList, Props: map[string]string{"anchor": "fresh-steps-list", "ordered": "true", "reversed": "true", "start": "9", "listSteps": "circle", "stepLayout": "horizontal", "listColumns": "2"},
		Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "Native step nine"}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Read the native step eight", "rich": `Read the <a href="#fresh-steps-list">native step eight</a>`}},
			{Type: design.NodeListItem, Props: map[string]string{"text": "Native step seven"}},
		}}
}
