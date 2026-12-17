package design

import (
	"strings"
	"testing"
)

func TestSingleListItemMarkerAcceptedAndProtected(t *testing.T) {
	d := load(t, "simple")
	list := Node{Type: NodeList, Props: map[string]string{"marker": "check"}, Children: []Node{
		{Type: NodeListItem, Props: map[string]string{"text": "Included"}},
		{Type: NodeListItem, Props: map[string]string{"text": "Not included", "itemMarker": "cross"}, Children: []Node{
			{Type: NodeList, Props: map[string]string{"marker": "disc"}, Children: []Node{{Type: NodeListItem, Props: map[string]string{"text": "Details"}}}},
		}},
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "requires schema") {
		t.Fatalf("unprotected item accepted or wrong check: %v", err)
	}
	d = d.ForWrite()
	if d.Schema != 5 || d.Validate() != nil || d.CheckReadableSchema() != nil {
		t.Fatalf("could not safely store a single marker: schema %d %v", d.Schema, d.Validate())
	}
	if got := list.Children[1].ListItemMarker(); got != "cross" {
		t.Fatalf("cross not recognized: %s", got)
	}
	list.Children[1].Props["itemMarker"] = "var(--not-a-marker)"
	if d.Validate() == nil || list.Children[1].ListItemMarker() != "" {
		t.Fatal("unknown glyph value was admitted")
	}
}

func TestItemMarkerIntentStaysDormantOnOrderedList(t *testing.T) {
	d := load(t, "simple")
	list := Node{Type: NodeList, Props: map[string]string{"ordered": "true", "reversed": "true", "start": "9"}, Children: []Node{
		{Type: NodeListItem, Props: map[string]string{"text": "Nine", "itemMarker": "cross"}},
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	d = d.ForWrite()
	if d.Validate() != nil || list.Children[0].ListItemMarker() != "cross" {
		t.Fatalf("ordered list lost saved marker: %v", d.Validate())
	}
}

func TestPrivateItemMarkerDoesNotChangePublicSchemaOfNestedGrid(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, requestedSubgrid())
	item := Node{Type: NodeListItem, Props: map[string]string{"text": "Private item text", "itemMarker": "cross"}}
	list := Node{Type: NodeList, Children: []Node{item}}
	body := Node{Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []Node{list}}
	d.EditorTray = []HeldSectionContent{{ID: "private-item", PageID: d.Pages[0].ID, Body: body}}
	d = d.ForWrite()
	p := d.PublishedDesign()
	if d.Schema != 5 || d.Validate() != nil || p.Schema != 4 || p.Validate() != nil || len(p.EditorTray) != 0 || len(d.EditorTray) != 1 {
		t.Fatalf("private marker and published nested grid were not separated: project %d %v, public %d %v", d.Schema, d.Validate(), p.Schema, p.Validate())
	}
}
