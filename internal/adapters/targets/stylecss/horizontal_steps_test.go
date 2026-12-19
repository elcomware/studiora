package stylecss

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestHorizontalStepClassOnlyOnEligibleNativeSequences(t *testing.T) {
	for _, tc := range []struct {
		name, style, layout, ordered, start string
		count                               int
		nested                              bool
		want                                bool
	}{
		{"flat three", "circle", "horizontal", "true", "", 3, false, true},
		{"flat five", "circle", "horizontal", "true", "", 5, false, true},
		{"no opt-in", "circle", "", "true", "", 3, false, false},
		{"paused bullets", "circle", "horizontal", "", "", 3, false, false},
		{"native format", "", "horizontal", "true", "", 3, false, false},
		{"only one", "circle", "horizontal", "true", "", 1, false, false},
		{"too many", "circle", "horizontal", "true", "", 6, false, false},
		{"nested", "circle", "horizontal", "true", "", 3, true, false},
		{"long labels", "circle", "horizontal", "true", "3899", 3, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			n := design.Node{Type: design.NodeList, Props: map[string]string{"listSteps": tc.style, "stepLayout": tc.layout, "ordered": tc.ordered, "start": tc.start}}
			for i := 0; i < tc.count; i++ {
				n.Children = append(n.Children, design.Node{Type: design.NodeListItem, Props: map[string]string{"text": "A step"}})
			}
			if tc.nested {
				n.Children[0].Children = []design.Node{{Type: design.NodeList}}
			}
			if got := strings.Contains(StepListClass(n), "studiora-steps-horizontal"); got != tc.want {
				t.Fatalf("classes %q, horizontal=%t, want %t", StepListClass(n), got, tc.want)
			}
		})
	}
}
