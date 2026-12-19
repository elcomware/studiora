package design

import (
	"slices"
	"strings"
)

// The caption stays a native figcaption. Only its visual placement changes.
func (n Node) HasPhotoLabelPreference() bool {
	return n.Type == NodeImage && (n.Prop("captionPlacement") != "" || n.Prop("captionTone") != "")
}

func (n Node) PhotoLabel() bool {
	return n.Type == NodeImage && n.Prop("captionPlacement") == "overlay" &&
		strings.TrimSpace(n.Prop("caption")) != ""
}

func (d Document) UsesPhotoLabels() bool {
	return d.Schema >= PhotoLabelSchemaVersion && d.anyDesignNode(Node.PhotoLabel, false)
}

// PhotoLabelBackground never returns unchecked CSS or user-supplied identifiers.
func (n Node) PhotoLabelBackground() (string, bool) {
	colour := strings.ToLower(n.Prop("captionFixedBackground"))
	return colour, n.Type == NodeImage && hexRe.MatchString(colour)
}

// PhotoLabelBackgrounds lists the colours in active labels, not editor history.
func (d Document) PhotoLabelBackgrounds() []string {
	seen := map[string]bool{}
	var out []string
	d.anyDesignNode(func(n Node) bool {
		if colour, ok := n.PhotoLabelBackground(); ok && n.PhotoLabel() && !seen[colour] {
			seen[colour] = true
			out = append(out, colour)
		}
		return false
	}, false)
	slices.Sort(out)
	return out
}

// PhotoLabelForeground chooses the stronger contrast. At the crossover
// the white and black contrast ratios both exceed 4.5:1.
func PhotoLabelForeground(background string) string {
	if hexRe.MatchString(background) && scrollbarLuminance(background) < 0.1791287847478 {
		return "#fff"
	}
	return "#000"
}
