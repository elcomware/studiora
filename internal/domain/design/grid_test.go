package design

import (
	"strings"
	"testing"
)

func TestPortableGridDimensionsAndStructure(t *testing.T) {
	d := load(t, "simple")
	i := len(d.Pages[0].Nodes)
	cells := make([]Node, 12)
	for i := range cells {
		cells[i] = Node{Type: NodeGroup, Props: map[string]string{"gridCell": "true"}}
	}
	cells[0].Children = []Node{{Type: NodeParagraph, Props: map[string]string{"text": "The first paragraph stays in the first cell."}}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: map[string]string{
		"layout": "grid", "gridColumns": "4", "gridRows": "3",
	}, Children: cells})
	g := &d.Pages[0].Nodes[i]
	if err := d.Validate(); err != nil {
		t.Fatalf("portable 4 × 3 grid with ordinary editable content: %v", err)
	}
	for _, size := range []string{"0", "13", "04", "2.0", "1;display:none", ""} {
		g.Props["gridColumns"] = size
		if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "gridColumns") {
			t.Errorf("invalid dimension %q: %v", size, err)
		}
	}
	g.Props["gridColumns"] = "4"
	g.Children = cells[:11]
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "grid") {
		t.Fatalf("grid accepted a missing cell: %v", err)
	}
	g.Children = cells
	g.Children[0].Props = nil
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "grid") {
		t.Fatalf("grid accepted an unmarked cell: %v", err)
	}
	g.Children[0].Props = map[string]string{"gridCell": "true"}
	g.Props["layout"] = "stack"
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "grid") {
		t.Fatalf("ordinary stack accepted grid-only properties: %v", err)
	}
}
