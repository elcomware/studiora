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
