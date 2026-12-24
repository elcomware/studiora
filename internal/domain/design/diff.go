package design

import (
	"encoding/json"
	"fmt"
	"reflect"
)

// Change is one difference between two designs, said in words a designer
// uses: what changed, where, and how. Diff lists them (R22, comparing a
// kept version with the current design).
type Change struct {
	Kind  string `json:"kind"`  // "added", "removed" or "changed"
	Area  string `json:"area"`  // "page", "part", "template", "menu", "site", "styles"
	Name  string `json:"name"`  // what it is: a page's title, a part's name…
	Where string `json:"where"` // a path Studio can select, when there is one
	Note  string `json:"note,omitempty"`
}

// Diff lists what changed from a to b. The revision is not a change.
func Diff(a, b Document) []Change {
	var out []Change
	add := func(kind, area, name, where, note string) {
		out = append(out, Change{Kind: kind, Area: area, Name: name, Where: where, Note: note})
	}
	// Pages, by ID.
	ap := map[string]Page{}
	for _, p := range a.Pages {
		ap[p.ID] = p
	}
	bp := map[string]bool{}
	for _, p := range b.Pages {
		bp[p.ID] = true
		old, ok := ap[p.ID]
		switch {
		case !ok:
			add("added", "page", p.Title, "page:"+p.ID, "")
		case !same(old, p):
			add("changed", "page", p.Title, "page:"+p.ID, pageNote(old, p))
		}
	}
	for _, p := range a.Pages {
		if !bp[p.ID] {
			add("removed", "page", p.Title, "", "")
		}
	}
	// Parts, templates and menus, by ID.
	diffByID(a.Parts, b.Parts, func(p Part) (string, string) { return p.ID, p.Name }, "part", "part:", add)
	diffByID(a.Templates, b.Templates, func(t Template) (string, string) { return t.ID, t.Name }, "template", "template:", add)
	diffByID(a.Menus, b.Menus, func(m Menu) (string, string) { return m.ID, m.Name }, "menu", "", add)
	// Site-wide styles and settings, by group.
	for _, g := range []struct {
		name string
		a, b any
	}{
		{"Colours", a.Tokens.Colors, b.Tokens.Colors},
		{"Fonts", a.Tokens.Fonts, b.Tokens.Fonts},
		{"Font sizes", a.Tokens.FontSizes, b.Tokens.FontSizes},
		{"Widths", [3]string{a.Tokens.ContentWidth, a.Tokens.WideWidth, a.Tokens.RegionGap}, [3]string{b.Tokens.ContentWidth, b.Tokens.WideWidth, b.Tokens.RegionGap}},
		{"Base text and background", a.Tokens.Base, b.Tokens.Base},
		{"Spacing", a.Tokens.Spacing, b.Tokens.Spacing},
		{"Page background", a.Tokens.Body, b.Tokens.Body},
		{"Element defaults", a.Tokens.Elements, b.Tokens.Elements},
		{"Scroll to top", a.Tokens.ScrollToTop, b.Tokens.ScrollToTop},
		{"Back-to-top appearance", a.Tokens.ScrollToTopStyle, b.Tokens.ScrollToTopStyle},
	} {
		if !same(g.a, g.b) {
			add("changed", "styles", g.name, "", "")
		}
	}
	if !same(a.Site, b.Site) {
		add("changed", "site", "Website settings", "", "")
	}
	if !same(a.Meta, b.Meta) {
		add("changed", "site", "Name and tagline", "", "")
	}
	return out
}

func diffByID[T any](a, b []T, key func(T) (string, string), area, prefix string, add func(kind, area, name, where, note string)) {
	old := map[string]T{}
	for _, x := range a {
		id, _ := key(x)
		old[id] = x
	}
	seen := map[string]bool{}
	for _, x := range b {
		id, name := key(x)
		seen[id] = true
		where := ""
		if prefix != "" {
			where = prefix + id
		}
		if o, ok := old[id]; !ok {
			add("added", area, name, where, "")
		} else if !same(o, x) {
			add("changed", area, name, where, "")
		}
	}
	for _, x := range a {
		if id, name := key(x); !seen[id] {
			add("removed", area, name, "", "")
		}
	}
}

// pageNote says briefly how a page changed.
func pageNote(a, b Page) string {
	switch {
	case a.Title != b.Title:
		return fmt.Sprintf("renamed from %q", a.Title)
	case a.Slug != b.Slug:
		return fmt.Sprintf("address /%s/ was /%s/", b.Slug, a.Slug)
	case len(a.Nodes) != len(b.Nodes):
		return fmt.Sprintf("%d elements, was %d", len(b.Nodes), len(a.Nodes))
	case !reflect.DeepEqual(a.Nodes, b.Nodes):
		return "content edited"
	}
	return "settings"
}

// same compares by JSON, so nil and empty lists and maps are equal.
func same(a, b any) bool {
	ja, _ := json.Marshal(a)
	jb, _ := json.Marshal(b)
	return string(ja) == string(jb)
}
