package design

import (
	"fmt"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

const MaxSharedDividerStyles = 24

// SharedDividerStyle is a private, project-local appearance for line rules.
// Linked nodes also carry the resolved values for ordinary renderer output.
type SharedDividerStyle struct {
	ID         string `json:"id"`
	Name       string `json:"name"`
	Style      string `json:"style,omitempty"`
	Thickness  string `json:"thickness,omitempty"`
	Token      string `json:"token,omitempty"`
	FixedColor string `json:"fixedColor,omitempty"`
}

func (s SharedDividerStyle) appearance() sharedLineAppearance {
	return sharedLineAppearance{s.Style, s.Thickness, s.Token, s.FixedColor}
}

func (v *validator) sharedDividerStyles() {
	styles := v.doc.DividerStyles
	if len(styles) == 0 {
		return
	}
	if v.doc.Schema < SharedDividerStyleSchemaVersion {
		v.add("dividerStyles", "shared divider styles require schema %d", SharedDividerStyleSchemaVersion)
		return
	}
	if len(styles) > MaxSharedDividerStyles {
		v.add("dividerStyles", "shared divider styles exceed the %d-entry limit", MaxSharedDividerStyles)
		return
	}
	v.dividerStyleIDs = make(map[string]SharedDividerStyle, len(styles))
	names := make([]string, 0, len(styles))
	for i, style := range styles {
		path := fmt.Sprintf("dividerStyles[%d]", i)
		if !slugRe.MatchString(style.ID) {
			v.add(path+".id", "invalid shared divider id")
		}
		if _, duplicate := v.dividerStyleIDs[style.ID]; duplicate {
			v.add(path+".id", "duplicate shared divider id")
		}
		v.dividerStyleIDs[style.ID] = style
		n := utf8.RuneCountInString(style.Name)
		if n < 1 || n > 64 || strings.TrimSpace(style.Name) != style.Name ||
			strings.IndexFunc(style.Name, unicode.IsControl) >= 0 {
			v.add(path+".name", "use a name of 1–64 characters without control characters or outer spaces")
		}
		for _, prior := range names {
			if strings.EqualFold(prior, style.Name) {
				v.add(path+".name", "duplicate shared divider name")
				break
			}
		}
		names = append(names, style.Name)
		if !validSharedLineAppearance(v.doc.Tokens, style.appearance()) {
			v.add(path, "invalid shared divider appearance")
		}
	}
}

func (v *validator) sharedDividerLink(path string, n Node) {
	ref := n.Prop("dividerStyleRef")
	if ref == "" {
		return
	}
	if v.doc.Schema < SharedDividerStyleSchemaVersion {
		v.add(path, "shared divider references require schema %d", SharedDividerStyleSchemaVersion)
		return
	}
	style, ok := v.dividerStyleIDs[ref]
	if !ok {
		v.add(path, "unknown shared divider style")
		return
	}
	if !matchesSharedLineAppearance(n, style.appearance()) {
		v.add(path, "line must match its resolved shared divider appearance; detach the style to override it")
	}
}

type catalogDividerEdit struct {
	plan          sharedLineEditPlan
	before, after SharedDividerStyle
}

func planCatalogDividerEdit(d Document, next SharedDividerStyle) (catalogDividerEdit, error) {
	for _, old := range d.DividerStyles {
		if old.ID == next.ID {
			p, err := planSharedLineEdit(d, old.ID, old.appearance(), next.appearance())
			if err != nil {
				return catalogDividerEdit{}, err
			}
			return catalogDividerEdit{plan: p, before: old, after: next}, nil
		}
	}
	return catalogDividerEdit{}, errSharedDividerChanged
}

func applyCatalogDividerEdit(d Document, p catalogDividerEdit) (Document, error) {
	for i, style := range d.DividerStyles {
		if style.ID != p.before.ID {
			continue
		}
		if style != p.before || p.before.ID != p.after.ID {
			return d, errSharedDividerChanged
		}
		next, err := applySharedLineEdit(d, p.plan)
		if err != nil {
			return d, err
		}
		next.DividerStyles = slices.Clone(d.DividerStyles)
		next.DividerStyles[i] = p.after
		if err := next.Validate(); err != nil {
			return d, err
		}
		return next, nil
	}
	return d, errSharedDividerChanged
}
