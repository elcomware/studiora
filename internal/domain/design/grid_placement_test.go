package design

import (
	"reflect"
	"strings"
	"testing"
)

func fixtureGridSlots(columns, rows string, slots ...Node) Node {
	return Node{Type: NodeGroup, Props: map[string]string{"layout": "grid", "gridColumns": columns, "gridRows": rows}, Children: slots}
}

func blankGridSlot() Node {
	return Node{Type: NodeGroup, Props: map[string]string{"gridCell": "true"}}
}

func TestGridPlacementPreservesMarkedSlotsAndLogicalReadingOrder(t *testing.T) {
	a, b, c, d, e, f := blankGridSlot(), blankGridSlot(), blankGridSlot(), blankGridSlot(), blankGridSlot(), blankGridSlot()
	a.Props["gridColumnSpan"] = "2"
	a.Props["gridRowSpan"] = "2"
	a.Children = []Node{{Type: NodeParagraph, Props: map[string]string{"text": "Lead article"}}}
	c.Children = []Node{{Type: NodeParagraph, Props: map[string]string{"text": "Aside"}}}
	f.Children = []Node{{Type: NodeParagraph, Props: map[string]string{"text": "Last story"}}}
	grid := fixtureGridSlots("3", "2", a, b, c, d, e, f)
	actual, err := grid.GridPlacement()
	if err != nil {
		t.Fatal(err)
	}
	want := []GridSlot{
		{Row: 1, Column: 1, Rows: 2, Columns: 2},
		{Row: 1, Column: 2, Rows: 1, Columns: 1, Covered: true},
		{Row: 1, Column: 3, Rows: 1, Columns: 1},
		{Row: 2, Column: 1, Rows: 1, Columns: 1, Covered: true},
		{Row: 2, Column: 2, Rows: 1, Columns: 1, Covered: true},
		{Row: 2, Column: 3, Rows: 1, Columns: 1},
	}
	if !reflect.DeepEqual(actual, want) {
		t.Fatalf("placement %#v, wanted %#v", actual, want)
	}
	if len(grid.Children) != 6 || grid.Children[0].Children[0].Prop("text") != "Lead article" ||
		grid.Children[2].Children[0].Prop("text") != "Aside" ||
		grid.Children[5].Children[0].Prop("text") != "Last story" {
		t.Fatal("authored model mutated in projection")
	}
}

func TestGridPlacementRefusesToHideAuthoredWork(t *testing.T) {
	for _, tc := range []struct {
		name string
		edit func(*Node)
		want string
	}{
		{"content", func(n *Node) {
			n.Children[1].Children = []Node{{Type: NodeParagraph, Props: map[string]string{"text": "Do not discard"}}}
		}, "covered"},
		{"anchor-only", func(n *Node) { n.Children[1].Props["anchor"] = "preserve-bookmark" }, "covered"},
		{"styles-only", func(n *Node) { n.Children[1].Props["background"] = "accent" }, "covered"},
		{"second-span", func(n *Node) { n.Children[1].Props["gridRowSpan"] = "2" }, "covered"},
		{"past right", func(n *Node) { n.Children[0].Props["gridColumnSpan"] = "3" }, "outside"},
		{"past bottom", func(n *Node) { n.Children[0].Props["gridRowSpan"] = "3" }, "outside"},
		{"noncanonical", func(n *Node) { n.Children[0].Props["gridColumnSpan"] = "03" }, "whole"},
		{"ordinary group child", func(n *Node) { delete(n.Children[1].Props, "gridCell") }, "marked"},
		{"missing slot", func(n *Node) { n.Children = n.Children[:3] }, "4 cells"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			grid := fixtureGridSlots("2", "2", blankGridSlot(), blankGridSlot(), blankGridSlot(), blankGridSlot())
			grid.Children[0].Props["gridColumnSpan"] = "2"
			tc.edit(&grid)
			p, err := grid.GridPlacement()
			if p != nil || err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("expected %q, got %#v/%v", tc.want, p, err)
			}
		})
	}
}

func TestGridPlacementKeepsLegacyGridColumnsAndRespectsLastRow(t *testing.T) {
	grid := fixtureGridSlots("2", "2", blankGridSlot(), blankGridSlot(), blankGridSlot(), blankGridSlot())
	if p, err := grid.GridPlacement(); err != nil || !reflect.DeepEqual(p, []GridSlot{
		{Row: 1, Column: 1, Rows: 1, Columns: 1}, {Row: 1, Column: 2, Rows: 1, Columns: 1},
		{Row: 2, Column: 1, Rows: 1, Columns: 1}, {Row: 2, Column: 2, Rows: 1, Columns: 1},
	}) {
		t.Fatalf("legacy grid changed: %#v / %v", p, err)
	}
	grid.Children[2].Props["gridColumnSpan"] = "2"
	p, err := grid.GridPlacement()
	if err != nil || p[0].Covered || p[1].Covered || p[2].Covered || !p[3].Covered {
		t.Fatalf("final row placement: %#v / %v", p, err)
	}
}

func TestGridPlacementRejectsOverlapEvenWhenEachAnchorIsUncovered(t *testing.T) {
	cells := make([]Node, 9)
	for i := range cells {
		cells[i] = blankGridSlot()
	}
	cells[1].Props["gridRowSpan"] = "3"
	cells[3].Props["gridColumnSpan"] = "3"
	p, err := fixtureGridSlots("3", "3", cells...).GridPlacement()
	if p != nil || err == nil || !strings.Contains(err.Error(), "covered") {
		t.Fatalf("crossed spans must fail: %#v, %v", p, err)
	}
}
