package design

import "strings"

// HasLabelIcon is true when this text element requests a valid decorative icon.
// An absent or unshippable asset never replaces the element's written label.
func (n Node) HasLabelIcon() bool {
	switch n.Type {
	case NodeButton, NodeHeading, NodeParagraph, NodeDetails:
		return validLabelIcon(n.Prop("labelIcon"))
	}
	return false
}

func validLabelIcon(name string) bool {
	_, builtIn := Icons[name]
	return builtIn || (LocalIcon(name) && len(name) <= 96 && !strings.Contains(name, ".."))
}
