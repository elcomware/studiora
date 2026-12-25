package design

import "slices"

// directionalIcons point left or right. They mirror on right-to-left pages,
// so "next" keeps pointing the way the page reads.
var directionalIcons = []string{
	"arrow-down-left", "arrow-down-right", "arrow-left", "arrow-right",
	"arrow-up-left", "arrow-up-right", "chevron-left", "chevron-right",
}

// DirectionalIcon reports a built-in icon that mirrors on right-to-left pages.
func DirectionalIcon(name string) bool { return slices.Contains(directionalIcons, name) }

// UsesDirectionalIcon reports a node that draws one, as its own icon, beside
// its words, in a menu or in a divider.
func UsesDirectionalIcon(n Node) bool {
	for _, key := range []string{"name", "icon", "labelIcon", "dividerIcon"} {
		if DirectionalIcon(n.Prop(key)) {
			return true
		}
	}
	return false
}
