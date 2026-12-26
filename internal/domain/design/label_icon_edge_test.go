package design

import "testing"

// An icon at the far edge is a schema 28 setting on words as it is on buttons.
func TestLabelIconAtTheEdgeOfWords(t *testing.T) {
	for _, kind := range []NodeType{NodeHeading, NodeParagraph} {
		n := Node{Type: kind, Props: map[string]string{"text": "Hall", "labelIcon": "mail", "labelIconPosition": "edge"}}
		if !n.usesAuthoringControls() {
			t.Errorf("%s does not ask for schema 28", kind)
		}
		n.Props["labelIconPosition"] = "end"
		if n.usesAuthoringControls() {
			t.Errorf("%s asks for schema 28 without need", kind)
		}
	}
}
