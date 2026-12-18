package design

import (
	"fmt"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"
)

// MaxSavedListStyles bounds the author-only catalog in a project.
const MaxSavedListStyles = 24

// SavedListStyle contains no authored content and references no list node.
// Its levels are scoped to existing native list kinds, not to page positions.
type SavedListStyle struct {
	ID     string           `json:"id"`
	Name   string           `json:"name"`
	Levels []ListStyleLevel `json:"levels"`
}

type ListStyleLevel struct {
	Bullets *ListStyleAppearance `json:"bullets,omitempty"`
	Numbers *ListStyleAppearance `json:"numbers,omitempty"`
}

type ListStyleAppearance struct {
	Marker      string `json:"marker,omitempty"`
	Color       string `json:"color,omitempty"`
	Scale       string `json:"scale,omitempty"`
	Gap         string `json:"gap,omitempty"`
	Align       string `json:"align,omitempty"`
	NumberStyle string `json:"numberStyle,omitempty"`
}

func (v *validator) listStyles() {
	catalog := v.doc.ListStyles
	if len(catalog) == 0 {
		return
	}
	if v.doc.Schema < ListStyleSchemaVersion {
		v.add("listStyles", "list styles require schema %d", ListStyleSchemaVersion)
		return
	}
	if len(catalog) > MaxSavedListStyles {
		v.add("listStyles", "list styles exceed the %d-entry limit", MaxSavedListStyles)
		return
	}
	ids := make(map[string]bool, len(catalog))
	names := make([]string, 0, len(catalog))
	for i, style := range catalog {
		path := fmt.Sprintf("listStyles[%d]", i)
		if !slugRe.MatchString(style.ID) {
			v.add(path+".id", "invalid id")
		}
		if ids[style.ID] {
			v.add(path+".id", "duplicate id")
		}
		ids[style.ID] = true
		size := utf8.RuneCountInString(style.Name)
		if size == 0 || size > 64 || style.Name != strings.TrimSpace(style.Name) || strings.IndexFunc(style.Name, unicode.IsControl) >= 0 {
			v.add(path+".name", "use a name of 1–64 characters without control characters or outer spaces")
		}
		for _, n := range names {
			if strings.EqualFold(n, style.Name) {
				v.add(path+".name", "duplicate name")
				break
			}
		}
		names = append(names, style.Name)
		if len(style.Levels) < 1 || len(style.Levels) > MaxListLevels {
			v.add(path+".levels", "list styles need one to six levels")
			continue
		}
		root := style.Levels[0]
		if (root.Bullets == nil) == (root.Numbers == nil) {
			v.add(path+".levels[0]", "choose one root list kind")
		}
		for j, l := range style.Levels {
			level := fmt.Sprintf("%s.levels[%d]", path, j)
			if l.Bullets == nil && l.Numbers == nil {
				v.add(level, "each level requires a list appearance")
			}
			if l.Bullets != nil {
				v.listStyleAppearance(level+".bullets", *l.Bullets, false)
			}
			if l.Numbers != nil {
				v.listStyleAppearance(level+".numbers", *l.Numbers, true)
			}
		}
	}
}

func (v *validator) listStyleAppearance(path string, a ListStyleAppearance, ordered bool) {
	if a.Color != "" {
		if _, ok := v.doc.Tokens.Color(a.Color); !ok {
			v.add(path+".color", "color must be a site palette token")
		}
	}
	if !slices.Contains(ListMarkerScales, a.Scale) {
		v.add(path+".scale", "invalid marker scale")
	}
	if !slices.Contains(ListMarkerGaps, a.Gap) {
		v.add(path+".gap", "invalid marker gap")
	}
	if ordered {
		if a.Marker != "" || a.Align != "" {
			v.add(path, "numbered appearance cannot contain a bullet marker or alignment")
		}
		if !slices.Contains(ListNumberStyles, a.NumberStyle) {
			v.add(path+".numberStyle", "invalid number style")
		}
		return
	}
	if a.NumberStyle != "" {
		v.add(path+".numberStyle", "bullet appearance cannot contain a number style")
	}
	if a.Marker != "" && !slices.Contains(ListMarkers, a.Marker) {
		v.add(path+".marker", "invalid marker")
	}
	if a.Align != "" && (a.Align != "optical" || (a.Marker != "arrow" && a.Marker != "chevron")) {
		v.add(path+".align", "optical alignment requires an arrow or chevron")
	}
}
