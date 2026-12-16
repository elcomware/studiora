// Package imagetext supplies one native-block composition to both compilers.
package imagetext

import "studiora/internal/domain/design"

func Group(layout string) design.Node {
	return design.Node{Type: design.NodeGroup,
		Props: map[string]string{"tag": "section", "imageTextLayout": layout, "imageTextShare": "59"},
		Children: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"imageTextRole": "media"}, Children: []design.Node{
				{Type: design.NodeImage, Props: map[string]string{"src": "https://example.com/photo.png", "alt": "An existing image", "caption": "An existing caption"}},
			}},
			{Type: design.NodeGroup, Props: map[string]string{"imageTextRole": "copy"}, Children: []design.Node{
				{Type: design.NodeHeading, Props: map[string]string{"text": "An existing heading", "level": "2"}},
				{Type: design.NodeButton, Props: map[string]string{"text": "Existing link", "url": "https://example.com/about"}},
			}},
		},
	}
}

func Behind() design.Node {
	n := Group("behind")
	n.Props["imageTextOpacity"] = "85"
	n.Props["imageTextSide"] = "end"
	n.Props["imageTextFocal"] = "top-right"
	return n
}
