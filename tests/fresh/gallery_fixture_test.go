//go:build fresh

package fresh

import "studiora/internal/domain/design"

func galleryFixture() design.Node {
	return design.Node{
		Type: design.NodeGroup, Props: map[string]string{
			"tag": "section", "sectionCategory": "gallery", "sectionFrame": "stack",
			"anchor": "fresh-gallery", "galleryLayout": "filmstrip",
		},
		Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
			{Type: design.NodeImage, Props: map[string]string{"src": "assets/studiora-fixture.png", "alt": "Gallery port", "caption": "Native gallery port caption", "galleryCrop": "square"}},
			{Type: design.NodeImage, Props: map[string]string{"src": "assets/studiora-gallery-second.png", "alt": "Gallery pier", "caption": "Native gallery pier caption", "galleryCrop": "landscape"}},
		}}},
	}
}
