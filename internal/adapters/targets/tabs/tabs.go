// Package tabs holds what every target shares for the tabs node: the classes
// that carry its options, its CSS, and the small script that turns a stack of
// native expandable sections into a tab list and its panels. Without the
// script the sections stay, so nothing is ever out of reach.
package tabs

import (
	_ "embed"
	"strings"

	"studiora/internal/domain/design"
)

const Script = "studiora-tabs.js"

//go:embed studiora-tabs.js
var JS string

//go:embed studiora-tabs.css
var css string

// Classes of the group and of each section or panel in it. The script and the
// CSS read only these, so every target's markup can carry them.
const (
	groupClass = "studiora-tabs"
	Panel      = "studiora-tab"
)

// Classes are the option classes of a tabs node.
func Classes(n design.Node) string {
	classes := []string{groupClass}
	if style := n.Prop("tabsStyle"); style != "" {
		classes = append(classes, "is-tabs-"+style)
	}
	if place := n.Prop("tabsPlacement"); place != "" {
		classes = append(classes, "is-tabs-"+place)
	}
	return strings.Join(classes, " ")
}

// First is the index of the tab visitors see first.
func First(n design.Node) int {
	for i, tab := range n.Children {
		if tab.Prop("open") == "true" {
			return i
		}
	}
	return 0
}

// Uses reports a tabs node.
func Uses(n design.Node) bool { return n.Type == design.NodeTabs }

// CSS takes the target's names for the space between blocks and for the site's
// text and background colours.
func CSS(gap, text, background string) string {
	return strings.NewReplacer("$gap", gap, "$text", text, "$background", background).Replace(css)
}
