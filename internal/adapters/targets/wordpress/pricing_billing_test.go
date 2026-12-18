package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const pricingBillingFixture = `{"caption":"Compare plans","featureLabel":"Feature","billingLabel":"Période de facturation","monthlyLabel":"Mensuel","yearlyLabel":"Annuel","featuredLabel":"Recommended","yesLabel":"Included","noLabel":"Not included","unsetLabel":"Not specified","featuredPlan":"plus","plans":[{"id":"start","name":"Start","monthly":"10 €","yearly":"100 €"},{"id":"plus","name":"Plus","includes":["support"]}],"features":[{"id":"support","name":"Support & advice"}]}`

func TestNativePricingBillingOnlyDecoratesTheEditableComparison(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	compile := func(raw string) ([]byte, map[string][]byte) {
		t.Helper()
		src.Design.Pages[0].Nodes = append(src.Design.Pages[0].Nodes[:0],
			design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "sectionCategory": "pricing", "sectionFrame": "stack", "pricingData": raw}},
		)
		out, err := (Target{}).Compile(src)
		if err != nil {
			t.Fatal(err)
		}
		return out[1].Files[ContentRoot(src.Slug)+"/content.xml"], out[0].Files
	}
	x, f := compile(pricingBillingFixture)
	content := string(x)
	if !strings.Contains(content, `<figure class="wp-block-table studiora-billing-`) ||
		!strings.Contains(content, `<th scope="row">Mensuel</th><td>10 €</td>`) ||
		!strings.Contains(content, `<th scope="row">Annuel</th><td>100 €</td>`) ||
		strings.Contains(content, `type="radio"`) ||
		!strings.Contains(content, `Support &amp; advice`) {
		t.Fatalf("must retain editable markup with both prices and a private-to-the-theme marker, not hard-coded public radio HTML: %s", content)
	}
	if len(f[src.Slug+"/studiora-pricing-billing.js"]) == 0 || len(f[src.Slug+"/studiora-pricing-billing.css"]) == 0 ||
		!strings.Contains(string(f[src.Slug+"/functions.php"]), "studiora-pricing-billing.js") {
		t.Fatal("the generated theme missed its local conditional billing enhancement")
	}
	for _, raw := range []string{
		strings.Replace(pricingBillingFixture, `"yearlyLabel":"Annuel"`, `"yearlyLabel":" Mensuel "`, 1),
		strings.Replace(pricingBillingFixture, `"featuredPlan"`, `"sample":true,"featuredPlan"`, 1),
	} {
		x, f := compile(raw)
		if strings.Contains(string(x), "studiora-billing-") ||
			len(f[src.Slug+"/studiora-pricing-billing.js"]) != 0 ||
			len(f[src.Slug+"/studiora-pricing-billing.css"]) != 0 {
			t.Fatalf("ineligible comparison acquired a switch: %s", x)
		}
	}
	for _, issue := range (Target{}).Compatibility(ports.Source{Kind: project.KindSite, Design: src.Design}) {
		if strings.Contains(issue.Message, "collects payment") {
			t.Fatal("comparison is not a checkout")
		}
	}
}
