package design

import (
	"strings"
	"testing"
)

func listDepthFixture(levels int) Node {
	list := Node{Type: NodeList, Props: map[string]string{"marker": "dash"},
		Children: []Node{{Type: NodeListItem, Props: map[string]string{"text": "Plain words"}}}}
	if levels > 1 {
		list.Children[0].Children = []Node{listDepthFixture(levels - 1)}
	}
	return list
}

func TestNativeListNestingAndIndicatorVocabulary(t *testing.T) {
	d := load(t, "simple")
	at := len(d.Pages[0].Nodes)
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, listDepthFixture(6))
	if err := d.Validate(); err != nil {
		t.Fatalf("six native levels, default text and dash indicators must work: %v", err)
	}
	d.Pages[0].Nodes[at] = listDepthFixture(7)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "six levels") {
		t.Fatalf("seventh level must be rejected: %v", err)
	}
	d.Pages[0].Nodes[at] = listDepthFixture(1)
	root := &d.Pages[0].Nodes[at]
	root.Children[0].Children = []Node{{Type: NodeParagraph, Props: map[string]string{"text": "Wrong child"}}}
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "only contain list nodes") {
		t.Fatalf("an item must not accept arbitrary rich block children: %v", err)
	}
	root.Children[0].Children = nil
	root.Props = map[string]string{"ordered": "true", "start": "4", "numberStyle": "upper-roman", "reversed": "true"}
	if err := d.Validate(); err != nil {
		t.Fatalf("valid native numbering was rejected: %v", err)
	}
	root.Props["numberStyle"] = "url(evil)"
	if err := d.Validate(); err == nil {
		t.Fatal("arbitrary style injection must be rejected")
	}
}

func TestListMarkerPaletteAndScaleAreIndependentValidatedSettings(t *testing.T) {
	d := load(t, "simple")
	list := listDepthFixture(2)
	list.Props["markerColor"] = "accent"
	list.Props["markerScale"] = "large"
	list.Props["markerGap"] = "wide"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	if err := d.Validate(); err != nil {
		t.Fatalf("valid independent marker appearance: %v", err)
	}
	list.Props["markerColor"] = "red"
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "markerColor") {
		t.Fatalf("raw colour cannot replace a site palette token: %v", err)
	}
	list.Props["markerColor"] = "accent"
	list.Props["markerScale"] = "100vh"
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "markerScale") {
		t.Fatalf("unbounded marker sizing must be rejected: %v", err)
	}
}

func TestMarkerGapRejectsUnboundedValues(t *testing.T) {
	d := load(t, "simple")
	list := listDepthFixture(2)
	list.Props["markerGap"] = "100vw"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "not a valid markerGap") {
		t.Fatalf("marker gap must validate a bounded preset: %v", err)
	}
}

func TestMarkerAlignmentIsAnEnumeratedPreference(t *testing.T) {
	d := load(t, "simple")
	list := listDepthFixture(2)
	list.Props["markerAlign"] = "optical"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	if err := d.Validate(); err != nil {
		t.Fatalf("bounded preference should survive changing list type: %v", err)
	}
	list.Props["markerAlign"] = "translateY(99px)"
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "not a valid markerAlign") {
		t.Fatalf("marker alignment must validate a bounded preset: %v", err)
	}
}

func TestListColumnsAreOptInAndBounded(t *testing.T) {
	for _, val := range []string{"", "2", "3", "4", "0", "1", "05", "5", "2; color:red"} {
		t.Run(val, func(t *testing.T) {
			d := load(t, "simple")
			list := listDepthFixture(2)
			list.Props["listColumns"] = val
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
			err := d.Validate()
			switch val {
			case "", "2", "3", "4":
				if err != nil {
					t.Fatalf("valid column choice %q: %v", val, err)
				}
			default:
				if err == nil || !strings.Contains(err.Error(), "listColumns") {
					t.Fatalf("invalid column choice %q not rejected: %v", val, err)
				}
			}
		})
	}
	d := load(t, "simple")
	list := listDepthFixture(1)
	list.Children[0].Props["listColumns"] = "2"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "listColumns") {
		t.Fatalf("listColumns not rejected on an item: %v", err)
	}
}

func TestInlineListSeparatorRejectsUnknownPresets(t *testing.T) {
	for _, choice := range []string{"", "dot", "bar", "slash", "outside", "var(--colour)"} {
		t.Run(choice, func(t *testing.T) {
			d := load(t, "simple")
			n := listDepthFixture(2)
			n.Props["listInlineSeparator"] = choice
			d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
			err := d.Validate()
			switch choice {
			case "", "dot", "bar", "slash":
				if err != nil {
					t.Fatalf("valid remembered preference %q refused: %v", choice, err)
				}
			default:
				if err == nil || !strings.Contains(err.Error(), "listInlineSeparator") {
					t.Fatalf("invalid preference %q accepted: %v", choice, err)
				}
			}
		})
	}
}
