package drupal

import (
	"crypto/sha256"
	"embed"
	"encoding/json"
	"fmt"
	"html"
	"io/fs"
	"net/url"
	"path"
	"regexp"
	"slices"
	"strings"

	static "studiora/internal/adapters/targets/html"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

const (
	contentSuffix = "_content"
	contactForm   = "studiora"
	// siteRoot stands for the website's address in the markup, as in
	// theme/includes/Fill.php and content/src/Importer.php.
	siteRoot = "@studiora@/"
	// shell holds the page's regions: Drupal wraps the page in the body.
	shell = "studiora-page"
)

//go:embed theme content
var sources embed.FS

type builder struct {
	src   ports.Source
	doc   *design.Document
	theme string
}

// word is a place Drupal fills: [studiora-name|value|…].
func word(name string, values ...string) string {
	for i, v := range values {
		// Also encode what frames a word, and what a text editor may change.
		values[i] = strings.NewReplacer("'", "%27", "(", "%28", ")", "%29", "&", "%26").Replace(url.PathEscape(v))
	}
	return "[" + strings.Join(append([]string{"studiora-" + name}, values...), "|") + "]"
}

func (b builder) host() static.Host {
	return static.Host{
		Root: siteRoot, Shell: "." + shell,
		Content: word("content"), PageTitle: word("title"), SiteTitle: word("site"), Tagline: word("slogan"), Languages: word("languages"),
		Part: func(p design.Part) string { return word("part", region(p.ID)) },
		Menu: func(n design.Node, menu design.Menu, gap string) string {
			values := []string{b.menuID(menu.ID)}
			if s := n.Prop("submenu"); s == "click" || s == "mega" {
				values = append(values, s)
			}
			if n.MarksActiveItem() {
				values = append(values, "marks")
			}
			if gap != "" {
				values = append(values, "gap="+gap)
			}
			return word("menu", values...)
		},
		Breadcrumbs: func(home, separator string) string { return word("breadcrumbs", home, separator) },
		Contact: func(n design.Node) string {
			var labels []string
			for _, key := range []string{"nameLabel", "emailLabel", "messageLabel", "submitLabel"} {
				labels = append(labels, strings.TrimSpace(n.Prop(key)))
			}
			return word("contact", labels...)
		},
	}
}

// region is the theme region that shows a shared part.
func region(part string) string { return "part_" + strings.ReplaceAll(part, "-", "_") }

// menuID keeps the website's menus apart from the ones Drupal starts with and
// from those of another website in the same Drupal.
func (b builder) menuID(id string) string {
	name := b.src.Slug + "-" + id
	if len(name) <= 32 { // Drupal's limit
		return name
	}
	sum := sha256.Sum256([]byte(name))
	return fmt.Sprintf("%s-%x", strings.TrimRight(name[:23], "-"), sum[:4])
}

func templateSuggestion(id string) string { return strings.ReplaceAll(id, "_", "-") }

var (
	wordRe      = regexp.MustCompile(`\[studiora-([a-z]+)(?:\|([^\]]*))?\]`)
	languagesRe = regexp.MustCompile(`<nav\b[^>]*>\[studiora-languages\]</nav>`)
	twigMarks   = regexp.MustCompile(`\{[{%#]`)
	quoted      = strings.NewReplacer(`\`, `\\`, `'`, `\'`)
)

// twig turns a template's markup into Twig: authored braces stay text, and
// each marked place becomes a variable.
func twig(markup string) string {
	markup = twigMarks.ReplaceAllStringFunc(markup, func(s string) string { return "{{ '" + s + "' }}" })
	fill := func(s string) string { return "{{ studiora['" + quoted.Replace(s) + "'] }}" }
	markup = languagesRe.ReplaceAllStringFunc(markup, fill)
	var out strings.Builder
	last := 0
	for _, m := range wordRe.FindAllStringSubmatchIndex(markup, -1) {
		if strings.HasSuffix(markup[:m[0]], "studiora['") || strings.HasPrefix(markup[m[1]:], "</nav>'] }}") {
			continue // already inside a variable
		}
		out.WriteString(markup[last:m[0]])
		switch markup[m[2]:m[3]] {
		case "content":
			out.WriteString("{{ page.content }}")
		case "part":
			out.WriteString("{{ page." + markup[m[4]:m[5]] + " }}")
		default:
			out.WriteString(fill(markup[m[0]:m[1]]))
		}
		last = m[1]
	}
	out.WriteString(markup[last:])
	markup = out.String()
	for _, folder := range []string{"assets/", "downloads/", ""} {
		markup = strings.ReplaceAll(markup, siteRoot+folder, "{{ studiora['"+strings.ReplaceAll(siteRoot, "@", "\x00")+folder+"'] }}")
	}
	return strings.ReplaceAll(markup, "\x00", "@")
}

func (b builder) name() string {
	if name := b.src.SiteTitle(); name != "" {
		return name
	}
	return "Website"
}

func (b builder) version() string {
	if b.src.Version != "" {
		return b.src.Version
	}
	return b.doc.Meta.Version
}

// yaml writes a text as a double-quoted YAML scalar, which JSON's strings are.
func yaml(s string) string {
	raw, _ := json.Marshal(s)
	return string(raw)
}

// copySources adds the PHP and other files kept beside this package.
func (b builder) copySources(files map[string][]byte, from, root string) error {
	names := strings.NewReplacer(
		"STUDIORA_THEME", b.theme, "STUDIORA_MODULE", b.theme+contentSuffix,
		"STUDIORA_REQUIREMENTS", requirementsClass(b.theme+contentSuffix), "STUDIORA_CONTACT", contactForm)
	return fs.WalkDir(sources, from, func(name string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		raw, err := sources.ReadFile(name)
		if err != nil {
			return err
		}
		target := names.Replace(strings.TrimPrefix(name, from+"/"))
		if strings.HasSuffix(target, "/Requirements.php") {
			target = path.Join(path.Dir(target), requirementsClass(b.theme+contentSuffix)+".php")
		}
		files[path.Join(root, target)] = []byte(names.Replace(string(raw)))
		return nil
	})
}

// requirementsClass is the class name Drupal looks for: the module's name in
// camel case.
func requirementsClass(module string) string {
	var out strings.Builder
	for _, w := range strings.Split(module, "_") {
		if w != "" {
			out.WriteString(strings.ToUpper(w[:1]) + w[1:])
		}
	}
	return out.String() + "Requirements"
}

func (b builder) themeBundle(pieces static.Pieces) (export.Bundle, error) {
	root := b.theme
	bundle := export.Bundle{Kind: export.KindTheme, Root: root, Version: b.version(), Files: map[string][]byte{}}
	put := func(name, value string) { bundle.Files[path.Join(root, name)] = []byte(value) }
	if err := b.copySources(bundle.Files, "theme", root); err != nil {
		return bundle, err
	}

	put(root+".info.yml", b.themeInfo())
	put(root+".libraries.yml", b.libraries(pieces))
	put("css/styles.css", strings.ReplaceAll(pieces.CSS, `url("assets/`, `url("../assets/`)+"\n"+drupalCSS)
	for name, css := range pieces.Styles {
		put("css/"+name, css)
	}
	for name, js := range pieces.Scripts {
		put("js/"+name, js)
	}
	if site := b.doc.Site; site != nil {
		if site.CustomCSS != "" {
			put("css/custom.css", site.CustomCSS)
		}
		if site.CustomJS != "" {
			put("js/custom.js", site.CustomJS)
		}
	}
	downloads := map[string]bool{}
	ship := func(p static.Piece) {
		for _, name := range p.Downloads {
			downloads[name] = true
		}
	}
	ordinary := b.doc.TemplateFor(design.Page{}).ID
	for id, tpl := range pieces.Templates {
		ship(tpl)
		page := pageTemplate(tpl.HTML, pieces.ShellClass)
		put("templates/layout/page--studiora-"+templateSuggestion(id)+".html.twig", page)
		if id == ordinary {
			put("templates/layout/page.html.twig", page)
		}
	}
	for id, part := range pieces.Parts {
		ship(part)
		put("parts/"+region(id)+".html", part.HTML)
	}
	for name := range downloads {
		b.src.ShipDownload(&bundle, path.Join(root, "downloads", name), name)
	}
	for _, name := range b.src.AssetNames() {
		if export.Excluded(name) || !path.IsAbs("/"+name) || path.Clean("/"+name) != "/"+name {
			continue
		}
		b.src.ShipAsset(&bundle, path.Join(root, "assets", name), name)
	}

	data := struct {
		Icon  string            `json:"icon"`
		Menus []string          `json:"menus"`
		Icons map[string]string `json:"icons"`
		// Languages are the design's own names for its languages, in its order.
		Languages []siteLanguage `json:"languages"`
	}{Menus: []string{}, Icons: map[string]string{}, Languages: b.languages()}
	if b.doc.Site != nil {
		if icon, ok := strings.CutPrefix(b.doc.Site.Icon, design.AssetPrefix); ok {
			if _, has := b.src.AssetSize(icon); has {
				data.Icon = icon
			}
		}
	}
	var icons func([]design.MenuItem)
	icons = func(items []design.MenuItem) {
		for _, it := range items {
			if svg := design.IconSVG(it.Icon, ""); svg != "" {
				data.Icons[it.Icon] = svg
			}
			icons(it.Items)
		}
	}
	for _, menu := range b.doc.Menus {
		data.Menus = append(data.Menus, b.menuID(menu.ID))
		icons(menu.Items)
	}
	raw, err := marshal(data)
	if err != nil {
		return bundle, err
	}
	put("studiora.json", string(raw))
	return bundle, nil
}

func marshal(v any) ([]byte, error) {
	var out strings.Builder
	enc := json.NewEncoder(&out)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	err := enc.Encode(v)
	return []byte(out.String()), err
}

func pageTemplate(markup, class string) string {
	classes := shell
	if class != "" {
		classes += " " + class
	}
	return "{# Messages and editing tabs, for people who work on the site. #}\n{{ page.highlighted }}\n<div class=\"" + classes + "\">\n" + twig(markup) + "\n</div>\n"
}

func (b builder) themeInfo() string {
	d := b.doc
	var out strings.Builder
	description := d.Meta.Description
	if description == "" {
		description = "The look of " + b.name() + "."
	}
	if d.Meta.Author != "" {
		description += " By " + d.Meta.Author + "."
	}
	fmt.Fprintf(&out, "name: %s\ntype: theme\ndescription: %s\nversion: %s\nbase theme: false\ncore_version_requirement: '^11.4 || ^12'\n",
		yaml(b.name()), yaml(description), yaml(b.version()))
	if d.Site != nil && d.Site.Thumbnail != "" {
		if name, ok := strings.CutPrefix(d.Site.Thumbnail, design.AssetPrefix); ok {
			if _, has := b.src.AssetSize(name); has {
				fmt.Fprintf(&out, "screenshot: %s\n", yaml(d.Site.Thumbnail))
			}
		}
	}
	fmt.Fprintf(&out, "libraries:\n  - %s/global-styling\n", b.theme)
	// Drupal's text editor shows a section in the website's own look.
	out.WriteString("ckeditor5-stylesheets:\n  - css/styles.css\nregions:\n  highlighted: 'Messages and tabs'\n  content: 'Page content'\n")
	for _, part := range d.Parts {
		fmt.Fprintf(&out, "  %s: %s\n", region(part.ID), yaml(partName(part)))
	}
	return out.String()
}

func partName(p design.Part) string {
	if p.Name != "" {
		return p.Name
	}
	return p.ID
}

func (b builder) libraries(pieces static.Pieces) string {
	css, js := []string{"css/styles.css"}, []string{}
	for _, name := range slices.Sorted(mapKeys(pieces.Styles)) {
		css = append(css, "css/"+name)
	}
	for _, name := range slices.Sorted(mapKeys(pieces.Scripts)) {
		js = append(js, "js/"+name)
	}
	if b.doc.Site != nil && b.doc.Site.CustomCSS != "" {
		css = append(css, "css/custom.css")
	}
	if b.doc.Site != nil && b.doc.Site.CustomJS != "" {
		js = append(js, "js/custom.js")
	}
	var out strings.Builder
	fmt.Fprintf(&out, "global-styling:\n  version: %s\n  css:\n    theme:\n", yaml(b.version()))
	for _, name := range css {
		fmt.Fprintf(&out, "      %s: {}\n", name)
	}
	if len(js) > 0 {
		out.WriteString("  js:\n")
		for _, name := range js {
			fmt.Fprintf(&out, "    %s: { attributes: { defer: true } }\n", name)
		}
	}
	return out.String()
}

func mapKeys(m map[string]string) func(func(string) bool) {
	return func(yield func(string) bool) {
		for k := range m {
			if !yield(k) {
				return
			}
		}
	}
}

// drupalCSS dresses what only Drupal shows: tabs and messages for editors.
const drupalCSS = `.studiora-page { min-block-size: 100vh; min-block-size: 100dvh; }
.studiora-tools { font: 400 .9375rem/1.5 system-ui, sans-serif; color: #1f2328; }
.studiora-tools:has(a, [data-drupal-messages]) { padding: .75rem 1rem; background: #f6f7f9; border-block-end: 1px solid #d9dde3; }
.studiora-tools ul { display: flex; flex-wrap: wrap; gap: .25rem 1rem; margin: 0; padding: 0; list-style: none; }
.studiora-tools a { color: inherit; }
.studiora-tools a.is-active { font-weight: 600; text-decoration: none; }
.studiora-tools h2 { font: inherit; font-weight: 600; }
.page-main form:not(.studiora-form-body) > * + * { margin-block-start: 1rem; }
.page-main .form-item > label:not(.option) { display: block; margin-block-end: .3em; }
.page-main :is(.form-text, .form-email, .form-tel, .form-textarea) { box-sizing: border-box; inline-size: 100%; max-inline-size: 40rem; padding: .5em; color: inherit; font: inherit; }
`

type siteFile struct {
	Name         string            `json:"name"`
	Slogan       string            `json:"slogan"`
	Multilingual bool              `json:"multilingual"`
	Contact      bool              `json:"contact"`
	Languages    []siteLanguage    `json:"languages"`
	Templates    map[string]string `json:"templates"`
	Pages        []sitePage        `json:"pages"`
	Parts        []sitePart        `json:"parts"`
	Menus        []siteMenu        `json:"menus"`
	Files        []string          `json:"files"`
}

type siteLanguage struct {
	ID        string `json:"id"`
	Label     string `json:"label"`
	Direction string `json:"direction"`
}

type siteSection struct {
	HTML string `json:"html"`
	Code bool   `json:"code"`
}

type sitePage struct {
	ID            string        `json:"id"`
	Title         string        `json:"title"`
	Language      string        `json:"language"`
	TranslationOf string        `json:"translationOf"`
	Home          bool          `json:"home"`
	Path          string        `json:"path"`  // in the design's links
	Alias         string        `json:"alias"` // in Drupal, without the language
	Template      string        `json:"template"`
	BelongsTo     string        `json:"belongsTo"`
	SearchTitle   string        `json:"searchTitle"`
	Description   string        `json:"description"`
	ShareImage    string        `json:"shareImage"`
	NoIndex       bool          `json:"noIndex"`
	Sections      []siteSection `json:"sections"`
}

type sitePart struct {
	Name     string        `json:"name"`
	Region   string        `json:"region"`
	Sections []siteSection `json:"sections"`
}

type siteMenu struct {
	ID    string         `json:"id"`
	Name  string         `json:"name"`
	Items []siteMenuItem `json:"items"`
}

type siteMenuItem struct {
	Label       string         `json:"label"`
	Page        string         `json:"page"`
	Home        bool           `json:"home"`
	Anchor      string         `json:"anchor"`
	URL         string         `json:"url"`
	Description string         `json:"description"`
	Extra       map[string]any `json:"extra"`
	Items       []siteMenuItem `json:"items"`
}

// contentBundle is a module that turns the design's pages, menus and files
// into Drupal content when it is switched on.
func (b builder) contentBundle(pieces static.Pieces) (export.Bundle, error) {
	root := b.theme + contentSuffix
	bundle := export.Bundle{Kind: export.KindContent, Root: root, Version: b.version(), Files: map[string][]byte{}}
	if err := b.copySources(bundle.Files, "content", root); err != nil {
		return bundle, err
	}
	d := b.doc
	site := siteFile{Name: b.name(), Slogan: d.Meta.Description, Templates: map[string]string{},
		Languages: b.languages(),
		Pages:     []sitePage{}, Parts: []sitePart{}, Menus: []siteMenu{}, Files: []string{}}
	site.Multilingual = len(site.Languages) > 1 || site.Languages[0].ID != "en" || site.Languages[0].Direction == "rtl"
	for _, tpl := range d.Templates {
		name := tpl.Name
		if name == "" {
			name = tpl.ID
		}
		site.Templates[tpl.ID] = name
	}

	files := map[string]bool{}
	section := func(p static.Piece, nodes ...design.Node) siteSection {
		for _, m := range fileRe.FindAllStringSubmatch(p.HTML, -1) {
			files[html.UnescapeString(m[1])] = true
		}
		for _, name := range p.Downloads {
			files["downloads/"+name] = true
		}
		return siteSection{HTML: p.HTML, Code: anyNode(nodes, editorChanges)}
	}
	shareImage := func(p design.Page) string {
		ref := ""
		if d.Site != nil && d.Site.SEO != nil {
			ref = d.Site.SEO.ShareImage
		}
		if p.SEO != nil && p.SEO.ShareImage != "" {
			ref = p.SEO.ShareImage
		}
		name, ok := strings.CutPrefix(ref, design.AssetPrefix)
		if _, has := b.src.AssetSize(name); !ok || !has {
			return ""
		}
		files[ref] = true
		return siteRoot + ref
	}
	published := map[string]design.Page{}
	pages := slices.Clone(d.Pages)
	// A translation is added to its page, so that page comes first.
	slices.SortStableFunc(pages, func(x, y design.Page) int { return translated(x) - translated(y) })
	for _, p := range pages {
		sections, ok := pieces.Pages[p.ID]
		if !ok {
			continue
		}
		published[p.ID] = p
		route := strings.TrimSuffix(d.PageRoute(p), "/")
		language := languageID(d.PageLanguage(p))
		alias := route
		if language != site.Languages[0].ID {
			alias = strings.TrimPrefix(strings.TrimPrefix(route, strings.ToLower(d.PageLanguage(p))), "/")
		}
		tpl := p
		if primary, ok := d.Page(p.TranslationOf); ok && primary.Home && p.Template == "" {
			tpl.Home = true
		}
		out := sitePage{ID: p.ID, Title: p.Title, Language: language, TranslationOf: p.TranslationOf, Home: p.Home, Path: route, Alias: alias,
			Template: d.TemplateFor(tpl).ID, BelongsTo: p.BelongsTo, ShareImage: shareImage(p), Sections: []siteSection{}}
		if p.SEO != nil {
			out.SearchTitle, out.Description, out.NoIndex = strings.TrimSpace(p.SEO.Title), strings.TrimSpace(p.SEO.Description), p.SEO.NoIndex
		}
		for _, s := range sections {
			out.Sections = append(out.Sections, section(s.Piece, s.Node))
		}
		site.Pages = append(site.Pages, out)
	}
	for _, part := range d.Parts {
		site.Parts = append(site.Parts, sitePart{Name: partName(part), Region: region(part.ID),
			Sections: []siteSection{section(pieces.Parts[part.ID], part.Nodes...)}})
	}
	for _, menu := range d.Menus {
		site.Menus = append(site.Menus, siteMenu{ID: b.menuID(menu.ID), Name: menu.Name, Items: b.menuItems(menu.Items, published)})
	}
	site.Contact = d.Any(func(n design.Node) bool { return n.Type == design.NodeContactForm })

	for name := range files {
		dest := path.Join(root, "content", name)
		if asset, ok := strings.CutPrefix(name, design.AssetPrefix); ok {
			if _, has := b.src.AssetSize(asset); !has {
				continue
			}
			b.src.ShipAsset(&bundle, dest, asset)
		} else if !b.src.ShipDownload(&bundle, dest, strings.TrimPrefix(name, "downloads/")) {
			continue
		}
		site.Files = append(site.Files, name)
	}
	slices.Sort(site.Files)

	raw, err := marshal(site)
	if err != nil {
		return bundle, err
	}
	put := func(name, value string) { bundle.Files[path.Join(root, name)] = []byte(value) }
	put("content/site.json", string(raw))
	modules := []string{"block", "block_content", "ckeditor5", "editor", "field", "file", "filter", "menu_link_content", "menu_ui", "node", "options", "path", "text"}
	if site.Multilingual {
		modules = append(modules, "content_translation", "language")
	}
	info := fmt.Sprintf("name: %s\ntype: module\ndescription: %s\npackage: Studiora\nversion: %s\ncore_version_requirement: '^11.4 || ^12'\nconfigure: %s.update\ndependencies:\n",
		yaml(b.name()+": pages and menus"), yaml("Switch on to bring in the pages, menus and files of "+b.name()+" and use its theme."), yaml(b.version()), root)
	for _, m := range modules {
		info += "  - drupal:" + m + "\n"
	}
	put(root+".info.yml", info)
	put(root+".routing.yml", fmt.Sprintf(routing, root, strings.ReplaceAll(root, "_", "-")))
	put(root+".links.menu.yml", fmt.Sprintf(menuLink, root, yaml(b.name())))
	return bundle, nil
}

var fileRe = regexp.MustCompile(regexp.QuoteMeta(siteRoot) + `((?:assets|downloads)/[^"'\s?#,)]+)`)

// languages lists the default language first, then the others in the order of
// their pages, as the static export's language links do. A design that does not
// name its default language shows its tag.
func (b builder) languages() []siteLanguage {
	d := b.doc
	tag := d.DefaultContentLanguage()
	out := []siteLanguage{{ID: languageID(tag), Label: tag}}
	if d.Site != nil {
		out[0].Direction = d.Site.Direction
		for _, l := range d.Site.Locales {
			if strings.EqualFold(l.Tag, tag) {
				out[0].Label = l.Label
				continue
			}
			out = append(out, siteLanguage{languageID(l.Tag), l.Label, l.Direction})
		}
	}
	first := func(id string) int {
		i := slices.IndexFunc(d.Pages, func(p design.Page) bool { return languageID(d.PageLanguage(p)) == id })
		if i < 0 {
			return len(d.Pages)
		}
		return i
	}
	slices.SortStableFunc(out[1:], func(x, y siteLanguage) int { return first(x.ID) - first(y.ID) })
	return out
}

func translated(p design.Page) int {
	if p.TranslationOf != "" {
		return 1
	}
	return 0
}

func anyNode(nodes []design.Node, match func(design.Node) bool) bool {
	return slices.ContainsFunc(nodes, func(n design.Node) bool { return match(n) || anyNode(n.Children, match) })
}

func languageID(tag string) string { return strings.ToLower(tag) }

// editorChanges reports an element whose markup Drupal's text editor would
// rewrite when someone saves, so its section is edited as code.
func editorChanges(n design.Node) bool {
	switch n.Type {
	case design.NodeSlideshow, design.NodeForm, design.NodeContactForm, design.NodeChoice, design.NodeEmbed, design.NodeMap:
		return true
	}
	return false
}

func (b builder) menuItems(items []design.MenuItem, published map[string]design.Page) []siteMenuItem {
	out := []siteMenuItem{}
	for _, it := range items {
		extra := map[string]any{}
		add := func(key, value string) {
			if value != "" {
				extra[key] = value
			}
		}
		add("icon", it.Icon)
		add("image", it.PanelImage)
		add("group", it.GroupTitle)
		if p := it.Panel; p != nil {
			panel := map[string]string{"title": p.Title, "intro": p.Intro, "link": p.Link, "caption": p.Caption, "captionHref": p.CaptionURL}
			if page, ok := published[p.CaptionPage]; ok {
				panel["captionHref"] = siteRoot + strings.TrimSuffix(b.doc.PageRoute(page), "/")
			}
			extra["panel"] = panel
		}
		out = append(out, siteMenuItem{Label: it.Label, Page: it.Page, Home: published[it.Page].Home, Anchor: it.Anchor, URL: it.URL,
			Description: it.Description, Extra: extra, Items: b.menuItems(it.Items, published)})
	}
	return out
}

const routing = `%[1]s.update:
  path: '/admin/config/system/%[2]s'
  defaults:
    _form: '\Drupal\%[1]s\Form\UpdateForm'
    _title: 'Update the website'
  requirements:
    _permission: 'administer site configuration'
`

const menuLink = `%[1]s.update:
  title: %[2]s
  description: 'Bring in a newer export of this website.'
  parent: system.admin_config_system
  route_name: %[1]s.update
`
