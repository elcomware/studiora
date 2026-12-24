package ports

import (
	"fmt"
	"strconv"
	"strings"

	"studiora/internal/domain/design"
)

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
	Since     string            `json:"since,omitempty"`
	Before    string            `json:"before,omitempty"`
}

// UnsupportedSettings reports configured settings the destination cannot
// install, using the adapter list's exact notes. Dynamic issues (for example,
// missing asset files or optional companions) are checked by the adapter.
func (i TargetInfo) UnsupportedSettings(doc *design.Document) []design.Issue {
	if doc == nil {
		return nil
	}
	s := doc.Site
	active := map[string]bool{
		"tokens.scrollToTop":      doc.Tokens.ScrollToTop,
		"tokens.scrollToTopStyle": doc.Tokens.ScrollToTop && doc.Tokens.ScrollToTopStyle != "",
	}
	if s != nil {
		active["site.language"] = s.Language != ""
		active["site.locales"] = len(s.Locales) > 0
		active["site.direction"] = s.Direction != ""
		active["site.icon"] = s.Icon != ""
		active["site.thumbnail"] = s.Thumbnail != ""
		active["site.customCss"] = s.CustomCSS != ""
		active["site.customJs"] = s.CustomJS != ""
		active["site.seo"] = s.SEO != nil
		active["site.scrollbar"] = s.Scrollbar != nil && (s.Scrollbar.Thumb != "" || s.Scrollbar.Track != "")
		active["site.storefront"] = s.Storefront.HasAssignments()
	}
	var issues []design.Issue
	for _, cap := range i.Capabilities {
		if cap.Support == CapabilityNone && active[cap.Feature] {
			issues = append(issues, design.Issue{Path: cap.Feature, Message: cap.Note, Disposition: "omitted"})
		}
	}
	return issues
}

// EffectiveCapabilityVersion prefers a stored project pin only for its home
// adapter. A cross-target export uses the destination adapter's own baseline.
func (i TargetInfo) EffectiveCapabilityVersion(pins map[string]string, home bool) string {
	if i.CapabilityVersionPin == "" {
		return ""
	}
	if home {
		if pin := strings.TrimSpace(pins[i.CapabilityVersionPin]); pin != "" {
			return pin
		}
	}
	return strings.TrimSpace(i.Pins[i.CapabilityVersionPin])
}

// CapabilitiesAt resolves optional numeric version ranges. Unknown versions
// don't make a bounded capability unsupported or supported: omit that row.
func (i TargetInfo) CapabilitiesAt(version string) []Capability {
	out := make([]Capability, 0, len(i.Capabilities))
	current, currentOK := releaseParts(version)
	for _, capability := range i.Capabilities {
		if capability.Since == "" && capability.Before == "" {
			out = append(out, capability)
			continue
		}
		if !currentOK {
			continue
		}
		lower, hasLower := releaseParts(capability.Since)
		upper, hasUpper := releaseParts(capability.Before)
		if capability.Since != "" && !hasLower || capability.Before != "" && !hasUpper {
			continue
		}
		if hasLower && compareRelease(current, lower) < 0 || hasUpper && compareRelease(current, upper) >= 0 {
			capability.Support = CapabilityNone
			capability.Companion = ""
			capability.Note = fmt.Sprintf("This feature is not available for destination version %s. Choose a version within the supported range.", version)
		}
		out = append(out, capability)
	}
	return out
}

func releaseParts(version string) ([]int, bool) {
	if version == "" {
		return nil, false
	}
	parts := strings.Split(version, ".")
	out := make([]int, 0, len(parts))
	for _, part := range parts {
		if part == "" || strings.IndexFunc(part, func(c rune) bool { return c < '0' || c > '9' }) >= 0 {
			return nil, false
		}
		num, err := strconv.Atoi(part)
		if err != nil {
			return nil, false
		}
		out = append(out, num)
	}
	return out, true
}

func compareRelease(a, b []int) int {
	for i := range max(len(a), len(b)) {
		var x, y int
		if i < len(a) {
			x = a[i]
		}
		if i < len(b) {
			y = b[i]
		}
		if x < y {
			return -1
		}
		if x > y {
			return 1
		}
	}
	return 0
}
