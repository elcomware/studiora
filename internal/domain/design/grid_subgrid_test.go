package design

import "testing"

func TestGridColumnBridgeEligibility(t *testing.T) {
	for _, tc := range []struct {
		name   string
		mutate func(*Node)
		ok     bool
	}{
		{"sole matching nested grid", func(*Node) {}, true},
		{"desktop sizing stays untouched", func(n *Node) { n.Children[0].Children[0].Props["boxWidth@desktop"] = "60%" }, false},
		{"phone-specific sizing stays compatible", func(n *Node) { n.Children[0].Children[0].Props["paddingX@mobile"] = "6px" }, true},
		{"mismatched columns", func(n *Node) { n.Children[0].Children[0].Props["gridColumns"] = "3" }, false},
		{"another child would change layout", func(n *Node) { n.Children[0].Children = append(n.Children[0].Children, Node{Type: NodeParagraph}) }, false},
		{"custom wrapper spacing", func(n *Node) { n.Children[0].Props["gap"] = "4rem" }, false},
		{"custom semantic bridge wrapper", func(n *Node) { n.Children[0].Props["tag"] = "aside" }, false},
		{"only one parent track", func(n *Node) { delete(n.Children[0].Props, "gridColumnSpan") }, false},
		{"invalid initial placement", func(n *Node) { n.Children[1].Props["ariaLabel"] = "Occupied" }, false},
		{"malformed nested slot", func(n *Node) { n.Children[0].Children[0].Children[1] = Node{Type: NodeParagraph} }, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			cell := func() Node { return Node{Type: NodeGroup, Props: map[string]string{"gridCell": "true"}} }
			grid := func(cols string, cells ...Node) Node {
				return Node{Type: NodeGroup, Props: map[string]string{"layout": "grid", "gridColumns": cols, "gridRows": "1"}, Children: cells}
			}
			parent := grid("3", cell(), cell(), cell())
			parent.Children[0].Props["gridColumnSpan"] = "2"
			parent.Children[0].Children = []Node{grid("2", cell(), cell())}
			tc.mutate(&parent)
			if got := parent.CanBridgeGridColumns(0); got != tc.ok {
				t.Fatalf("eligible = %v, expected %v", got, tc.ok)
			}
			for _, i := range []int{-1, 1, 2, 3} {
				if parent.CanBridgeGridColumns(i) {
					t.Fatalf("slot %d erroneously eligible", i)
				}
			}
		})
	}
}

func requestedSubgrid() Node {
	grid := fixtureGridSlots("2", "1", blankGridSlot(), blankGridSlot())
	grid.Props["gridFollowParentColumns"] = "true"
	return grid
}

func TestGridFollowIntentIsProtectedEvenWhenDormant(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, requestedSubgrid())
	if d.Validate() == nil {
		t.Fatal("version one accepted newer grid intent")
	}
	d = d.ForWrite()
	if d.Schema != 4 || d.CheckReadableSchema() != nil || d.Validate() != nil {
		t.Fatalf("dormant intent should be recoverable in schema four: %d, %v", d.Schema, d.Validate())
	}
	if p := d.PublishedDesign(); p.Schema != 4 || p.Validate() != nil {
		t.Fatalf("public dormant intent changed version or is invalid: %d, %v", p.Schema, p.Validate())
	}
	grid := &d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1]
	grid.Props["gridFollowParentColumns"] = "on"
	if d.Validate() == nil {
		t.Fatal("accepted arbitrary opt-in value")
	}
	grid.Props["gridFollowParentColumns"] = "true"
	delete(grid.Props, "layout")
	delete(grid.Props, "gridColumns")
	delete(grid.Props, "gridRows")
	grid.Children = nil
	if d.Validate() == nil {
		t.Fatal("accepted grid intent on a non-grid group")
	}
	delete(grid.Props, "gridFollowParentColumns")
	if d.ForWrite().Schema != 4 {
		t.Fatal("removing the option lowered the protected project schema")
	}
}

func TestGridFollowIntentInTrayDoesNotChangePublicVersion(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, gridWithGeometryForSchemaTests())
	d.EditorTray = []HeldSectionContent{{ID: "subgrid-held", PageID: d.Pages[0].ID,
		Body: Node{Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []Node{requestedSubgrid()}}}}
	d = d.ForWrite()
	p := d.PublishedDesign()
	if d.Schema != 4 || d.Validate() != nil || p.Schema != 3 || p.Validate() != nil || len(p.EditorTray) != 0 || len(d.EditorTray) != 1 {
		t.Fatalf("private intent and public geometry not separated: private %d %v; public %d %v", d.Schema, d.Validate(), p.Schema, p.Validate())
	}
}
