package design

import (
	"encoding/json"
	"strings"
	"testing"
)

const examplePricing = `{"caption":"Compare plans","featureLabel":"Feature","billingLabel":"Billing period","monthlyLabel":"Monthly","yearlyLabel":"Yearly","featuredLabel":"Recommended","yesLabel":"Included","noLabel":"Not included","unsetLabel":"Not specified","featuredPlan":"plus","plans":[{"id":"start","name":"Starter","monthly":"10 €","yearly":"100 €","includes":["storage"]},{"id":"plus","name":"Plus","monthly":"","yearly":"Prix sur demande","includes":["support"]}],"features":[{"id":"storage","name":"Storage"},{"id":"support","name":"Support"}]}`

func TestPricingProjectionKeepsStableIdentitiesAfterReorderAndReload(t *testing.T) {
	p, err := ParsePricingComparison(examplePricing)
	if err != nil {
		t.Fatal(err)
	}
	if p.Table().Prop("rowHeaders") != "true" || p.Table().Prop("caption") != "Compare plans" {
		t.Fatal("pricing must project a named comparison table with real row headers")
	}
	p.Plans[0], p.Plans[1] = p.Plans[1], p.Plans[0]
	p.Features[0], p.Features[1] = p.Features[1], p.Features[0]
	encoded, err := json.Marshal(p)
	if err != nil {
		t.Fatal(err)
	}
	p, err = ParsePricingComparison(string(encoded))
	if err != nil {
		t.Fatal(err)
	}
	got := p.Table().Children
	want := [][]string{
		{"Feature", "Plus (Recommended)", "Starter"},
		{"Monthly", "Not specified", "10 €"},
		{"Yearly", "Prix sur demande", "100 €"},
		{"Support", "Included", "Not included"},
		{"Storage", "Not included", "Included"},
	}
	if len(got) != len(want) {
		t.Fatalf("got %d rows, want %d", len(got), len(want))
	}
	for i, row := range want {
		if len(got[i].Children) != len(row) {
			t.Fatalf("row %d: got %d cells, want %d", i, len(got[i].Children), len(row))
		}
		for j, wantText := range row {
			if text := got[i].Children[j].Prop("text"); text != wantText {
				t.Errorf("cell %d/%d = %q, want %q", i, j, text, wantText)
			}
		}
	}
}

func TestPricingValidationRejectsInvalidAuthoringData(t *testing.T) {
	plus := `{"id":"plus","name":"Plus","monthly":"","yearly":"Prix sur demande","includes":["support"]}`
	for name, raw := range map[string]string{
		"one plan":           strings.Replace(examplePricing, ","+plus, "", 1),
		"six plans":          strings.Replace(examplePricing, plus, plus+`,{"id":"p3","name":"3"},{"id":"p4","name":"4"},{"id":"p5","name":"5"},{"id":"p6","name":"6"}`, 1),
		"duplicate plan":     strings.Replace(examplePricing, `"id":"plus"`, `"id":"start"`, 1),
		"duplicate feature":  strings.Replace(examplePricing, `"id":"support"`, `"id":"storage"`, 1),
		"unknown highlight":  strings.Replace(examplePricing, `"featuredPlan":"plus"`, `"featuredPlan":"missing"`, 1),
		"unknown check":      strings.Replace(examplePricing, `"includes":["support"]`, `"includes":["missing"]`, 1),
		"duplicate check":    strings.Replace(examplePricing, `"includes":["support"]`, `"includes":["support","support"]`, 1),
		"unknown field":      strings.Replace(examplePricing, `"featuredPlan":"plus"`, `"featuredPlan":"plus","rawHTML":"<h2>Unsafe assumption</h2>"`, 1),
		"trailing JSON":      examplePricing + ` {}`,
		"undescribed switch": strings.Replace(examplePricing, `"monthlyLabel":"Monthly"`, `"monthlyLabel":""`, 1),
	} {
		t.Run(name, func(t *testing.T) {
			if _, err := ParsePricingComparison(raw); err == nil {
				t.Fatalf("accepted invalid %s", name)
			}
		})
	}
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeGroup, Props: map[string]string{"tag": "section", "sectionCategory": "faq", "sectionFrame": "stack"}})
	group := &d.Pages[0].Nodes[len(d.Pages[0].Nodes)-1]
	group.Props["pricingData"] = examplePricing
	if err := d.Validate(); err == nil {
		t.Fatal("pricing payload accepted on unrelated FAQ section")
	}
	group.Props["sectionCategory"] = "pricing"
	delete(group.Props, "faqMode")
	if err := d.Validate(); err != nil {
		t.Fatalf("valid pricing payload refused: %v", err)
	}
	delete(group.Props, "pricingData")
	if err := d.Validate(); err != nil {
		t.Fatalf("old pricing group must remain valid: %v", err)
	}
}
