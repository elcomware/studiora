package design

import (
	"strings"
	"testing"
)

func TestImageTextGroupValidation(t *testing.T) {
	for _, layout := range []string{"left", "right", "top", "bottom", "behind", "overlap", "wrap"} {
		t.Run(layout, func(t *testing.T) {
			d := load(t, "simple")
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup,
				Props: map[string]string{"imageTextLayout": layout, "imageTextShare": "59"},
				Children: []Node{
					{Type: NodeGroup, Props: map[string]string{"imageTextRole": "media"}, Children: []Node{{Type: NodeImage}}},
					{Type: NodeGroup, Props: map[string]string{"imageTextRole": "copy"}, Children: []Node{
						{Type: NodeHeading, Props: map[string]string{"text": "A heading"}},
					}},
				},
			})
			if got := issues(t, d); len(got) != 0 {
				t.Fatalf("valid editable layout was refused: %v", got)
			}
			// Moving a child out may leave a draft layout incomplete. This
			// must not invalidate the document or delete the other subtree.
			d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Children =
				d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1].Children[1:]
			if got := issues(t, d); len(got) != 0 {
				t.Fatalf("incomplete layout prevented saving: %v", got)
			}
		})
	}
}

func TestImageTextGroupRejectsUnsupportedValues(t *testing.T) {
	for _, tc := range []struct{ prop, value, want string }{
		{"imageTextLayout", "skew", "not a valid imageTextLayout"},
		{"imageTextRole", "other", "not a valid imageTextRole"},
		{"imageTextShare", "29", "whole number from 30 to 70"},
		{"imageTextShare", "71", "whole number from 30 to 70"},
		{"imageTextShare", "35.8", "whole number from 30 to 70"},
		{"imageTextBleed", "unexpected", "not a valid imageTextBleed"},
	} {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup,
			Props: map[string]string{tc.prop: tc.value},
		})
		if got := strings.Join(issues(t, d), "\n"); !strings.Contains(got, tc.want) {
			t.Errorf("%s=%q: want issue containing %q, got %v", tc.prop, tc.value, tc.want, got)
		}
	}
}

func TestImageTextBehindOptionsAreBounded(t *testing.T) {
	d := load(t, "simple")
	n := Node{Type: NodeGroup, Props: map[string]string{
		"imageTextLayout": "behind", "imageTextOpacity": "85", "imageTextSide": "end", "imageTextFocal": "top-right", "imageTextTreatment": "frosted",
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
	if got := issues(t, d); len(got) != 0 {
		t.Fatalf("valid cover settings should allow an unfinished draft: %v", got)
	}
	for _, pair := range []struct{ key, bad string }{
		{"imageTextOpacity", "1"}, {"imageTextSide", "left;display:none"}, {"imageTextFocal", "10px 17px"}, {"imageTextTreatment", "paint()"},
	} {
		old := n.Props[pair.key]
		n.Props[pair.key] = pair.bad
		if got := strings.Join(issues(t, d), "\n"); !strings.Contains(got, "not a valid "+pair.key) {
			t.Errorf("%s did not reject %q: %s", pair.key, pair.bad, got)
		}
		n.Props[pair.key] = old
	}
	n.Props["imageTextLayout"] = "left"
	if got := issues(t, d); len(got) != 0 {
		t.Errorf("switching away from Behind must preserve inactive choices: %v", got)
	}
}

func TestImageTextSequenceValidatesSavedEditorMetadata(t *testing.T) {
	token := strings.Repeat("ab", 16)
	for _, tc := range []struct {
		value string
		valid bool
	}{
		{"", true}, {token, true},
		{strings.ToUpper(token), false}, {token[:31], false}, {token + "a", false}, {token[:31] + "g", false},
	} {
		d := load(t, "simple")
		// An orphaned token on an unfinished layout must not prevent saving.
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup,
			Props: map[string]string{"imageTextLayout": "left", "imageTextSequence": tc.value},
		})
		got := issues(t, d)
		if tc.valid && len(got) != 0 {
			t.Errorf("token %q prevented saving an incomplete draft: %v", tc.value, got)
		}
		if !tc.valid && !strings.Contains(strings.Join(got, "\n"), "32 lowercase hex digits") {
			t.Errorf("malformed token %q was not rejected by the sequence validation: %v", tc.value, got)
		}
	}
}
