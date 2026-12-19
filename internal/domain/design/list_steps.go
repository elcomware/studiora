package design

// WantsHorizontalSteps includes a saved preference dormant in a different list mode.
func (n Node) WantsHorizontalSteps() bool {
	return n.Type == NodeList && n.Prop("stepLayout") == "horizontal"
}

func (n Node) StepListPreference() string {
	if n.Type != NodeList {
		return ""
	}
	switch value := n.Prop("listSteps"); value {
	case "circle", "square", "large":
		return value
	default:
		return ""
	}
}

func (n Node) StepListStyle() string {
	if n.Prop("ordered") == "true" {
		return n.StepListPreference()
	}
	return ""
}

// ActiveListColumns keeps a single reading sequence for step timelines, so
// the connector never crosses a column break. The original value remains saved.
func (n Node) ActiveListColumns() int {
	if n.Type != NodeList || n.ListInlineSeparator() != "" || n.StepListStyle() != "" {
		return 0
	}
	switch n.Prop("listColumns") {
	case "2":
		return 2
	case "3":
		return 3
	case "4":
		return 4
	default:
		return 0
	}
}

func (d Document) UsesStepLists() bool {
	return d.Schema >= StepListSchemaVersion &&
		d.anyDesignNode(func(n Node) bool { return n.StepListStyle() != "" }, false)
}

// UsesHorizontalSteps controls inclusion of the optional presentation rules;
// publishing a file never adds the preference to lists that do not opt in.
func (d Document) UsesHorizontalSteps() bool {
	return d.Schema >= HorizontalStepSchemaVersion &&
		d.anyDesignNode(func(n Node) bool { return n.WantsHorizontalSteps() && n.StepListStyle() != "" }, false)
}
