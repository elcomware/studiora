package design

import "strings"

// CanBridgeGridColumns reports whether a normal cell wrapper can forward a
// validated multi-column placement to one direct nested grid.
func (n Node) CanBridgeGridColumns(index int) bool {
	slots := n.SpannedGridPlacement()
	if index < 0 || index >= len(slots) {
		return false
	}
	return n.Children[index].CanFollowGridSlot(slots[index])
}

// CanFollowGridSlot accepts a slot already projected by SpannedGridPlacement,
// so renderers can reuse the validated placement for the entire parent grid.
func (n Node) CanFollowGridSlot(slot GridSlot) bool {
	if slot.Covered || slot.Columns < 2 || n.Type != NodeGroup || n.Prop("gridCell") != "true" || len(n.Children) != 1 {
		return false
	}
	for key := range n.Props {
		switch key {
		case "gridCell", "gridColumnSpan", "gridRowSpan":
		default:
			return false
		}
	}
	child := n.Children[0]
	columns, _, ok := child.GridSize()
	if !ok || columns != slot.Columns || child.Prop("imageTextLayout") != "" ||
		child.Prop("galleryLayout") != "" || child.Prop("pricingData") != "" || !child.allowsGridFollowBox() {
		return false
	}
	_, err := child.GridPlacement()
	return err == nil
}

// Inherited tracks need an intact desktop inline box. A styled nested
// grid stays independent rather than silently ignoring its authored geometry.
func (n Node) allowsGridFollowBox() bool {
	for key, value := range n.Props {
		base, device, _ := strings.Cut(key, "@")
		if value == "" || (device != "" && device != "desktop") {
			continue
		}
		switch base {
		case "containerWidth", "boxWidth", "minWidth", "maxWidth",
			"padding", "paddingLeft", "paddingRight", "paddingX",
			"margin", "marginLeft", "marginRight", "marginX",
			"borderWidth", "position", "offsetLeft", "offsetRight", "advancedCss":
			return false
		}
	}
	return true
}

// FollowsParentGridColumns reports saved intent, not current eligibility.
func (n Node) FollowsParentGridColumns() bool {
	return n.Prop("gridFollowParentColumns") == "true"
}

func (d Document) usesGridFollow(includePrivate bool) bool {
	return d.anyDesignNode(Node.FollowsParentGridColumns, includePrivate)
}

// UsesGridFollow checks for authored nested-grid follow intent in rendered scopes.
func (d Document) UsesGridFollow() bool {
	return d.Schema >= GridFollowSchemaVersion && d.usesGridFollow(false)
}
