// Package choice holds what every target shares for the choice node, a
// question with a few answers to pick one from: the classes that carry its
// options, its CSS, and the script that adds the answers to the links that
// ask for them.
package choice

import (
	_ "embed"
	"strings"

	"studiora/internal/domain/design"
)

const Script = "studiora-choice.js"

//go:embed studiora-choice.js
var JS string

//go:embed studiora-choice.css
var css string

// The script and the CSS read only these classes, so every target's markup
// can carry them. The prefixes carry a name or a value where a target has no
// attribute for it.
const (
	groupClass  = "studiora-choice"
	Label       = "studiora-choice-label"
	Options     = "studiora-options"
	Option      = "studiora-option"
	Chosen      = "is-chosen"
	Sends       = "studiora-sends-choices"
	NamePrefix  = "studiora-name-"
	ValuePrefix = "studiora-value-"
)

// Classes are the option classes of a choice node.
func Classes(n design.Node) string {
	classes := []string{groupClass}
	if style := n.Prop("choiceStyle"); style != "" {
		classes = append(classes, "is-choice-"+style)
	}
	if n.Prop("choiceWidth") == "full" {
		classes = append(classes, "is-choice-full")
	}
	if n.Prop("choiceLabel") == "hidden" {
		classes = append(classes, "is-choice-unlabelled")
	}
	return strings.Join(classes, " ")
}

// Picked is the index of the option picked before a visitor does, or -1.
func Picked(n design.Node) int {
	for i, option := range n.Children {
		if option.Prop("chosen") == "true" {
			return i
		}
	}
	return -1
}

// Uses reports a choice node.
func Uses(n design.Node) bool { return n.Type == design.NodeChoice }

// CSS takes the target's names for the site's text and background colours.
func CSS(text, background string) string {
	return strings.NewReplacer("$text", text, "$background", background).Replace(css)
}
