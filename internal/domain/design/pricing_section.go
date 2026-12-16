package design

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

type PricingFeature struct {
	ID   string `json:"id"`
	Name string `json:"name"`
}

type PricingPlan struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Monthly  string   `json:"monthly"`
	Yearly   string   `json:"yearly"`
	Includes []string `json:"includes"`
}

// PricingComparison is the editable source, not the rendered grid. Inclusion
// belongs to a feature ID regardless of the display order of rows or plans.
type PricingComparison struct {
	Caption       string           `json:"caption"`
	FeatureLabel  string           `json:"featureLabel"`
	BillingLabel  string           `json:"billingLabel"`
	MonthlyLabel  string           `json:"monthlyLabel"`
	YearlyLabel   string           `json:"yearlyLabel"`
	FeaturedLabel string           `json:"featuredLabel"`
	YesLabel      string           `json:"yesLabel"`
	NoLabel       string           `json:"noLabel"`
	UnsetLabel    string           `json:"unsetLabel"`
	Sample        bool             `json:"sample,omitempty"`
	FeaturedPlan  string           `json:"featuredPlan,omitempty"`
	Plans         []PricingPlan    `json:"plans"`
	Features      []PricingFeature `json:"features"`
}

const (
	PricingMinPlans    = 2
	PricingMaxPlans    = 5
	PricingMaxFeatures = 24
	PricingMaxText     = 120
)

var pricingID = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,35}$`)

func ParsePricingComparison(raw string) (PricingComparison, error) {
	var p PricingComparison
	if len(raw) > 32<<10 || !utf8.ValidString(raw) {
		return p, errors.New("pricing comparison exceeds the supported size or encoding")
	}
	decoder := json.NewDecoder(strings.NewReader(raw))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&p); err != nil {
		return PricingComparison{}, fmt.Errorf("invalid pricing comparison: %w", err)
	}
	var extra any
	if decoder.Decode(&extra) != io.EOF {
		return PricingComparison{}, errors.New("pricing comparison must be one object")
	}
	if err := p.validate(); err != nil {
		return PricingComparison{}, err
	}
	return p, nil
}

func (p PricingComparison) validate() error {
	if len(p.Plans) < PricingMinPlans || len(p.Plans) > PricingMaxPlans {
		return errors.New("pricing comparison needs two to five plans")
	}
	if len(p.Features) < 1 || len(p.Features) > PricingMaxFeatures {
		return errors.New("pricing comparison needs one to 24 shared features")
	}
	for _, label := range []string{p.Caption, p.FeatureLabel, p.BillingLabel, p.MonthlyLabel, p.YearlyLabel, p.FeaturedLabel, p.YesLabel, p.NoLabel, p.UnsetLabel} {
		if !pricingText(label, true) {
			return errors.New("pricing labels must be nonempty plain text of at most 120 characters")
		}
	}
	if p.MonthlyLabel == p.YearlyLabel || p.YesLabel == p.NoLabel {
		return errors.New("pricing period and comparison state labels must be distinct")
	}
	features, plans := map[string]bool{}, map[string]bool{}
	for _, f := range p.Features {
		if !pricingID.MatchString(f.ID) || features[f.ID] || !pricingText(f.Name, true) {
			return errors.New("pricing features need unique IDs and a plain-text name")
		}
		features[f.ID] = true
	}
	for _, plan := range p.Plans {
		if !pricingID.MatchString(plan.ID) || plans[plan.ID] || !pricingText(plan.Name, true) {
			return errors.New("pricing plans need unique IDs and a plain-text name")
		}
		plans[plan.ID] = true
		if !pricingText(plan.Monthly, false) || !pricingText(plan.Yearly, false) {
			return errors.New("prices must be plain display text of at most 120 characters")
		}
		seen := map[string]bool{}
		for _, id := range plan.Includes {
			if !features[id] || seen[id] {
				return errors.New("pricing inclusion must reference a shared feature once")
			}
			seen[id] = true
		}
	}
	if p.FeaturedPlan != "" && !plans[p.FeaturedPlan] {
		return errors.New("pricing highlight must reference a plan in this comparison")
	}
	return nil
}

func pricingText(s string, required bool) bool {
	return (!required || strings.TrimSpace(s) != "") &&
		utf8.RuneCountInString(s) <= PricingMaxText &&
		!strings.ContainsFunc(s, unicode.IsControl)
}

// Pricing returns no comparison for legacy preset groups or invalid data.
func (n Node) Pricing() (PricingComparison, bool) {
	cat, _ := n.SectionLayout()
	if cat != "pricing" || n.Prop("pricingData") == "" {
		return PricingComparison{}, false
	}
	p, err := ParsePricingComparison(n.Prop("pricingData"))
	return p, err == nil
}

// Table derives one portable grid. It never mutates authoring state, computes
// money, or invents values when a period has not been supplied.
func (p PricingComparison) Table() Node {
	value := func(s string) string {
		if strings.TrimSpace(s) == "" {
			return p.UnsetLabel
		}
		return s
	}
	row := func(label string, planText func(PricingPlan) string) Node {
		cell := func(s string) Node {
			return Node{Type: NodeTableCell, Props: map[string]string{"text": s}}
		}
		r := Node{Type: NodeTableRow, Children: []Node{cell(label)}}
		for _, plan := range p.Plans {
			r.Children = append(r.Children, cell(planText(plan)))
		}
		return r
	}
	t := Node{Type: NodeTable, Props: map[string]string{"caption": p.Caption, "header": "true", "rowHeaders": "true"}, Children: []Node{
		row(p.FeatureLabel, func(plan PricingPlan) string {
			if plan.ID == p.FeaturedPlan {
				return plan.Name + " (" + p.FeaturedLabel + ")"
			}
			return plan.Name
		}),
		row(p.MonthlyLabel, func(plan PricingPlan) string { return value(plan.Monthly) }),
		row(p.YearlyLabel, func(plan PricingPlan) string { return value(plan.Yearly) }),
	}}
	for _, feature := range p.Features {
		t.Children = append(t.Children, row(feature.Name, func(plan PricingPlan) string {
			if slices.Contains(plan.Includes, feature.ID) {
				return p.YesLabel
			}
			return p.NoLabel
		}))
	}
	return t
}
