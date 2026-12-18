package design

import (
	"reflect"
	"testing"
)

func sharedDividerFixture(anchor, ref string) Node {
	return Node{Type: NodeSeparator, Props: map[string]string{
		"anchor": anchor, "dividerStyleRef": ref, "dividerKind": "line", "dividerStyle": "dashed", "dividerFixedColor": "#2c3c76",
		"borderWidth": "3px", "dividerTopic": "true", "dividerAlign": "start", "boxWidth": "43%", "marginTop": "27px",
	}}
}

func TestSharedLineProbeUpdatesOnlyLinkedPlacements(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = []Node{{Type: NodeGroup, Children: []Node{
		sharedDividerFixture("primary", "s"), sharedDividerFixture("untouched", "another"),
	}}}
	d.Parts[0].Nodes = []Node{sharedDividerFixture("part", "s")}
	d.Templates[0].Nodes = []Node{sharedDividerFixture("template", "s")}
	d.EditorTray = []HeldSectionContent{{ID: "held-probe", PageID: d.Pages[0].ID, Body: sharedDividerFixture("held", "s")}}
	before, after := sharedLineAppearance{"dashed", "3px", "", "#2c3c76"}, sharedLineAppearance{"fade", "11px", "accent", ""}
	plan, err := planSharedLineEdit(d, "s", before, after)
	if err != nil {
		t.Fatal(err)
	}
	if len(plan.uses) != 4 {
		t.Fatalf("want four physical stored references, got %v", plan.uses)
	}
	result, err := applySharedLineEdit(d, plan)
	if err != nil {
		t.Fatal(err)
	}
	for _, n := range []Node{result.Pages[0].Nodes[0].Children[0], result.Parts[0].Nodes[0], result.Templates[0].Nodes[0], result.EditorTray[0].Body} {
		if n.Prop("dividerStyleRef") != "s" || n.Prop("dividerStyle") != "fade" || n.Prop("borderWidth") != "11px" ||
			n.Prop("color") != "accent" || n.Prop("dividerFixedColor") != "" || n.Prop("dividerTopic") != "true" ||
			n.Prop("dividerAlign") != "start" || n.Prop("boxWidth") != "43%" || n.Prop("marginTop") != "27px" || n.Prop("anchor") == "" {
			t.Fatalf("incomplete appearance or altered placement: %+v", n.Props)
		}
	}
	if !reflect.DeepEqual(result.Pages[0].Nodes[0].Children[1], d.Pages[0].Nodes[0].Children[1]) || d.Parts[0].Nodes[0].Prop("dividerStyle") != "dashed" {
		t.Fatal("edited unrelated content or mutated original")
	}
}

func TestSharedLineProbeRefusesStaleEqualCountOrDangerousOverrides(t *testing.T) {
	before := sharedLineAppearance{"dashed", "3px", "", "#2c3c76"}
	after := sharedLineAppearance{"solid", "2px", "", "#223355"}
	for _, change := range []struct {
		name  string
		apply func(*Document)
	}{
		{"same count changed identity", func(d *Document) { d.Pages[0].Nodes[0].Props["anchor"] = "replacement" }},
		{"same count moved", func(d *Document) { d.Pages[0].Nodes[0], d.Pages[0].Nodes[1] = d.Pages[0].Nodes[1], d.Pages[0].Nodes[0] }},
		{"added reference", func(d *Document) { d.Pages[0].Nodes = append(d.Pages[0].Nodes, sharedDividerFixture("new", "s")) }},
		{"unsupported responsive override", func(d *Document) { d.Pages[0].Nodes[0].Props["borderWidth@mobile"] = "10px" }},
		{"non-line", func(d *Document) { d.Pages[0].Nodes[0].Props["dividerKind"] = "text" }},
	} {
		t.Run(change.name, func(t *testing.T) {
			d := load(t, "simple")
			d.Pages[0].Nodes = []Node{sharedDividerFixture("first", "s"), sharedDividerFixture("independent", "another")}
			plan, err := planSharedLineEdit(d, "s", before, after)
			if err != nil {
				t.Fatal(err)
			}
			change.apply(&d)
			got, err := applySharedLineEdit(d, plan)
			if err == nil || !reflect.DeepEqual(got, d) {
				t.Fatal("unsafe preview applied or left a partial edit")
			}
		})
	}
}

func TestSharedLineProbeRejectsInvalidPaintAndAllowsUnrelatedEdits(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = []Node{sharedDividerFixture("a", "s"), {Type: NodeParagraph, Props: map[string]string{"text": "old"}}}
	before := sharedLineAppearance{"dashed", "3px", "", "#2c3c76"}
	for _, a := range []sharedLineAppearance{
		{"dashed", "3px", "accent", "#2c3c76"}, {"wrong", "3px", "", "#2c3c76"}, {"solid", "calc(1px; nope)", "", "#2c3c76"}, {"solid", "3px", "missing-token", ""},
	} {
		if _, err := planSharedLineEdit(d, "s", before, a); err == nil {
			t.Fatalf("invalid appearance accepted: %+v", a)
		}
	}
	p, err := planSharedLineEdit(d, "s", before, sharedLineAppearance{"solid", "2px", "", ""})
	if err != nil {
		t.Fatal(err)
	}
	d.Pages[0].Nodes[1].Props["text"] = "editor kept me"
	result, err := applySharedLineEdit(d, p)
	if err != nil || result.Pages[0].Nodes[1].Prop("text") != "editor kept me" || result.Pages[0].Nodes[0].Prop("dividerFixedColor") != "" {
		t.Fatalf("stale guard changed unrelated content or retained an obsolete style value: %v", err)
	}
}

func TestSharedLineProbeDetachingProjectionKeepsOnlyResolvedValues(t *testing.T) {
	d := load(t, "simple")
	d.Pages[0].Nodes = []Node{sharedDividerFixture("editorial-rule", "shared-sensitive-name")}
	d.EditorTray = []HeldSectionContent{{ID: "private-held-fixture", PageID: d.Pages[0].ID, Body: sharedDividerFixture("do-not-export", "shared-sensitive-name")}}
	before := sharedLineAppearance{"dashed", "3px", "", "#2c3c76"}
	desired := sharedLineAppearance{"fade", "9px", "", "#253361"}
	plan, err := planSharedLineEdit(d, "shared-sensitive-name", before, desired)
	if err != nil {
		t.Fatal(err)
	}
	saved, err := applySharedLineEdit(d, plan)
	if err != nil {
		t.Fatal(err)
	}
	out := stripDividerStyleReferences(saved.PublishedDesign()).ForWrite()
	if err := out.Validate(); err != nil {
		t.Fatalf("resolved export is not an ordinary valid project: %v", err)
	}
	rule := out.Pages[0].Nodes[0]
	if len(out.EditorTray) != 0 || rule.Prop("dividerStyleRef") != "" || rule.Prop("anchor") != "editorial-rule" ||
		rule.Prop("dividerStyle") != "fade" || rule.Prop("dividerFixedColor") != "#253361" || rule.Prop("dividerTopic") != "true" || out.Schema != 17 {
		t.Fatalf("published value lost semantics or leaked editor metadata: %+v", rule.Props)
	}
	if saved.Pages[0].Nodes[0].Prop("dividerStyleRef") != "shared-sensitive-name" || len(saved.EditorTray) != 1 {
		t.Fatal("publishing changed stored author data")
	}
}
