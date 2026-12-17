package design

func (n Node) isDescriptionNode() bool {
	return n.Type == NodeDescriptionList || n.Type == NodeDescriptionItem
}

func (d Document) usesDescriptionLists(includePrivate bool) bool {
	return d.anyDesignNode(Node.isDescriptionNode, includePrivate)
}

func (d Document) UsesDescriptionLists() bool {
	return d.Schema >= DescriptionListSchemaVersion && d.usesDescriptionLists(false)
}

func (n Node) DescriptionLayout() string {
	if n.Type != NodeDescriptionList {
		return ""
	}
	switch kind := n.Prop("descriptionLayout"); kind {
	case "columns", "table":
		return kind
	default:
		return "stack"
	}
}
