package design

import (
	"fmt"
	"slices"
	"strings"
)

// InOriginal names a page's own language in Node.Languages. The language can
// then get another tag without its sections going missing.
const InOriginal = "original"

// ShownIn says whether visitors in a language get a section ("" and
// InOriginal are the page's own language).
func (n Node) ShownIn(tag string) bool {
	if tag == "" {
		tag = InOriginal
	}
	return len(n.Languages) == 0 || slices.ContainsFunc(n.Languages, func(in string) bool { return strings.EqualFold(in, tag) })
}

// writtenIn is the language of a section's own words, beside which its
// translations sit: the first it shows in, when the page's own is not one.
func (n Node) writtenIn() string {
	if n.ShownIn(InOriginal) {
		return InOriginal
	}
	return n.Languages[0]
}

func meet(a, b *Node) bool {
	if a == nil || b == nil || len(a.Languages) == 0 || len(b.Languages) == 0 {
		return true
	}
	return slices.ContainsFunc(a.Languages, b.ShownIn)
}

// usesSectionLanguages reports whether a section shows only in some languages.
func (d Document) usesSectionLanguages() bool {
	some := func(nodes []Node) bool {
		return anyNode(nodes, func(n Node) bool { return len(n.Languages) != 0 })
	}
	return slices.ContainsFunc(d.Pages, func(p Page) bool { return some(p.Nodes) }) ||
		slices.ContainsFunc(d.Parts, func(p Part) bool { return some(p.Nodes) }) ||
		slices.ContainsFunc(d.Templates, func(t Template) bool { return some(t.Nodes) })
}

// HeldLanguages are the tags of the other languages of a page, for a target
// that marks the sections of some languages. It has none without such sections.
func (d Document) HeldLanguages() []string {
	if d.held != nil || d.Site == nil || !d.usesSectionLanguages() {
		return d.held
	}
	var out []string
	for _, locale := range d.Site.Locales {
		if locale.OnPage {
			out = append(out, locale.Tag)
		}
	}
	return out
}

// sectionsIn leaves out the sections that a language does not show. places
// says where the others stood, and is nil when they all stay.
func sectionsIn(nodes []Node, tag string) (out []Node, places []int) {
	if !slices.ContainsFunc(nodes, func(n Node) bool { return len(n.Languages) != 0 }) {
		return nodes, nil
	}
	out, places = make([]Node, 0, len(nodes)), make([]int, 0, len(nodes))
	for i, n := range nodes {
		if n.ShownIn(tag) {
			n.Languages = nil
			out, places = append(out, n), append(places, i)
		}
	}
	return out, places
}

// InOwnLanguage leaves each page only the sections of its own language.
func (d Document) InOwnLanguage() Document {
	copied := false
	for i, page := range d.Pages {
		tag := InOriginal
		if page.TranslationOf != "" {
			tag = page.Language
		}
		sections, places := sectionsIn(page.Nodes, tag)
		if places == nil {
			continue
		}
		if !copied {
			shown := make(map[string][]int, len(d.shown)+1)
			for owner, places := range d.shown {
				shown[owner] = places
			}
			d.Pages, d.shown, copied = slices.Clone(d.Pages), shown, true
		}
		d.Pages[i].Nodes, d.shown["page:"+page.ID] = sections, places
	}
	return d
}

// shownPath is where a path stood before its page left sections out.
func (d Document) shownPath(owner, path string) string {
	places, ok := d.shown[owner]
	rest, inside := strings.CutPrefix(path[len(owner):], "/")
	if !ok || !inside {
		return path
	}
	first, after, deeper := strings.Cut(rest, "/")
	var index int
	if _, err := fmt.Sscanf(first, "%d", &index); err != nil || index < 0 || index >= len(places) {
		return path
	}
	path = fmt.Sprintf("%s/%d", owner, places[index])
	if deeper {
		path += "/" + after
	}
	return path
}

// sections checks the sections of a page. Two that no visitor ever gets
// together may use the same anchor.
func (v *validator) sections(base string, nodes []Node) {
	for i := range nodes {
		path := fmt.Sprintf("%s/%d", base, i)
		if len(nodes[i].Languages) != 0 && v.doc.Schema < SectionLanguagesSchemaVersion {
			v.add(path, "a section for some languages requires schema %d", SectionLanguagesSchemaVersion)
		}
		for _, tag := range nodes[i].Languages {
			if tag != InOriginal && !langRe.MatchString(tag) {
				v.add(path, "languages must be tags like fr-CA, got %q", tag)
			}
		}
		v.section = &nodes[i]
		v.node(path, nodes[i], scopePage)
	}
	v.section = nil
}
