package design

import "testing"

func TestSchemaHorizonKeepsExistingVersionAcrossMixedNodes(t *testing.T) {
	download := Node{Type: NodeDownloadList, Props: map[string]string{"downloadSelection": `["site-plan.png"]`}}
	rich := Node{Type: NodeList, Children: []Node{someRichListItem()}}
	for _, tc := range []struct {
		name  string
		floor int
		nodes []Node
	}{
		{"upgrade rich before download", SchemaVersion, []Node{rich, download}},
		{"upgrade download before rich", SchemaVersion, []Node{download, rich}},
		{"retain old rich version after removal with download remaining", RichListItemSchemaVersion, []Node{download}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			d := load(t, "simple")
			d.Schema = tc.floor
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, tc.nodes...)
			next := d.ForWrite()
			if next.Schema != RichListItemSchemaVersion || next.Validate() != nil {
				t.Fatalf("write selected schema %d, expected %d; validation: %v", next.Schema, RichListItemSchemaVersion, next.Validate())
			}
		})
	}
}
