package design

import "testing"

func TestTabsHoldOnlyNamedTabs(t *testing.T) {
	tab := Node{Type: NodeTab, Props: map[string]string{"text": "One"}}
	for _, c := range []struct {
		name  string
		node  Node
		valid bool
	}{
		{"one tab", Node{Type: NodeTabs, Children: []Node{tab}}, true},
		{"no tab", Node{Type: NodeTabs}, false},
		{"another element", Node{Type: NodeTabs, Children: []Node{{Type: NodeParagraph, Props: map[string]string{"text": "x"}}}}, false},
		{"a tab without a name", Node{Type: NodeTabs, Children: []Node{{Type: NodeTab}}}, false},
		{"a tab on its own", tab, false},
		{"an unknown colour", Node{Type: NodeTabs, Props: map[string]string{"tabsColor": "nope"}, Children: []Node{tab}}, false},
	} {
		d := load(t, "simple")
		d.Schema = AuthoringControlsSchemaVersion
		d.Pages[0].Nodes = []Node{c.node}
		if err := d.Validate(); (err == nil) != c.valid {
			t.Errorf("%s: %v", c.name, err)
		}
	}
	if !tab.usesAuthoringControls() {
		t.Error("older builds do not know tabs")
	}
}
