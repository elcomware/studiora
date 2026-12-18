package wordpress

import (
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"strings"

	"studiora/internal/domain/design"
)

const pricingBillingScript = "studiora-pricing-billing.js"
const pricingBillingStyle = "studiora-pricing-billing.css"

//go:embed studiora-pricing-billing.js
var pricingBillingJS []byte

//go:embed studiora-pricing-billing.css
var pricingBillingCSS []byte

func nativePricingBillingClass(p design.PricingComparison) string {
	if p.Sample {
		return ""
	}
	label := func(s string) string { return strings.Join(strings.Fields(s), " ") }
	m, y := label(p.MonthlyLabel), label(p.YearlyLabel)
	if m == "" || y == "" || m == y || label(p.BillingLabel) == "" {
		return ""
	}
	for _, feature := range p.Features {
		if f := label(feature.Name); f == m || f == y {
			return ""
		}
	}
	// Core Table preserves className on its figure in the native editor.
	// The visitor-only enhancement rechecks both editable row labels on load.
	body, err := json.Marshal([3]string{p.BillingLabel, m, y})
	if err != nil {
		return ""
	}
	return "studiora-billing-" + hex.EncodeToString(body)
}
