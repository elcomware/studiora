package stylecss

import (
	"strings"
	"studiora/internal/domain/design"
	"testing"
)

func TestStepBadgeWidthsKeepNativeNumberingWhenTooLong(t *testing.T) {
	cases := []struct {
		name, start, style, reversed, want string
		count                              int
	}{
		{"one digit", "9", "", "true", "", 3},
		{"decimal boundary", "99", "", "", "wide", 2},
		{"six digits", "999999", "", "true", "wide", 3},
		{"seven digits reached", "999999", "", "", "native", 2},
		{"includes negative", "1", "", "true", "", 3},
		{"zero padding", "3", "decimal-leading-zero", "true", "", 3},
		{"Roman short", "9", "upper-roman", "true", "", 1},
		{"Roman width across intermediate", "10", "upper-roman", "true", "wide", 4},
		{"Roman too wide", "3888", "upper-roman", "true", "native", 2},
		{"Roman fallback decimal", "999999", "upper-roman", "true", "wide", 2},
		{"alphabet crosses width", "702", "upper-alpha", "", "wide", 2},
		{"implicit reverse", "", "", "true", "wide", 105},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			n := design.Node{Type: design.NodeList, Props: map[string]string{"ordered": "true", "listSteps": "circle", "start": c.start, "reversed": c.reversed, "numberStyle": c.style}, Children: make([]design.Node, c.count)}
			class := StepListClass(n)
			got := ""
			for _, tier := range []string{"wide", "native"} {
				if strings.Contains(class, "studiora-step-label-"+tier) {
					got = tier
				}
			}
			if got != c.want {
				t.Errorf("badge tier %q; want %q (%s)", got, c.want, class)
			}
			if !strings.Contains(class, "studiora-steps-circle") {
				t.Fatalf("lost the author's step mode: %s", class)
			}
		})
	}
}
