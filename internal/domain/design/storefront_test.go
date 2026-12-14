package design

import (
	"strings"
	"testing"
)

func TestStorefrontReferencesTemplatesWithContentSlots(t *testing.T) {
	for _, tc := range []struct {
		title string
		id    string
		want  string
	}{
		{"native fallback", "", ""},
		{"authored page layout", "page", ""},
		{"unknown template", "not-in-this-site", "unknown template"},
		{"no content slot", "section-only", "needs a content slot"},
	} {
		t.Run(tc.title, func(t *testing.T) {
			d := load(t, "simple")
			d.Templates = append(d.Templates, Template{ID: "section-only", Name: "Section only", Nodes: []Node{{Type: NodeHeading, Props: map[string]string{"text": "One area"}}}})
			d.Site = &Site{Storefront: &StorefrontLayouts{Catalog: tc.id}}
			got := strings.Join(issues(t, d), "\n")
			if (tc.want == "" && got != "") || (tc.want != "" && !strings.Contains(got, "site.storefront.catalog: "+tc.want)) {
				t.Fatalf("want %q from catalog role, got %q", tc.want, got)
			}
		})
	}
}
