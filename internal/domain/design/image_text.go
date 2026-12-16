package design

import (
	"slices"
	"strconv"
)

var imageTextLayouts = []string{"", "left", "right", "top", "bottom", "behind", "overlap", "wrap"}

func ValidImageTextShare(raw string) bool {
	n, err := strconv.Atoi(raw)
	return err == nil && n >= 30 && n <= 70 && strconv.Itoa(n) == raw
}

// ImageTextLayout returns the layout of an intact image-and-copy group.
// Editing its structure remains valid: an incomplete or ambiguous group
// falls back to normal block layout and keeps every authored child.
func (n Node) ImageTextLayout() string {
	mode := n.Prop("imageTextLayout")
	if n.Type != NodeGroup || mode == "" || !slices.Contains(imageTextLayouts, mode) || len(n.Children) != 2 {
		return ""
	}
	if n.Children[0].Type != NodeGroup || n.Children[0].Prop("imageTextRole") != "media" ||
		n.Children[1].Type != NodeGroup || n.Children[1].Prop("imageTextRole") != "copy" {
		return ""
	}
	return mode
}
