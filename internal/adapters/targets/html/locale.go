package html

import (
	"slices"
	"strings"

	"studiora/internal/domain/design"
)

// localeGroups indexes visible content once. The current page and menu
// can look up its siblings without rescanning a large site's page list.
func localeGroups(d *design.Document, preview bool) map[string][]design.Page {
	if d.Site == nil || len(d.Site.Locales) == 0 {
		return nil
	}
	out := map[string][]design.Page{}
	for _, p := range d.Pages {
		if p.Status != design.PagePublished && !preview {
			continue
		}
		root := translationRoot(p)
		if p.ID == root {
			out[root] = append([]design.Page{p}, out[root]...)
		} else {
			out[root] = append(out[root], p)
		}
	}
	return out
}

// canvasLocales also knows the languages a page holds itself. The canvas draws
// one page of an unsplit design, and splitting only a list of its pages keeps
// typing on a large site fast.
func canvasLocales(d *design.Document) map[string][]design.Page {
	list := *d
	list.Pages = slices.Clone(d.Pages)
	for i := range list.Pages {
		list.Pages[i].Nodes = nil
	}
	list.Parts, list.Templates, list.Menus = nil, nil, nil
	list = list.EachLanguage(true)
	return localeGroups(&list, true)
}

func translationRoot(p design.Page) string {
	if p.TranslationOf != "" {
		return p.TranslationOf
	}
	return p.ID
}

// Canvas URLs remain compatible with the editor's globally unique page
// slugs. Locale prefixes are part of the published static export only.
func (r *renderer) pageRoute(p design.Page) string {
	if r.host != nil {
		return strings.TrimSuffix(r.doc.PageRoute(p), "/")
	}
	if !r.src.Preview {
		return r.doc.PageRoute(p)
	}
	if p.Home {
		return ""
	}
	return p.Slug + "/"
}

func (r *renderer) pageFile(p design.Page) string { return r.pageRoute(p) + "index.html" }

func (r *renderer) exactPageHref(p design.Page) string {
	out := r.rel() + r.pageRoute(p)
	if out == "" {
		return "./"
	}
	return out
}

func (r *renderer) pageHref(id string) string {
	if p, ok := r.linkedPage(id); ok {
		return r.exactPageHref(p)
	}
	return "#"
}

// linkedPage is the page a link to id opens: its translation in the current
// page's language when there is one.
func (r *renderer) linkedPage(id string) (design.Page, bool) {
	p, ok := r.doc.Page(id)
	if !ok || !r.included(p) {
		return p, false
	}
	if strings.EqualFold(r.doc.PageLanguage(p), r.doc.DefaultContentLanguage()) {
		wanted := r.doc.PageLanguage(r.pageCur)
		for _, variant := range r.locales[p.ID] {
			if strings.EqualFold(r.doc.PageLanguage(variant), wanted) {
				return variant, true
			}
		}
	}
	return p, true
}

func (r *renderer) languageSwitcher(n design.Node, attrs, style string) {
	if r.host != nil {
		label := strings.TrimSpace(n.Prop("label"))
		if label == "" {
			label = "Language versions"
		}
		r.w(`<nav%s%s aria-label="%s">%s</nav>`, classAttr("studiora-language-switcher", style), attrs, esc(label), r.host.Languages)
		return
	}
	options := r.locales[translationRoot(r.pageCur)]
	if len(options) < 2 {
		if r.src.Preview {
			r.w("<p%s%s>No translations are linked for this page.</p>", classAttr("studiora-language-switcher", style), attrs)
		}
		return
	}
	label := strings.TrimSpace(n.Prop("label"))
	if label == "" {
		label = "Language versions"
	}
	codes := ""
	if n.Prop("languageNames") == "code" {
		codes = "is-codes"
	}
	r.w(`<nav%s%s aria-label="%s"><ul>`, classAttr("studiora-language-switcher", codes, style), attrs, esc(label))
	for _, p := range options {
		lang := r.doc.PageLanguage(p)
		name := r.doc.LanguageName(lang)
		// A code stays readable to those who hear the page: its name is the link's.
		text, named := name, ""
		if codes != "" {
			text, named = strings.ToUpper(lang), ` aria-label="`+esc(name)+`"`
		}
		current := ""
		if p.ID == r.pageCur.ID {
			current = ` aria-current="page"`
		}
		r.w(`<li><a href="%s" lang="%s"%s%s dir="auto">%s</a></li>`, esc(r.exactPageHref(p)), esc(lang), current, named, esc(text))
	}
	r.w("</ul></nav>")
}

func indexable(p design.Page) bool {
	return p.Status == design.PagePublished && (p.SEO == nil || !p.SEO.NoIndex)
}

func (r *renderer) localeHead(p design.Page) {
	base := staticSEOBase(r.doc)
	if base == "" || r.src.Preview || !indexable(p) {
		return
	}
	options := r.locales[translationRoot(p)]
	count := 0
	for _, candidate := range options {
		if indexable(candidate) {
			count++
		}
	}
	if count < 2 {
		return
	}
	primary := ""
	for _, candidate := range options {
		if !indexable(candidate) {
			continue
		}
		url := base + r.doc.PageRoute(candidate)
		lang := r.doc.PageLanguage(candidate)
		r.w("<link rel=\"alternate\" hreflang=\"%s\" href=\"%s\">\n", esc(lang), esc(url))
		if strings.EqualFold(lang, r.doc.DefaultContentLanguage()) {
			primary = url
		}
	}
	if primary != "" {
		r.w("<link rel=\"alternate\" hreflang=\"x-default\" href=\"%s\">\n", esc(primary))
	}
}
