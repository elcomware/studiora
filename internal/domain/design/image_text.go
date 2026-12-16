package design

import (
	"slices"
	"strconv"
)

var imageTextLayouts = []string{"", "left", "right", "top", "bottom", "behind", "overlap", "wrap"}

var imageTextBehindOptions = map[string][]string{
	"imageTextTreatment": {"", "plain", "frosted"},
	"imageTextOpacity":   {"", "85", "90", "95", "100"},
	"imageTextSide":      {"", "start", "center", "end"},
	"imageTextFocal":     {"", "center", "top-left", "top", "top-right", "left", "right", "bottom-left", "bottom", "bottom-right"},
}

// ImageTextBehindOption returns a nonempty allowlisted value from the
// existing design. Renderers call it before forming a CSS class.
func (n Node) ImageTextBehindOption(key string) string {
	raw := n.Prop(key)
	if raw == "" || !slices.Contains(imageTextBehindOptions[key], raw) {
		return ""
	}
	return raw
}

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
