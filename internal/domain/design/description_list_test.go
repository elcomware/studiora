package design

import (
	"strings"
	"testing"
)

func descriptorFixture() Node {
	return Node{Type: NodeDescriptionList, Props: map[string]string{"descriptionLayout": "columns"}, Children: []Node{
		{Type: NodeDescriptionItem, Props: map[string]string{"text": "Response time"}, Children: []Node{
			{Type: NodeParagraph, Props: map[string]string{"text": "Two working days", "rich": "Two <strong>working days</strong>"}},
		}},
	}}
}
func TestDescriptionPairStructuralSchemaAndLegacyProtection(t *testing.T) {
	d := load(t, "simple")
	item := descriptorFixture()
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, item)
	if e := d.Validate(); e == nil || !strings.Contains(e.Error(), "requires schema") {
		t.Fatalf("accepted description without protection: %v", e)
	}
	d = d.ForWrite()
	if d.Schema != 7 || d.Validate() != nil || d.CheckReadableSchema() != nil {
		t.Fatalf("protected descriptor invalid: %d, %v", d.Schema, d.Validate())
	}
	if got := item.DescriptionLayout(); got != "columns" {
		t.Fatalf("unknown layout %s", got)
	}
	item.Children[0].Children = append(item.Children[0].Children, Node{Type: NodeParagraph, Props: map[string]string{"text": "Extra paragraph"}})
	if d.Validate() == nil {
		t.Fatal("accepted a second unmanaged definition paragraph")
	}
}
func TestDescriptionListHasKnownChildrenAndARequiredDefinition(t *testing.T) {
	d := load(t, "simple")
	item := descriptorFixture()
	item.Children[0].Children = nil
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, item)
	d = d.ForWrite()
	if e := d.Validate(); e == nil || !strings.Contains(e.Error(), "one explanation paragraph") {
		t.Fatalf("missing definition accepted: %v", e)
	}
}
