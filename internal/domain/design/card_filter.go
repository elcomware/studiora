package design

import (
	"slices"
	"strings"
)

// A Group can let visitors filter its direct children by label. Each child
// carries its own labels; the buttons follow the order they first appear in.

const (
	maxFilterLabels = 8
	maxFilterLabel  = 40
)

// FiltersCards reports a Group whose visitors can filter its children.
func (n Node) FiltersCards() bool { return n.Type == NodeGroup && n.Prop("filterCards") == "true" }

// FilterLabels are the labels a visitor can find this element by.
func (n Node) FilterLabels() []string {
	var labels []string
	for _, label := range strings.Split(n.Prop("filterLabels"), ",") {
		if label = strings.TrimSpace(label); label != "" && !slices.Contains(labels, label) {
			labels = append(labels, label)
		}
	}
	return labels
}

// CardFilterLabels lists the labels of a Group's children, each once.
func (n Node) CardFilterLabels() []string {
	var labels []string
	for _, child := range n.Children {
		for _, label := range child.FilterLabels() {
			if !slices.Contains(labels, label) {
				labels = append(labels, label)
			}
		}
	}
	return labels
}

// FiltersCards reports whether any Group in the design does.
func (d Document) FiltersCards() bool { return d.anyDesignNode(Node.FiltersCards, false) }

func (v *validator) cardFilter(path string, n Node) {
	labels := n.FilterLabels()
	if len(labels) > maxFilterLabels {
		v.add(path, "use at most %d filter labels on one element", maxFilterLabels)
	}
	for _, label := range append(labels, strings.TrimSpace(n.Prop("filterAll"))) {
		if label != "" && !validListDetailText(label, maxFilterLabel, false) {
			v.add(path, "a filter label must be plain text of at most %d characters", maxFilterLabel)
		}
	}
	if n.Prop("filterAll") != "" && !n.FiltersCards() {
		v.add(path, "filterAll belongs only to a group visitors can filter")
	}
}
