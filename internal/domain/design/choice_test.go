package design

import "testing"

func TestChoicesNeedOptionsAndWordsForLinks(t *testing.T) {
	ask := func(name, value string, options int) Node {
		n := Node{Type: NodeChoice, Props: map[string]string{"text": "How often?", "choiceName": name}}
		for range options {
			n.Children = append(n.Children, Node{Type: NodeChoiceOption, Props: map[string]string{"text": "One", "value": value}})
		}
		return n
	}
	for _, c := range []struct {
		name  string
		node  Node
		valid bool
	}{
		{"two options", ask("frequency", "", 2), true},
		{"a value", ask("Gift_1", "12.50", 2), true},
		{"one option", ask("frequency", "", 1), false},
		{"no name", ask("", "", 2), false},
		{"a name with a space", ask("how often", "", 2), false},
		{"a name sites use", ask("year", "", 2), false},
		{"a value with a sign", ask("amount", "£25", 2), false},
		{"an option on its own", ask("a", "", 2).Children[0], false},
		{"two picked", func() Node {
			n := ask("a", "", 2)
			n.Children[0].Props["chosen"], n.Children[1].Props["chosen"] = "true", "true"
			return n
		}(), false},
		{"a button that sends", Node{Type: NodeButton, Props: map[string]string{"text": "Give", "url": "/", "sendChoices": "true"}}, true},
	} {
		d := load(t, "simple")
		d.Schema = AuthoringControlsSchemaVersion
		d.Pages[0].Nodes = []Node{c.node}
		if err := d.Validate(); (err == nil) != c.valid {
			t.Errorf("%s: %v", c.name, err)
		}
		if !c.node.usesAuthoringControls() {
			t.Errorf("%s: older builds do not know this", c.name)
		}
	}
}
