package design

import (
	"encoding/json"
	"testing"
)

func TestLibraryGapInsertsWithoutChangingThePriorSnapshot(t *testing.T) {
	section := func(anchor string) Node {
		return Node{Type: NodeGroup, Props: map[string]string{"tag": "section", "anchor": anchor}}
	}
	makePage := func(id string, nodes ...Node) Page {
		return Page{ID: id, Nodes: append(make([]Node, 0, len(nodes)+8), nodes...)}
	}
	before := Document{Revision: 8, Pages: []Page{
		makePage("home", section("before"), section("after")),
		makePage("other", section("unrelated")),
	}}
	original, _ := json.Marshal(before)
	next, ok := before.WithLibrarySectionAtGap("home", 1, section("inserted"))
	if !ok {
		t.Fatal("an ordinary saved section did not fit an ordinary gap")
	}
	nodes := next.Pages[0].Nodes
	if len(nodes) != 3 || nodes[0].Prop("anchor") != "before" || nodes[1].Prop("anchor") != "inserted" || nodes[2].Prop("anchor") != "after" {
		t.Fatalf("wrong position: %v", nodes)
	}
	if next.Revision != before.Revision || len(next.Pages[1].Nodes) != 1 || next.Pages[1].Nodes[0].Prop("anchor") != "unrelated" {
		t.Fatal("planner changed the revision or unrelated page")
	}
	after, _ := json.Marshal(before)
	if string(after) != string(original) {
		t.Fatalf("prior snapshot was mutated: %s", after)
	}
}

func TestLibraryGapRejectsIneligiblePlacementWithoutFallback(t *testing.T) {
	ordinary := Node{Type: NodeGroup, Props: map[string]string{"tag": "section"}}
	footer := Node{Type: NodeGroup, Props: map[string]string{"tag": "footer"}}
	slot := Node{Type: NodeGroup, Props: map[string]string{"tag": "section", "sectionSlot": "body"}}
	cell := Node{Type: NodeGroup, Props: map[string]string{"tag": "section", "gridCell": "true"}}
	doc := Document{Pages: []Page{{ID: "home", Nodes: []Node{ordinary, ordinary, slot, cell, footer}}, {ID: "single", Nodes: []Node{ordinary}}}}
	for _, tc := range []struct {
		name, page string
		index      int
		node       Node
	}{
		{"page absent", "missing", 1, ordinary},
		{"negative", "home", -1, ordinary},
		{"prepend", "home", 0, ordinary},
		{"append", "home", 5, ordinary},
		{"not adjacent", "single", 1, ordinary},
		{"slot neighbour", "home", 2, ordinary},
		{"cell neighbour", "home", 4, ordinary},
		{"footer node", "home", 1, footer},
		{"slot node", "home", 1, slot},
		{"grid cell node", "home", 1, cell},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got, ok := doc.WithLibrarySectionAtGap(tc.page, tc.index, tc.node); ok || len(got.Pages) != 0 {
				t.Fatalf("incorrectly accepted a placement: %#v", got)
			}
		})
	}
}

func TestLibraryGapDoesNotImportPageLocalAlternationRun(t *testing.T) {
	run := "0123456789abcdef0123456789abcdef"
	n := Node{Type: NodeGroup, Props: map[string]string{"tag": "section", "imageTextLayout": "left", "imageTextSequence": run},
		Children: []Node{{Type: NodeGroup, Props: map[string]string{"tag": "section", "imageTextLayout": "right", "imageTextSequence": run}}}}
	d := Document{Pages: []Page{{ID: "one", Nodes: []Node{n, n}}}}
	out, ok := d.WithLibrarySectionAtGap("one", 1, n)
	if !ok {
		t.Fatal("ordinary section was refused")
	}
	child := out.Pages[0].Nodes[1]
	if child.Prop("imageTextSequence") != "" || child.Children[0].Prop("imageTextSequence") != "" ||
		child.Prop("imageTextLayout") != "left" || child.Children[0].Prop("imageTextLayout") != "right" {
		t.Fatal("a copied section must keep its layout without joining the prior page's run")
	}
	if d.Pages[0].Nodes[0].Prop("imageTextSequence") != run || n.Children[0].Prop("imageTextSequence") != run {
		t.Fatal("the original node changed")
	}
}
