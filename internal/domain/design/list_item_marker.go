package design

import "slices"

// ListItemMarker is the allowlisted per-item glyph preference. Rendering
// decides whether the containing list shows it or preserves it dormant.
func (n Node) ListItemMarker() string {
	value := n.Prop("itemMarker")
	if n.Type != NodeListItem || !slices.Contains(ListMarkers, value) {
		return ""
	}
	return value
}

func (d Document) usesItemMarkers(includePrivate bool) bool {
	return d.anyDesignNode(func(n Node) bool { return n.ListItemMarker() != "" }, includePrivate)
}

// ShowsItemMarkers leaves ordinary ordered numbering and inline separators
// unchanged, even while retaining an author's marker preference for later.
func (n Node) ShowsItemMarkers() bool {
	return n.Type == NodeList && n.Prop("ordered") != "true" && n.ListInlineSeparator() == "" && !n.FeatureListActive()
}

// UsesListItemMarkers avoids adding extra CSS to older or unchanged designs.
func (d Document) UsesListItemMarkers() bool {
	return d.Schema >= ListItemMarkerSchemaVersion && d.usesItemMarkers(false)
}
