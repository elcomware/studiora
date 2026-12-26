package design

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"maps"
	"regexp"
	"slices"
	"strconv"
	"strings"
)

// Translation is what one language says in place of the original words. It
// sits beside them, so it moves, copies and goes with what it belongs to.
type Translation struct {
	Words map[string]string `json:"words"`
	// From keeps the original each word was written from. When the original
	// no longer reads the same, the translation needs another look.
	From map[string]string `json:"from,omitempty"`
}

// Translations are keyed by language tag. One for a language the site no
// longer has stays, unused, so that adding the language again brings it back.
type Translations map[string]Translation

//go:embed words.json
var wordFields []byte

// nodeWords lists the translatable properties of each element. Studio reads
// the same file.
var nodeWords = func() map[NodeType][]string {
	var fields map[NodeType][]string
	if err := json.Unmarshal(wordFields, &fields); err != nil {
		panic("invalid list of translatable words: " + err.Error())
	}
	return fields
}()

// NodeWords lists the translatable properties of an element.
func NodeWords(t NodeType) []string { return nodeWords[t] }

// PageWords and MenuWords are the translatable words of a page and a menu item.
var (
	PageWords = []string{"title", "slug", "seoTitle", "seoDescription"}
	MenuWords = []string{"label", "description", "groupTitle", "panel.title", "panel.intro", "panel.link", "panel.caption"}
)

func (t Translations) in(tag string) Translation {
	if found, ok := t[tag]; ok {
		return found
	}
	for key, value := range t {
		if strings.EqualFold(key, tag) {
			return value
		}
	}
	return Translation{}
}

func (t Translation) or(key, original string) string {
	if word := t.Words[key]; strings.TrimSpace(word) != "" {
		return word
	}
	return original
}

func (n Node) wordsIn(tag string) map[string]string {
	fields := nodeWords[n.Type]
	said := n.Translations.in(tag)
	props := make(map[string]string, len(n.Props))
	for key, value := range n.Props {
		props[key] = value
	}
	for _, field := range fields {
		// Formatted words belong to their own plain text.
		if field == "rich" {
			if strings.TrimSpace(said.Words["text"]) != "" {
				delete(props, "rich")
				if rich := said.Words["rich"]; rich != "" {
					props["rich"] = rich
				}
			}
			continue
		}
		if original := props[field]; original != "" {
			props[field] = said.or(field, original)
		}
	}
	return props
}

func (d Document) usesTranslations() bool {
	if d.Site != nil && slices.ContainsFunc(d.Site.Locales, func(l ContentLocale) bool { return l.OnPage || l.Font != "" || l.HeadingLineHeight != "" }) {
		return true
	}
	for _, p := range d.Pages {
		if len(p.Translations) != 0 {
			return true
		}
	}
	for _, m := range d.Menus {
		if anyMenuItem(m.Items, func(it MenuItem) bool { return len(it.Translations) != 0 }) {
			return true
		}
	}
	return d.anyDesignNode(func(n Node) bool { return len(n.Translations) != 0 }, true)
}

// EachLanguage turns pages that hold several languages into one page for each,
// with a layout, header, footer and menus of its own, linked to each other as
// page versions are. Targets therefore never meet the translations. A page
// that already has a separate version in a language keeps that version.
// Languages still being prepared come along only when wanted.
func (d Document) EachLanguage(prepared bool) Document {
	if d.Site == nil {
		return d.InOwnLanguage()
	}
	x := languageSplit{src: d, out: d, origins: map[string]string{}, shown: map[string][]int{}}
	x.out.Pages = slices.Clone(d.Pages)
	x.out.Parts = slices.Clone(d.Parts)
	x.out.Templates = slices.Clone(d.Templates)
	x.out.Menus = slices.Clone(d.Menus)
	split := false
	for _, locale := range d.Site.Locales {
		if locale.OnPage && (prepared || !locale.Hidden) {
			split = true
			x.language(locale)
		}
	}
	if !split {
		return d.InOwnLanguage()
	}
	x.out.origins, x.out.shown = x.origins, x.shown
	return x.out.InOwnLanguage()
}

// HoldsLanguages reports whether pages hold words for visitors in more
// languages than their own.
func (d Document) HoldsLanguages(prepared bool) bool {
	return d.Site != nil && slices.ContainsFunc(d.Site.Locales, func(l ContentLocale) bool { return l.OnPage && (prepared || !l.Hidden) })
}

// HasPageVersions reports whether a page has a separate version in a language.
func (d Document) HasPageVersions() bool {
	return slices.ContainsFunc(d.Pages, func(p Page) bool { return p.TranslationOf != "" })
}

// WithoutPageLanguages leaves only the original words of pages that hold
// several languages, for an export where something else shows the others.
func (d Document) WithoutPageLanguages() Document {
	if d.Site == nil {
		return d
	}
	d.languageStyles, d.held = d.LanguageStyles(), d.HeldLanguages()
	site := *d.Site
	site.Locales = slices.DeleteFunc(slices.Clone(site.Locales), func(l ContentLocale) bool { return l.OnPage })
	d.Site = &site
	return d
}

// PageIn is the page of a split design that shows a page in a language.
func (d Document) PageIn(id, tag string) string {
	page, ok := d.Page(id)
	if !ok || tag == "" || strings.EqualFold(d.PageLanguage(page), tag) {
		return id
	}
	for _, other := range d.Pages {
		if other.TranslationOf == id && strings.EqualFold(other.Language, tag) {
			return other.ID
		}
	}
	return id
}

var ownerRe = regexp.MustCompile(`^(?:page|part|template|menu):[a-z0-9][a-z0-9_-]*`)

// OriginPath is where the author finds what a path of a split design names.
func (d Document) OriginPath(path string) string {
	if len(d.origins) == 0 && len(d.shown) == 0 {
		return path
	}
	owner := ownerRe.FindString(path)
	path = d.shownPath(owner, path)
	if origin, ok := d.origins[owner]; ok {
		return origin + path[len(owner):]
	}
	return path
}

// pageLinks are the properties that name another page of the design.
var pageLinks = []string{"page", "privacyPage"}

type languageSplit struct {
	src     Document
	out     Document
	origins map[string]string
	shown   map[string][]int

	tag    string
	mirror bool
	pages  map[string]string // original page to this language's page
	made   map[string]string // "part:header" to this language's copy
}

func (x *languageSplit) language(locale ContentLocale) {
	x.tag = locale.Tag
	direction := func(value string) string {
		if value == "" {
			return "ltr"
		}
		return value
	}
	x.mirror = direction(locale.Direction) != direction(x.src.Site.Direction)
	x.pages, x.made = map[string]string{}, map[string]string{}
	primary := x.src.DefaultContentLanguage()
	var held []Page
	for _, page := range x.src.Pages {
		switch {
		case page.TranslationOf != "":
			if strings.EqualFold(page.Language, locale.Tag) {
				x.pages[page.TranslationOf] = page.ID
			}
		case strings.EqualFold(x.src.PageLanguage(page), primary):
			held = append(held, page)
		}
	}
	held = slices.DeleteFunc(held, func(page Page) bool { return x.pages[page.ID] != "" })
	taken := map[string]bool{}
	for _, page := range x.out.Pages {
		taken["id:"+page.ID], taken["slug:"+page.Slug] = true, true
	}
	for _, page := range held {
		id := x.name(page.ID, func(id string) bool { return taken["id:"+id] })
		taken["id:"+id] = true
		x.pages[page.ID] = id
		x.origins["page:"+id] = "page:" + page.ID
	}
	addresses := map[string]bool{}
	for _, page := range held {
		said := page.Translations.in(locale.Tag)
		copied := page
		copied.ID, copied.Home, copied.Translations = x.pages[page.ID], false, nil
		copied.Language, copied.TranslationOf = locale.Tag, page.ID
		copied.Title = said.or("title", page.Title)
		copied.Address = said.or("slug", page.Slug)
		for n := 2; addresses[copied.Address]; n++ {
			copied.Address = fmt.Sprintf("%s-%d", said.or("slug", page.Slug), n)
		}
		addresses[copied.Address] = true
		// A CMS without languages keeps every address in one list.
		copied.Slug = copied.Address
		if taken["slug:"+copied.Slug] {
			copied.Slug = x.name(copied.Address, func(slug string) bool { return taken["slug:"+slug] })
		}
		taken["slug:"+copied.Slug] = true
		if to := x.pages[page.BelongsTo]; to != "" {
			copied.BelongsTo = to
		}
		if page.SEO != nil {
			seo := *page.SEO
			seo.Title, seo.Description = said.or("seoTitle", seo.Title), said.or("seoDescription", seo.Description)
			copied.SEO = &seo
		} else if said.Words["seoTitle"] != "" || said.Words["seoDescription"] != "" {
			copied.SEO = &PageSEO{Title: said.Words["seoTitle"], Description: said.Words["seoDescription"]}
		}
		copied.Template = x.template(x.src.TemplateFor(page))
		sections, places := sectionsIn(page.Nodes, locale.Tag)
		if places != nil {
			x.shown["page:"+copied.ID] = places
		}
		copied.Nodes = x.nodes(sections)
		x.out.Pages = append(x.out.Pages, copied)
	}
	x.relink(held)
}

// relink keeps visitors of separate versions in their language: a link to a
// page that now holds that language itself leads to it there. It reaches the
// layouts, parts and menus that only pages in this language show.
func (x *languageSplit) relink(held []Page) {
	to := make(map[string]string, len(held))
	for _, page := range held {
		to[page.ID] = x.pages[page.ID]
	}
	only := x.src.shownOnlyIn(x.tag)
	for i, page := range x.out.Pages[:len(x.src.Pages)] {
		if page.TranslationOf == "" || !strings.EqualFold(page.Language, x.tag) {
			continue
		}
		if id := to[page.BelongsTo]; id != "" {
			page.BelongsTo = id
		}
		page.Nodes = relinkNodes(page.Nodes, to)
		x.out.Pages[i] = page
	}
	for i, t := range x.out.Templates[:len(x.src.Templates)] {
		if only["template:"+t.ID] {
			x.out.Templates[i].Nodes = relinkNodes(t.Nodes, to)
		}
	}
	for i, p := range x.out.Parts[:len(x.src.Parts)] {
		if only["part:"+p.ID] {
			x.out.Parts[i].Nodes = relinkNodes(p.Nodes, to)
		}
	}
	for i, m := range x.out.Menus[:len(x.src.Menus)] {
		if only["menu:"+m.ID] {
			x.out.Menus[i].Items = relinkItems(m.Items, to)
		}
	}
}

// shownOnlyIn names the layouts, parts and menus that nothing but separate
// versions in one language shows.
func (d Document) shownOnlyIn(tag string) map[string]bool {
	only := map[string]bool{}
	var nodes func([]Node, bool)
	see := func(key string, inside bool, walk func()) {
		before, seen := only[key]
		if seen && (before == inside || !before) {
			return
		}
		only[key] = inside
		walk()
	}
	part := func(ref string, inside bool) {
		if p, ok := d.Part(ref); ok {
			see("part:"+ref, inside, func() { nodes(p.Nodes, inside) })
		}
	}
	nodes = func(list []Node, inside bool) {
		for _, n := range list {
			switch n.Type {
			case NodePart:
				part(n.Prop("ref"), inside)
			case NodeMenu:
				see("menu:"+n.Prop("menu"), inside, func() {})
			}
			nodes(n.Children, inside)
		}
	}
	template := func(t Template, inside bool) {
		see("template:"+t.ID, inside, func() {
			nodes(t.Nodes, inside)
			if t.Sidebar != nil {
				part(t.Sidebar.Part, inside)
			}
		})
	}
	for _, page := range d.Pages {
		inside := page.TranslationOf != "" && strings.EqualFold(page.Language, tag)
		template(d.TemplateFor(page), inside)
		nodes(page.Nodes, inside)
	}
	for _, t := range d.Templates {
		if _, used := only["template:"+t.ID]; !used {
			template(t, false)
		}
	}
	return only
}

func relinkNodes(nodes []Node, to map[string]string) []Node {
	out := slices.Clone(nodes)
	for i, n := range out {
		for _, key := range pageLinks {
			if id := to[n.Props[key]]; id != "" {
				n.Props = maps.Clone(n.Props)
				n.Props[key] = id
			}
		}
		n.Children = relinkNodes(n.Children, to)
		out[i] = n
	}
	return out
}

func relinkItems(items []MenuItem, to map[string]string) []MenuItem {
	out := slices.Clone(items)
	for i, it := range out {
		if id := to[it.Page]; id != "" {
			it.Page = id
		}
		if it.Panel != nil && to[it.Panel.CaptionPage] != "" {
			panel := *it.Panel
			panel.CaptionPage = to[panel.CaptionPage]
			it.Panel = &panel
		}
		it.Items = relinkItems(it.Items, to)
		out[i] = it
	}
	return out
}

// name gives a copy an id of its own that still says where it comes from.
func (x *languageSplit) name(base string, taken func(string) bool) string {
	suffix := "-" + strings.ToLower(x.tag)
	base = strings.TrimRight(base[:min(len(base), 56-len(suffix))], "-_")
	out := base + suffix
	for n := 2; taken(out); n++ {
		out = base + suffix + "-" + strconv.Itoa(n)
	}
	return out
}

func (x *languageSplit) template(t Template) string {
	if t.ID == "" {
		return ""
	}
	key := "template:" + t.ID
	if id, ok := x.made[key]; ok {
		return id
	}
	// Not "page-fr", which WordPress would take for the page called fr.
	id := x.name("layout-"+t.ID, func(id string) bool { _, ok := x.out.Template(id); return ok })
	x.made[key], x.origins["template:"+id] = id, key
	t.Name += " (" + x.tag + ")"
	if t.Sidebar != nil {
		sidebar := *t.Sidebar
		sidebar.Part = x.part(sidebar.Part)
		t.Sidebar = &sidebar
	}
	t.ID, t.Nodes = id, x.nodes(t.Nodes)
	x.out.Templates = append(x.out.Templates, t)
	return id
}

func (x *languageSplit) part(ref string) string {
	p, ok := x.src.Part(ref)
	if !ok {
		return ref
	}
	key := "part:" + ref
	if id, ok := x.made[key]; ok {
		return id
	}
	id := x.name(ref, func(id string) bool { _, ok := x.out.Part(id); return ok })
	x.made[key], x.origins["part:"+id] = id, key
	p.ID, p.Name, p.Nodes = id, p.Name+" ("+x.tag+")", x.nodes(p.Nodes)
	x.out.Parts = append(x.out.Parts, p)
	return id
}

func (x *languageSplit) menu(ref string) string {
	m, ok := x.src.Menu(ref)
	if !ok {
		return ref
	}
	key := "menu:" + ref
	if id, ok := x.made[key]; ok {
		return id
	}
	id := x.name(ref, func(id string) bool { _, ok := x.out.Menu(id); return ok })
	x.made[key], x.origins["menu:"+id] = id, key
	m.ID, m.Name, m.Items = id, m.Name+" ("+x.tag+")", x.items(m.Items)
	x.out.Menus = append(x.out.Menus, m)
	return id
}

func (x *languageSplit) page(ref string) string {
	if to := x.pages[ref]; to != "" {
		return to
	}
	return ref
}

func (x *languageSplit) items(items []MenuItem) []MenuItem {
	out := slices.Clone(items)
	for i, it := range out {
		said := it.Translations.in(x.tag)
		put := func(key string, value *string) {
			if *value != "" {
				*value = said.or(key, *value)
			}
		}
		put("label", &it.Label)
		put("description", &it.Description)
		put("groupTitle", &it.GroupTitle)
		it.Page, it.Items, it.Translations = x.page(it.Page), x.items(it.Items), nil
		if it.Panel != nil {
			panel := *it.Panel
			put("panel.title", &panel.Title)
			put("panel.intro", &panel.Intro)
			put("panel.link", &panel.Link)
			put("panel.caption", &panel.Caption)
			panel.CaptionPage = x.page(panel.CaptionPage)
			it.Panel = &panel
		}
		out[i] = it
	}
	return out
}

func (x *languageSplit) nodes(nodes []Node) []Node {
	out := slices.Clone(nodes)
	for i, n := range out {
		props := n.wordsIn(x.tag)
		for _, key := range pageLinks {
			if props[key] != "" {
				props[key] = x.page(props[key])
			}
		}
		switch {
		case n.Type == NodePart:
			props["ref"] = x.part(props["ref"])
		case n.Type == NodeMenu:
			props["menu"] = x.menu(props["menu"])
		case n.Type == NodeArea && props["name"] != "":
			// A CMS fills each area once, so every language gets its own.
			props["name"] += "-" + strings.ToLower(x.tag)
		}
		if x.mirror {
			props = mirrorSides(props)
		}
		if len(props) == 0 {
			props = nil
		}
		out[i] = Node{Type: n.Type, Props: props, Children: x.nodes(n.Children)}
	}
	return out
}

// mirrorSides swaps what the author placed by left and right, for a page that
// reads the other way. Rows, columns, lists and icons follow the page by
// themselves, and a picture keeps the part of it that shows. Studio does the
// same to a separate page version (mirrorSides.ts).
func mirrorSides(props map[string]string) map[string]string {
	decorates := false
	for key, value := range props {
		base, _ := SplitProp(key)
		decorates = decorates || base == "backgroundWidth" && value != "" ||
			base == "backgroundSize" && (value == "contain" || value == "auto")
	}
	out := make(map[string]string, len(props))
	for key, value := range props {
		base, device := SplitProp(key)
		if value == "" || base == "backgroundPosition" && !decorates {
			out[key] = value
			continue
		}
		if other, ok := sidePairs[base]; ok {
			if device != "" {
				other += "@" + string(device)
			}
			out[other] = value
			continue
		}
		out[key] = mirrorValue(base, value)
	}
	return out
}

var (
	sidePairs = map[string]string{
		"paddingLeft": "paddingRight", "marginLeft": "marginRight", "offsetLeft": "offsetRight",
		"paddingRight": "paddingLeft", "marginRight": "marginLeft", "offsetRight": "offsetLeft",
	}
	sidedProps = []string{"textAlign", "align", "captionAlign", "borderSides", "backgroundPosition", "animation"}
	sideRe     = regexp.MustCompile(`\b(left|right)\b`)
)

func mirrorValue(name, value string) string {
	if slices.Contains(sidedProps, name) {
		return sideRe.ReplaceAllStringFunc(value, func(side string) string {
			if side == "left" {
				return "right"
			}
			return "left"
		})
	}
	if name == "gradientAngle" {
		if angle, err := strconv.ParseFloat(value, 64); err == nil && angle >= 0 && angle <= 360 {
			mirrored := 360 - angle
			if mirrored == 360 {
				mirrored = 0
			}
			return strconv.FormatFloat(mirrored, 'f', -1, 64)
		}
		return value
	}
	// Four values run top, right, bottom, left; corners start at the top left.
	box := strings.Fields(value)
	if len(box) != 4 {
		if name == "borderRadius" && len(box) > 1 {
			last := box[0]
			if len(box) == 3 {
				last = box[2]
			}
			return strings.Join([]string{box[1], box[0], box[1], last}, " ")
		}
		return value
	}
	switch name {
	case "borderRadius":
		return strings.Join([]string{box[1], box[0], box[3], box[2]}, " ")
	case "padding", "margin", "borderWidth":
		return strings.Join([]string{box[0], box[3], box[2], box[1]}, " ")
	}
	return value
}

// UntranslatedIssues says, for each language visitors get, how many texts
// still show the original or need another look, and names languages that are not on the site yet.
func (d Document) UntranslatedIssues() []Issue {
	if d.Site == nil {
		return nil
	}
	var out []Issue
	for _, locale := range d.Site.Locales {
		switch missing, check := 0, 0; {
		case !locale.OnPage:
		case locale.Hidden:
			out = append(out, Issue{Path: "site.locales", Disposition: "omitted",
				Message: fmt.Sprintf("%s is still being prepared, so visitors do not get it. Turn it on in the language bar when it is ready.", locale.Label)})
		default:
			d.eachOriginal(locale.Tag, func(said Translations, key, original string) {
				at := said.in(locale.Tag)
				if strings.TrimSpace(at.Words[key]) == "" {
					missing++
				} else if from, ok := at.From[key]; ok && from != original {
					check++
				}
			})
			if missing > 0 {
				out = append(out, Issue{Path: "site.locales", Disposition: "fallback",
					Message: fmt.Sprintf("%s: texts not translated yet: %d. Visitors see the original words there.", locale.Label, missing)})
			}
			if check > 0 {
				out = append(out, Issue{Path: "site.locales", Disposition: "fallback",
					Message: fmt.Sprintf("%s: translations to check again: %d. Their original changed, or they are not finished.", locale.Label, check)})
			}
		}
	}
	return out
}

// eachOriginal visits the words a translator has to write. An address and
// formatting follow from others, so they never count as missing, and neither
// do sections that visitors in this language never see or that are its own.
func (d Document) eachOriginal(tag string, visit func(said Translations, key, original string)) {
	say := func(said Translations, key, original string) {
		if strings.TrimSpace(original) != "" {
			visit(said, key, original)
		}
	}
	nodes := func(list []Node) {
		anyNode(list, func(n Node) bool {
			for _, key := range nodeWords[n.Type] {
				if key != "rich" {
					say(n.Translations, key, n.Prop(key))
				}
			}
			return false
		})
	}
	for _, p := range d.Pages {
		if p.TranslationOf != "" || !strings.EqualFold(d.PageLanguage(p), d.DefaultContentLanguage()) || p.Status != PagePublished {
			continue
		}
		say(p.Translations, "title", p.Title)
		if p.SEO != nil {
			say(p.Translations, "seoTitle", p.SEO.Title)
			say(p.Translations, "seoDescription", p.SEO.Description)
		}
		nodes(slices.DeleteFunc(slices.Clone(p.Nodes), func(n Node) bool { return !n.ShownIn(tag) || strings.EqualFold(n.writtenIn(), tag) }))
	}
	for _, t := range d.Templates {
		nodes(t.Nodes)
	}
	for _, p := range d.Parts {
		nodes(p.Nodes)
	}
	for _, m := range d.Menus {
		anyMenuItem(m.Items, func(it MenuItem) bool {
			say(it.Translations, "label", it.Label)
			say(it.Translations, "description", it.Description)
			say(it.Translations, "groupTitle", it.GroupTitle)
			if it.Panel != nil {
				say(it.Translations, "panel.title", it.Panel.Title)
				say(it.Translations, "panel.intro", it.Panel.Intro)
				say(it.Translations, "panel.link", it.Panel.Link)
				say(it.Translations, "panel.caption", it.Panel.Caption)
			}
			return false
		})
	}
}

// translations checks what is said in other languages like the originals.
func (v *validator) translations(path string, said Translations) {
	if len(said) == 0 {
		return
	}
	if v.doc.Schema < TranslationSchemaVersion {
		v.add(path, "translations require schema %d", TranslationSchemaVersion)
	}
	for tag, words := range said {
		if !langRe.MatchString(tag) {
			v.add(path+".translations", "language must be a tag like fr-CA, got %q", tag)
		}
		if rich := words.Words["rich"]; rich != "" {
			tree, err := ParseInline(rich)
			if err != nil {
				v.add(path+".translations", "%s: %v", tag, err)
			} else if InlinePlain(tree) != words.Words["text"] {
				v.add(path+".translations", "%s: the formatted text must hold the same words as the plain text", tag)
			}
		}
		if slug := words.Words["slug"]; slug != "" && !pageRe.MatchString(slug) {
			v.add(path+".translations", "%s: invalid address %q", tag, slug)
		}
	}
}

func anyNode(nodes []Node, match func(Node) bool) bool {
	for _, n := range nodes {
		if match(n) || anyNode(n.Children, match) {
			return true
		}
	}
	return false
}
