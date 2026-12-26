// Package design is Studiora's CMS-neutral description of a site or theme:
// design tokens, reusable parts (header, footer), templates, pages and menus,
// built from a small vocabulary of nodes.
//
// It is the single source of truth for site and theme projects. Studio edits
// it; target adapters (WordPress, static HTML, later Drupal, Joomla, …)
// compile it. Nothing here knows about any CMS. A feature belongs in this
// package only if every target can express it, or if a target can report it
// as unsupported through its compatibility check.
package design

import (
	"fmt"
	"slices"
)

// SchemaVersion is the document format for ordinary projects.
const SchemaVersion = 1

// Document is the content of design/site.json.
type Document struct {
	Schema int `json:"schema"`
	// Revision increases on every save. A save based on an older revision
	// is refused, so two editors can never silently overwrite each other.
	Revision  int        `json:"revision"`
	Meta      Meta       `json:"meta"`
	Tokens    Tokens     `json:"tokens"`
	Parts     []Part     `json:"parts"`
	Templates []Template `json:"templates"`
	Pages     []Page     `json:"pages"`
	Menus     []Menu     `json:"menus"`
	// Site holds website-wide settings (S5). Optional.
	Site *Site `json:"site,omitempty"`
	// EditorTray stays in Studio saves and private history only.
	EditorTray []HeldSectionContent `json:"editorTray,omitempty"`
	// ListStyles are project-private editor appearance snapshots.
	ListStyles []SavedListStyle `json:"listStyles,omitempty"`
	// DividerStyles are private project-local styles for linked line rules.
	DividerStyles []SharedDividerStyle `json:"dividerStyles,omitempty"`
	// ListStyleDefaults are explicit editor preferences for newly made lists.
	ListStyleDefaults *ListStyleDefaults `json:"listStyleDefaults,omitempty"`
	// origins maps the copies EachLanguage made to what they were made from.
	origins map[string]string
	// languageStyles keeps LanguageStyles when WithoutPageLanguages takes the
	// languages themselves away.
	languageStyles []ContentLocale
	// held keeps HeldLanguages in the same way.
	held []string
	// shown lists, for a page that left sections out, which of its sections
	// the remaining ones were.
	shown map[string][]int
}

// Site holds website-wide settings every target applies (S5, atlas
// General › Website Preferences, Favicons, Theme Thumbnail, CSS,
// JavaScript). Every field is optional.
type Site struct {
	// Language is the site's language as a BCP 47 tag ("en", "fr-CA").
	Language string `json:"language,omitempty"`
	// Locales are the optional additional authored public languages.
	Locales []ContentLocale `json:"locales,omitempty"`
	// Direction is "ltr" (the default) or "rtl".
	Direction string `json:"direction,omitempty"`
	// Icon is the favicon: a PNG, SVG or ICO under assets/.
	Icon string `json:"icon,omitempty"`
	// Thumbnail is the theme's preview picture where the CMS shows one
	// (a PNG or JPEG under assets/).
	Thumbnail string `json:"thumbnail,omitempty"`
	// CustomCSS is added after the generated styles, on every page.
	CustomCSS string `json:"customCss,omitempty"`
	// CustomJS is loaded on every page of the exported site (never on the
	// canvas, which runs no script).
	CustomJS   string             `json:"customJs,omitempty"`
	SEO        *SiteSEO           `json:"seo,omitempty"`
	Storefront *StorefrontLayouts `json:"storefront,omitempty"`
	Scrollbar  *SiteScrollbar     `json:"scrollbar,omitempty"`
}

// Meta describes the design as a product (theme name, version).
type Meta struct {
	Name        string `json:"name"`
	Version     string `json:"version"`
	Description string `json:"description"`
	Author      string `json:"author"`
}

// Tokens are the design system every target turns into its own styling
// (theme.json, CSS custom properties, Twig variables, …).
type Tokens struct {
	Colors       []Color `json:"colors"`
	Fonts        []Font  `json:"fonts"`
	FontSizes    []Size  `json:"fontSizes"`
	ContentWidth string  `json:"contentWidth"`
	WideWidth    string  `json:"wideWidth"`
	Base         Base    `json:"base"`
	// RegionGap is the space between header, page and footer; the block gap
	// when empty. Optional (schema 28).
	RegionGap string `json:"regionGap,omitempty"`
	// Spacing is the spacing scale; box props (padding, margin, radius)
	// may use its slugs. Optional (S1).
	Spacing []Size `json:"spacing,omitempty"`
	// Body styles the page itself (background image, …) with style
	// properties. Base background and text stay in Base. Optional (S1).
	Body map[string]string `json:"body,omitempty"`
	// ScrollToTop adds a "back to top" button to every page. Optional (R2).
	ScrollToTop bool `json:"scrollToTop,omitempty"`
	// ScrollToTopStyle changes the enabled button; empty preserves the classic circle.
	ScrollToTopStyle string `json:"scrollToTopStyle,omitempty"`
	// Elements override the default look of elements (keys: ElementKeys)
	// with style properties. Optional (S1).
	Elements map[string]map[string]string `json:"elements,omitempty"`
}

type Color struct {
	Slug  string `json:"slug"`
	Name  string `json:"name"`
	Value string `json:"value"` // #rrggbb
}

type Font struct {
	Slug   string `json:"slug"`
	Name   string `json:"name"`
	Stack  string `json:"stack"`            // CSS font-family fallback list
	Source string `json:"source,omitempty"` // optional local WOFF2 file
}

type Size struct {
	Slug  string `json:"slug"`
	Name  string `json:"name"`
	Value string `json:"value"` // CSS length, e.g. 1rem
}

// Base is the page-level style: references into the token lists.
type Base struct {
	Background string `json:"background"` // color slug
	Text       string `json:"text"`       // color slug
	Font       string `json:"font"`       // font slug
	// HeadingFont is optional; headings use Font when empty.
	HeadingFont string `json:"headingFont,omitempty"`
	LineHeight  string `json:"lineHeight"`
}

// PartArea says where a part is used.
type PartArea string

const (
	AreaHeader       PartArea = "header"
	AreaFooter       PartArea = "footer"
	AreaGeneral      PartArea = "general"
	AreaSidebar      PartArea = "sidebar" // S4: shown beside a template's content
	AreaBeforeHeader PartArea = "before-header"
	AreaAfterFooter  PartArea = "after-footer"
)

// Part is a reusable region, such as a header, sidebar, or site strip.
type Part struct {
	ID    string   `json:"id"`
	Name  string   `json:"name"`
	Area  PartArea `json:"area"`
	Nodes []Node   `json:"nodes"`
	// Sticky keeps a header part at the top of the window while the page
	// scrolls. Header parts only (S2).
	Sticky bool `json:"sticky,omitempty"`
	// Overlay lays a header part over the top of what follows it (a
	// slideshow or a hero), with no background of its own unless styled.
	// Header parts only (S5).
	Overlay bool `json:"overlay,omitempty"`
}

// Template lays out a kind of page. Known IDs: "index" (fallback, required),
// "page" (ordinary pages), "front-page" (the home page).
type Template struct {
	ID    string `json:"id"`
	Name  string `json:"name"`
	Nodes []Node `json:"nodes"`
	// Sidebar puts a sidebar part beside the template's content slot (S4).
	Sidebar *TemplateSidebar `json:"sidebar,omitempty"`
}

// TemplateSidebar places a sidebar part next to the page content.
type TemplateSidebar struct {
	Part  string `json:"part"`            // ID of a part with area "sidebar"
	Side  string `json:"side"`            // "left" or "right"
	Width string `json:"width,omitempty"` // CSS length; targets default to 30%
	// Height is "content" (the default: as tall as the content column) or
	// "full" (at least the window's height) (S5).
	Height string `json:"height,omitempty"`
}

// PageStatus is draft or published.
type PageStatus string

const (
	PageDraft     PageStatus = "draft"
	PagePublished PageStatus = "publish"
)

// Page is site content. Theme projects may keep pages for previewing; only
// site projects export them.
type Page struct {
	ID       string     `json:"id"`
	Slug     string     `json:"slug"`
	Title    string     `json:"title"`
	Status   PageStatus `json:"status"`
	Template string     `json:"template,omitempty"` // default "page"; home uses "front-page" when present
	Home     bool       `json:"home,omitempty"`
	// Language defaults to the project's primary public language.
	Language string `json:"language,omitempty"`
	// TranslationOf links to the corresponding primary-language page ID.
	TranslationOf string `json:"translationOf,omitempty"`
	// BelongsTo is the page whose menu item stands for this page, for pages
	// that no menu links to, such as one project under Projects.
	BelongsTo string   `json:"belongsTo,omitempty"`
	SEO       *PageSEO `json:"seo,omitempty"`
	// Translations say this page in the languages it holds (schema 29).
	Translations Translations `json:"translations,omitempty"`
	// Address replaces Slug in the public path of a page made by EachLanguage.
	Address string `json:"-"`
	Nodes   []Node `json:"nodes"`
}

// Menu is a navigation menu.
type Menu struct {
	ID    string     `json:"id"`
	Name  string     `json:"name"`
	Items []MenuItem `json:"items"`
}

// MenuItem links to a page (by ID), optionally to one of its anchors, or a URL.
type MenuItem struct {
	Label  string `json:"label"`
	Page   string `json:"page,omitempty"`
	Anchor string `json:"anchor,omitempty"`
	URL    string `json:"url,omitempty"`
	// Visual enhancements are optional and never replace the link label.
	Icon       string `json:"icon,omitempty"`
	PanelImage string `json:"panelImage,omitempty"`
	// Description is a short line under the link inside a submenu.
	Description string `json:"description,omitempty"`
	// GroupTitle starts a named column in a Mega panel with this link.
	GroupTitle string     `json:"groupTitle,omitempty"`
	Panel      *MenuPanel `json:"panel,omitempty"`
	Items      []MenuItem `json:"items,omitempty"`
	// Translations say the item in the languages of its page (schema 29).
	Translations Translations `json:"translations,omitempty"`
}

// InSubmenu reports whether the item's own submenu already leads to its page
// or address. Where a click on the label opens the submenu, any other item
// needs its link repeated inside.
func (it MenuItem) InSubmenu() bool {
	return slices.ContainsFunc(it.Items, func(sub MenuItem) bool { return sub.Page == it.Page && sub.URL == it.URL })
}

// Node is one element of a layout. Props are strings so the document stays
// trivially serialisable and diffable; each node type documents its props in
// Vocabulary.
type Node struct {
	Type     NodeType          `json:"type"`
	Props    map[string]string `json:"props,omitempty"`
	Children []Node            `json:"children,omitempty"`
	// Translations hold the words of the element in other languages (schema
	// 29); its look, place and children are shared by all of them.
	Translations Translations `json:"translations,omitempty"`
	// Languages show a section of a page only in these languages (schema 30):
	// their tags, and InOriginal for the page's own. None is every language.
	Languages []string `json:"languages,omitempty"`
}

// CheckReadableSchema protects future fields before an older build can rewrite
// the typed document. Older formats still follow their normal upgrade path.
func (d Document) CheckReadableSchema() error {
	if d.Schema > MaxReadableSchemaVersion {
		return fmt.Errorf("this design was written by a newer Studiora (schema %d)", d.Schema)
	}
	return nil
}

// Prop returns a prop value or "".
func (n Node) Prop(k string) string { return n.Props[k] }

// Home returns the home page, or the first page, or false.
func (d Document) Home() (Page, bool) {
	for _, p := range d.Pages {
		if p.Home {
			return p, true
		}
	}
	if len(d.Pages) > 0 {
		return d.Pages[0], true
	}
	return Page{}, false
}

// Template returns a template by ID.
func (d Document) Template(id string) (Template, bool) {
	for _, t := range d.Templates {
		if t.ID == id {
			return t, true
		}
	}
	return Template{}, false
}

// TemplateFor picks the template a page renders with: its own, then
// front-page for the home page, then page, then index.
func (d Document) TemplateFor(p Page) Template {
	try := []string{p.Template}
	if p.Home {
		try = append(try, "front-page")
	}
	for _, id := range append(try, "page", "index") {
		if t, ok := d.Template(id); ok && id != "" {
			return t
		}
	}
	return Template{}
}

// Part returns a part by ID.
func (d Document) Part(id string) (Part, bool) {
	for _, p := range d.Parts {
		if p.ID == id {
			return p, true
		}
	}
	return Part{}, false
}

// Menu returns a menu by ID.
func (d Document) Menu(id string) (Menu, bool) {
	for _, m := range d.Menus {
		if m.ID == id {
			return m, true
		}
	}
	return Menu{}, false
}

// Page returns a page by ID.
func (d Document) Page(id string) (Page, bool) {
	for _, p := range d.Pages {
		if p.ID == id {
			return p, true
		}
	}
	return Page{}, false
}

// Color returns a colour token by slug.
func (t Tokens) Color(slug string) (Color, bool) {
	for _, c := range t.Colors {
		if c.Slug == slug {
			return c, true
		}
	}
	return Color{}, false
}

// Font returns a font token by slug.
// Size returns the font size with slug.
func (t Tokens) Size(slug string) (Size, bool) {
	for _, s := range t.FontSizes {
		if s.Slug == slug {
			return s, true
		}
	}
	return Size{}, false
}

func (t Tokens) Font(slug string) (Font, bool) {
	for _, f := range t.Fonts {
		if f.Slug == slug {
			return f, true
		}
	}
	return Font{}, false
}
