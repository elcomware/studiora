package design

import (
	"slices"
	"strings"
)

// A Group can let visitors filter its direct children by label. Each child
// carries its own labels; the buttons follow the order they first appear in.
// Buttons the author placed near the group can do it instead: filterShow names
// the label one shows, or everything.

// FilterEverything is the filterShow of a button that brings everything back.
const FilterEverything = "*"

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
	own := []string{strings.TrimSpace(n.Prop("filterAll"))}
	if show := n.Prop("filterShow"); n.Type == NodeButton && show != FilterEverything {
		own = append(own, show)
		if strings.Contains(show, ",") {
			v.add(path, "a button shows one filter label")
		}
	}
	for _, label := range append(labels, own...) {
		if label != "" && !validListDetailText(label, maxFilterLabel, false) {
			v.add(path, "a filter label must be plain text of at most %d characters", maxFilterLabel)
		}
	}
	if n.Prop("filterAll") != "" && !n.FiltersCards() {
		v.add(path, "filterAll belongs only to a group visitors can filter")
	}
}

// FilteredByButtons reports whether the Group at indexes has buttons of the
// author's own: the nearest ones around it, unless they lie past another
// filtered Group. The visitors' script looks for them the same way.
func FilteredByButtons(nodes []Node, indexes []int) bool {
	if len(indexes) == 0 || indexes[0] < 0 || indexes[0] >= len(nodes) {
		return false
	}
	if FilteredByButtons(nodes[indexes[0]].Children, indexes[1:]) {
		return true
	}
	groups, buttons := 0, false
	anyNode(nodes, func(n Node) bool {
		if n.FiltersCards() {
			groups++
		}
		buttons = buttons || n.Type == NodeButton && n.Prop("filterShow") != ""
		return false
	})
	return buttons && groups == 1
}
