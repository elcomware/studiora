//go:build fresh

package fresh

import "studiora/internal/domain/design"

func heroFixture(id, title string, body design.Node) design.Node {
	return design.Node{Type: design.NodeGroup,
		Props: map[string]string{"tag": "section", "sectionCategory": "hero", "sectionFrame": "left", "anchor": id},
		Children: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "lead"}, Children: []design.Node{
				{Type: design.NodeParagraph, Props: map[string]string{"text": "A synthetic badge"}},
				{Type: design.NodeHeading, Props: map[string]string{"text": title, "level": "2"}},
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Synthetic introductory copy."}},
			}},
			{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{body}},
		},
	}
}

func heroFormFixture(privacy string) design.Node {
	return heroFixture("fresh-hero-form", "Native hero with contact", design.Node{
		Type:  design.NodeContactForm,
		Props: map[string]string{"nameLabel": "Your full name", "submitLabel": "Send test enquiry", "privacyPage": privacy},
	})
}

// questionsFixture stands before the contact form, so contact.sh reads the
// contact form's own hidden fields last.
func questionsFixture() design.Node {
	return design.Node{Type: design.NodeForm, Props: map[string]string{"text": "Send answers", "formName": "Fresh questions"}, Children: []design.Node{
		{Type: design.NodeFormField, Props: map[string]string{"text": "Fresh question", "fieldRequired": "true"}},
	}}
}

func heroSliderFixture() design.Node {
	slide := func(title string) design.Node {
		return design.Node{Type: design.NodeSlide, Props: map[string]string{"minHeight": "14rem"},
			Children: []design.Node{{Type: design.NodeHeading, Props: map[string]string{"text": title, "level": "3"}}}}
	}
	return heroFixture("fresh-hero-slider", "Native hero with slides", design.Node{
		Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade"},
		Children: []design.Node{slide("Hero first feature"), slide("Hero second feature")},
	})
}
