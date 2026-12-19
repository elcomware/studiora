package design

import (
	"maps"
	"slices"
)

// IsOrdinarySection reports whether a node is legal on either side of a
// top-level section gap, or as a saved item inserted at that gap.
func (n Node) IsOrdinarySection() bool {
	return n.Type == NodeGroup && n.Prop("tag") == "section" &&
		n.Prop("sectionSlot") == "" && n.Prop("gridCell") != "true"
}

// WithLibrarySectionAtGap returns a proposal on the same revision, or false
// when the gap/proposed section is not eligible. It does not rebase, validate
// other content, copy any media, or mutate the input snapshot. The caller
// must compare the base revision before accessing files or saving.
func (d Document) WithLibrarySectionAtGap(pageID string, index int, node Node) (Document, bool) {
	if index < 1 || !node.IsOrdinarySection() {
		return Document{}, false
	}
	for i, page := range d.Pages {
		if page.ID != pageID {
			continue
		}
		if index >= len(page.Nodes) || !page.Nodes[index-1].IsOrdinarySection() || !page.Nodes[index].IsOrdinarySection() {
			return Document{}, false
		}
		proposed := make([]Node, 0, len(page.Nodes)+1)
		proposed = append(proposed, page.Nodes[:index]...)
		proposed = append(proposed, detachLibrarySectionRun(node))
		proposed = append(proposed, page.Nodes[index:]...)
		d.Pages = slices.Clone(d.Pages)
		d.Pages[i].Nodes = proposed
		return d, true
	}
	return Document{}, false
}

// A portable insertion must not join the page-local alternation group the
// copied section was taken from. Keep every authored layout and media field.
func detachLibrarySectionRun(n Node) Node {
	if n.Prop("imageTextSequence") != "" {
		n.Props = maps.Clone(n.Props)
		delete(n.Props, "imageTextSequence")
	}
	if len(n.Children) != 0 {
		n.Children = slices.Clone(n.Children)
		for i, child := range n.Children {
			n.Children[i] = detachLibrarySectionRun(child)
		}
	}
	return n
}
