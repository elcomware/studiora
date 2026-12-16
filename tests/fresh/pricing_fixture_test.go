//go:build fresh

package fresh

import "studiora/internal/domain/design"

func pricingFixture() design.Node {
	const data = `{"caption":"Compare fixture plans","featureLabel":"Feature","billingLabel":"Billing period","monthlyLabel":"Monthly rates","yearlyLabel":"Yearly rates","featuredLabel":"Recommended","yesLabel":"Included","noLabel":"Not included","unsetLabel":"Not specified","featuredPlan":"fixture-plus","plans":[{"id":"fixture-start","name":"Fixture Starter","monthly":"10 €","yearly":"100 €","includes":[]},{"id":"fixture-plus","name":"Fixture Plus","monthly":"20 €","yearly":"200 €","includes":["fixture-storage"]}],"features":[{"id":"fixture-storage","name":"Shared fixture storage"}]}`
	return design.Node{Type: design.NodeGroup, Props: map[string]string{
		"tag": "section", "sectionCategory": "pricing", "sectionFrame": "stack",
		"anchor": "fresh-pricing-comparison", "pricingData": data,
	}}
}
