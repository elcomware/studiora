package design

// ListInlineSeparator applies only to a flat unordered list. A temporarily
// numbered, rich or nested list keeps the preference without losing its numbering,
// nesting, or previous marker and column choices.
func (n Node) ListInlineSeparator() string {
	if n.Type != NodeList || n.Prop("ordered") == "true" {
		return ""
	}
	value := n.Prop("listInlineSeparator")
	switch value {
	case "dot", "bar", "slash":
		for _, item := range n.Children {
			if _, rich := item.ListItemDetails(); rich || len(item.Children) > 0 {
				return ""
			}
		}
		return value
	default:
		return ""
	}
}
