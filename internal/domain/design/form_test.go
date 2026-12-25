package design

import (
	"slices"
	"testing"
)

func TestFormsHoldFieldsAndNoOtherForm(t *testing.T) {
	field := Node{Type: NodeFormField, Props: map[string]string{"text": "Email", "fieldType": FieldEmail, "fieldRequired": "true", "fieldHelp": "We only use it to reply."}}
	form := func(props map[string]string, children ...Node) Node {
		n := Node{Type: NodeForm, Props: map[string]string{"text": "Send"}, Children: children}
		for key, value := range props {
			n.Props[key] = value
		}
		return n
	}
	for _, c := range []struct {
		name  string
		node  Node
		valid bool
	}{
		{"fields in columns", form(nil, Node{Type: NodeColumns, Children: []Node{{Type: NodeColumn, Children: []Node{field}}}}), true},
		{"an address", form(map[string]string{"formEmail": "first.last+site@mail.example.org"}, field), true},
		{"an address with more in it", form(map[string]string{"formEmail": "a@example.org?cc=b@example.org"}, field), false},
		{"no word on the button", form(map[string]string{"text": ""}, field), false},
		{"a name over two lines", form(map[string]string{"formName": "One\nTwo"}, field), false},
		{"an unknown kind", form(nil, Node{Type: NodeFormField, Props: map[string]string{"text": "Photo", "fieldType": "file"}}), false},
		{"a field on its own", field, false},
		{"a form in a form", form(nil, Node{Type: NodeGroup, Children: []Node{form(nil, field)}}), false},
		{"a contact form in a form", form(nil, field, Node{Type: NodeContactForm}), false},
		{"many questions", form(nil, slices.Repeat([]Node{field}, maxFormAnswers)...), true},
		{"too many questions", form(nil, slices.Repeat([]Node{field}, maxFormAnswers+1)...), false},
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
