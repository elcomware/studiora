package design

import (
	"strings"
	"testing"
)

func TestStepTimelineUsesNativeNumberingAndPausesColumns(t *testing.T) {
	d := load(t, "simple")
	ordered := Node{Type: NodeList, Props: map[string]string{"ordered": "true", "reversed": "true", "start": "9", "listSteps": "circle", "listColumns": "2"},
		Children: []Node{{Type: NodeListItem, Props: map[string]string{"text": "Confirm"}}}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, ordered)
	if e := d.Validate(); e == nil || !strings.Contains(e.Error(), "requires schema") {
		t.Fatalf("unprotected step state: %v", e)
	}
	d = d.ForWrite()
	if d.Schema != 8 || d.Validate() != nil || d.CheckReadableSchema() != nil {
		t.Fatalf("cannot save step style: %d %v", d.Schema, d.Validate())
	}
	if ordered.StepListStyle() != "circle" || ordered.ActiveListColumns() != 0 || ordered.Prop("start") != "9" || ordered.Prop("reversed") != "true" {
		t.Fatalf("step decorators changed native numbering or left balanced columns active")
	}
	delete(ordered.Props, "ordered")
	if ordered.StepListStyle() != "" || ordered.Prop("listSteps") != "circle" || ordered.ActiveListColumns() != 2 {
		t.Fatal("unordered mode lost saved intent or ordinary columns")
	}
	ordered.Props["listSteps"] = "invalid"
	if d.Validate() == nil {
		t.Fatal("unknown step style was admitted")
	}
}
func TestPrivateStepListDoesNotChangePublicDescriptionSchema(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, descriptorFixture())
	item := Node{Type: NodeListItem, Props: map[string]string{"text": "Private step"}}
	list := Node{Type: NodeList, Props: map[string]string{"ordered": "true", "listSteps": "large"}, Children: []Node{item}}
	body := Node{Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []Node{list}}
	d.EditorTray = []HeldSectionContent{{ID: "private-step", PageID: d.Pages[0].ID, Body: body}}
	d = d.ForWrite()
	p := d.PublishedDesign()
	if d.Schema != 8 || d.Validate() != nil || p.Schema != 7 || p.Validate() != nil || len(p.EditorTray) != 0 || len(d.EditorTray) != 1 {
		t.Fatalf("private-only feature raised the public version: project %d %v; public %d %v", d.Schema, d.Validate(), p.Schema, p.Validate())
	}
}
