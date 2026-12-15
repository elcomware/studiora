package ports

import "studiora/internal/domain/design"

// CapabilitySupport describes what reaches the destination. Editing a design
// in Studio does not depend on these export capabilities.
type CapabilitySupport string

const (
	CapabilityNative    CapabilitySupport = "native"
	CapabilityEmulated  CapabilitySupport = "emulated"
	CapabilityCompanion CapabilitySupport = "companion"
	CapabilityNone      CapabilitySupport = "none"
)

// Capability is an adapter-owned description for one addressable feature.
// Note describes what a visitor gets and, where needed, what the author can do.
type Capability struct {
	Feature   string            `json:"feature"`
	Support   CapabilitySupport `json:"support"`
	Note      string            `json:"note,omitempty"`
	Companion string            `json:"companion,omitempty"`
}

// UnsupportedSettings reports configured settings the destination cannot
// install, using the adapter list's exact notes. Dynamic issues (for example,
// missing asset files or optional companions) are checked by the adapter.
func (i TargetInfo) UnsupportedSettings(doc *design.Document) []design.Issue {
	if doc == nil {
		return nil
	}
	s := doc.Site
	active := map[string]bool{"tokens.scrollToTop": doc.Tokens.ScrollToTop}
	if s != nil {
		active["site.language"] = s.Language != ""
		active["site.locales"] = len(s.Locales) > 0
		active["site.direction"] = s.Direction != ""
		active["site.icon"] = s.Icon != ""
		active["site.thumbnail"] = s.Thumbnail != ""
		active["site.customCss"] = s.CustomCSS != ""
		active["site.customJs"] = s.CustomJS != ""
		active["site.seo"] = s.SEO != nil
		active["site.storefront"] = s.Storefront.HasAssignments()
	}
	var issues []design.Issue
	for _, cap := range i.Capabilities {
		if cap.Support == CapabilityNone && active[cap.Feature] {
			issues = append(issues, design.Issue{Path: cap.Feature, Message: cap.Note})
		}
	}
	return issues
}
