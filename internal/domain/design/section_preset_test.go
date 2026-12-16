package design

import (
	"strings"
	"testing"
)

func TestSectionPresetMetadataIsNeutralAndAdditive(t *testing.T) {
	for _, frame := range []string{"stack", "center", "left", "right", "panel", "band", "compact", "editorial"} {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: map[string]string{
			"tag": "section", "sectionCategory": "faq", "sectionFrame": frame,
		}, Children: []Node{
			{Type: NodeGroup, Props: map[string]string{"sectionSlot": "lead"}, Children: []Node{
				{Type: NodeHeading, Props: map[string]string{"text": "Editable heading"}},
			}},
			{Type: NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []Node{
				{Type: NodeParagraph, Props: map[string]string{"text": "Editable body"}},
			}},
			{Type: NodeGroup, Props: map[string]string{"sectionSlot": "action"}},
			{Type: NodeParagraph, Props: map[string]string{"text": "An extra block the author added"}},
		}})
		if got := issues(t, d); len(got) != 0 {
			t.Errorf("frame %s was not editable: %v", frame, got)
		}
	}
	for _, key := range []string{"sectionCategory", "sectionFrame", "sectionSlot"} {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: map[string]string{key: "nav>p"}})
		if got := strings.Join(issues(t, d), " "); !strings.Contains(got, "not a valid "+key) {
			t.Errorf("invalid %s was not identified: %s", key, got)
		}
	}
}

func TestFAQModeRequiresAnActualFAQSection(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: map[string]string{
		"tag": "section", "sectionCategory": "team", "sectionFrame": "stack", "faqMode": "single",
	}})
	if got := strings.Join(issues(t, d), " "); !strings.Contains(got, "faqMode requires an FAQ section") {
		t.Fatalf("unexpected validation: %s", got)
	}
}
