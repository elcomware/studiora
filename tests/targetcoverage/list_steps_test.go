package targetcoverage

import (
	"strings"
	"studiora/internal/domain/design"
	"testing"
)

func TestStepTimelineKeepsNativeNumberingAndKnownThemes(t *testing.T) {
	for _, target := range registeredTargets(t) {
		id := target.Info().ID
		t.Run(id, func(t *testing.T) {
			src := source(t)
			item := func(label string) design.Node {
				return design.Node{Type: design.NodeListItem, Props: map[string]string{"text": label}}
			}
			src.Design.Pages[0].Nodes = []design.Node{
				{Type: design.NodeList, Props: map[string]string{"anchor": "steps", "ordered": "true", "start": "9", "reversed": "true", "numberStyle": "upper-roman", "listSteps": "circle", "listColumns": "2"}, Children: []design.Node{item("Step nine"), item("Step eight")}},
				{Type: design.NodeList, Props: map[string]string{"anchor": "ordinary", "listSteps": "large", "listColumns": "3"}, Children: []design.Node{item("Ordinary list a"), item("Ordinary list b")}},
			}
			d := src.Design.ForWrite()
			src.Design = &d
			out := compile(t, target, src)
			if id == "drupal" {
				found := false
				for _, issue := range target.Compatibility(src) {
					found = found || issue.Code == "list-steps-theme-only"
				}
				if !found {
					t.Error("missing authored step list omission")
				}
				return
			}
			page := compiledPage(t, target, out, src.Slug)
			for _, want := range []string{"start=\"9\"", "reversed", "list-style-type:upper-roman", "studiora-steps-circle", "studiora-step-number-upper-roman", "Step nine", "Step eight", "studiora-list-columns-3"} {
				if !strings.Contains(page, want) {
					t.Errorf("missing %q", want)
				}
			}
			for _, avoid := range []string{"studiora-list-columns-2", "studiora-steps-large"} {
				if strings.Contains(page, avoid) {
					t.Errorf("dormant presentation leaked %q", avoid)
				}
			}
			if isWordPressGridTarget(id) && !strings.Contains(page, "\"className\":\"studiora-steps studiora-steps-circle studiora-step-number-upper-roman studiora-step-label-wide\"") {
				t.Error("marker pattern is not native editable markup")
			}
		})
	}
}
