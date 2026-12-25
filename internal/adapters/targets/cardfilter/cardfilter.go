// Package cardfilter lets visitors filter a group's elements by label. The
// labels travel as class names, which every target and its editor keep, and
// the script draws the buttons, so without it every element stays visible.
package cardfilter

import (
	_ "embed"
	"encoding/hex"
	"strings"

	"studiora/internal/domain/design"
)

const Script = "studiora-card-filter.js"

//go:embed studiora-card-filter.js
var JS string

//go:embed studiora-card-filter.css
var CSS string

const (
	group = "studiora-filter"
	all   = "studiora-filter-all-"
	label = "studiora-filter-label-"
)

// Class marks a filtered group, and any element with labels, or is "".
func Class(n design.Node) string {
	var classes []string
	if n.FiltersCards() {
		classes = append(classes, group)
		if text := strings.TrimSpace(n.Prop("filterAll")); text != "" {
			classes = append(classes, all+hex.EncodeToString([]byte(text)))
		}
	}
	for _, text := range n.FilterLabels() {
		classes = append(classes, label+hex.EncodeToString([]byte(text)))
	}
	return strings.Join(classes, " ")
}

// AllLabel is the first button's text: the author's, or the page language's.
func AllLabel(n design.Node, language string) string {
	if text := strings.TrimSpace(n.Prop("filterAll")); text != "" {
		return text
	}
	language, _, _ = strings.Cut(strings.ToLower(language), "-")
	if text := map[string]string{"fr": "Tout", "pt": "Tudo", "es": "Todo", "ar": "الكل"}[language]; text != "" {
		return text
	}
	return "All"
}
