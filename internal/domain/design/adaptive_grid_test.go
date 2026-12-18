package design

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func adaptiveFixture(width string, nodes ...Node) Node {
	return Node{Type: NodeGroup, Props: map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": width}, Children: nodes}
}

func TestAdaptiveGridKeepsVariableAuthoredChildren(t *testing.T) {
	for _, nodes := range [][]Node{
		nil,
		{{Type: NodeParagraph, Props: map[string]string{"text": "First card"}}, {Type: NodeButton, Props: map[string]string{"text": "Second card", "url": "https://example.com/card"}}},
	} {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, adaptiveFixture("200", nodes...))
		if err := d.ForWrite().Validate(); err != nil {
			t.Fatalf("valid adaptive grid refused: %v", err)
		}
		raw, err := json.Marshal(d.ForWrite())
		if err != nil {
			t.Fatal(err)
		}
		var reopened Document
		if err := json.Unmarshal(raw, &reopened); err != nil {
			t.Fatal(err)
		}
		n := reopened.Pages[0].Nodes[len(reopened.Pages[0].Nodes)-1]
		if !reflect.DeepEqual(n.Children, nodes) || n.Prop("gridMinCardWidth") != "200" {
			t.Fatalf("reopen changed width or ordered children: %#v", n)
		}
	}
}

func TestAdaptiveGridRejectsInvalidWidthAndCompetingLayout(t *testing.T) {
	for _, tc := range []struct {
		props map[string]string
		cause string
	}{
		{map[string]string{"layout": "adaptive-grid"}, "whole number from 160 to 480"},
		{map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "159"}, "whole number from 160 to 480"},
		{map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "481"}, "whole number from 160 to 480"},
		{map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "0200"}, "whole number from 160 to 480"},
		{map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "200;display:none"}, "whole number from 160 to 480"},
		{map[string]string{"layout": "row", "gridMinCardWidth": "240"}, "belongs only to an adaptive grid"},
		{map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "200", "imageTextLayout": "behind"}, "cannot combine"},
		{map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "200", "gridFollowParentColumns": "true"}, "belongs only to a grid"},
		{map[string]string{"layout": "adaptive-grid", "gridMinCardWidth": "200", "gridColumns": "3", "gridRows": "2"}, "belong only to a grid"},
	} {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: tc.props})
		err := d.ForWrite().Validate()
		if err == nil || !strings.Contains(err.Error(), tc.cause) {
			t.Errorf("invalid adaptive grid %v: want %q, got %v", tc.props, tc.cause, err)
		}
	}
}

func TestAdaptiveGridProtectsMixedDocumentsAndPublishedProjection(t *testing.T) {
	for _, adaptiveFirst := range []bool{false, true} {
		d := load(t, "simple")
		unchanged := d.ForWrite().Schema
		fixed := Node{Type: NodeSeparator, Props: map[string]string{"dividerKind": "line", "dividerStyle": "dashed", "dividerFixedColor": "#2c3c76"}}
		a := adaptiveFixture("480")
		mixed := []Node{fixed, a}
		if adaptiveFirst {
			mixed[0], mixed[1] = mixed[1], mixed[0]
		}
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, mixed...)
		if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "adaptive grid requires schema 18") {
			t.Fatalf("old document did not reject adaptive grid clearly: %v", err)
		}
		d = d.ForWrite()
		if d.Schema != 18 || d.Validate() != nil || d.PublishedDesign().Schema != 18 {
			t.Fatalf("mixed document has the wrong saved or public schema: %d, %d, %v", d.Schema, d.PublishedDesign().Schema, d.Validate())
		}
		d.Pages[0].Nodes = d.Pages[0].Nodes[:len(d.Pages[0].Nodes)-2]
		if d.ForWrite().Schema != 18 || d.PublishedDesign().Schema != unchanged {
			t.Fatal("removing adaptive and fixed features changed a saved floor or did not refresh the public floor")
		}
		d.Schema = 99
		if d.ForWrite().Schema != 99 || d.PublishedDesign().Schema != 99 || d.CheckReadableSchema() == nil {
			t.Fatal("future schema was normalized or accepted")
		}
	}
}
