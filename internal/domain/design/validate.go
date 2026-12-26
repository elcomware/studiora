package design

import (
	"fmt"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

// Issue is one problem found in a document, with a path users can follow
// ("part:header/0/1" for nodes, as on preview output; "tokens.colors[2]").
type Issue struct {
	Path        string `json:"path"`
	Message     string `json:"message"`
	Code        string `json:"code,omitempty"`
	Blocking    bool   `json:"blocking,omitempty"`
	Disposition string `json:"disposition,omitempty"`
}

func (i Issue) Error() string { return i.Path + ": " + i.Message }

// ValidationError carries every issue found, not just the first.
type ValidationError struct{ Issues []Issue }

func (e *ValidationError) Error() string {
	msgs := make([]string, len(e.Issues))
	for i, is := range e.Issues {
		msgs[i] = is.Error()
	}
	return "invalid design: " + strings.Join(msgs, "; ")
}

var (
	imageTextSequenceRe = regexp.MustCompile(`^[0-9a-f]{32}$`)
	slugRe              = regexp.MustCompile(`^[a-z][a-z0-9-]{0,59}$`)
	hexRe               = regexp.MustCompile(`^#[0-9a-fA-F]{6}$`)
	translucentHex      = regexp.MustCompile(`^#[0-9a-fA-F]{8}$`)
	lenRe               = regexp.MustCompile(`^(0|[0-9]+(\.[0-9]+)?(px|rem|em|%|vh|vw|ch))$`)
	cssBad              = regexp.MustCompile(`[;{}<>\\]`)
	pageRe              = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,79}$`)
	idRe                = regexp.MustCompile(`^[a-z0-9][a-z0-9_-]{0,63}$`)
	yearRe              = regexp.MustCompile(`^[12][0-9]{3}$`)
	intervalRe          = regexp.MustCompile(`^([2-9]|[12][0-9]|30)$`)
	startRe             = regexp.MustCompile(`^[1-9][0-9]{0,5}$`)
	videoRe             = regexp.MustCompile(`\.(mp4|webm|ogv)([?#].*)?$`)
	schemes             = []string{"mailto:", "tel:", "/", "#"}
)

// SafeURL reports whether u is a link every target may emit: http(s),
// mailto, tel, site-relative or a fragment. It rejects javascript: and data:.
func SafeURL(u string) bool {
	if u == "" {
		return false
	}
	raw := strings.TrimSpace(u)
	lu := strings.ToLower(raw)
	if strings.HasPrefix(lu, "http://") || strings.HasPrefix(lu, "https://") {
		parsed, err := url.Parse(raw)
		return err == nil && parsed.Hostname() != ""
	}
	for _, s := range schemes {
		if strings.HasPrefix(lu, s) {
			return !strings.HasPrefix(lu, "//")
		}
	}
	return false
}

// Validate checks the whole document and returns every issue as a
// *ValidationError, or nil. Targets may assume a valid document.
func (d Document) Validate() error {
	v := &validator{doc: d}
	v.run()
	if len(v.issues) > 0 {
		return &ValidationError{Issues: v.issues}
	}
	return nil
}

type validator struct {
	doc             Document
	issues          []Issue
	dividerStyleIDs map[string]SharedDividerStyle
	// parent is the type of the node whose children are being checked
	// ("" at the top of a scope).
	parent     NodeType
	parentGrid bool
	// anchors holds the anchors seen in each scope (page:home, part:…),
	// which must be unique there (S6b).
	anchors map[string]map[string][]*Node
	// section is the part of a page being checked.
	section *Node
	// postList counts the post-lists the node is inside (S7).
	postList  int
	listDepth int
	inForm    int // forms around the node
}

func (v *validator) add(path, format string, a ...any) {
	v.issues = append(v.issues, Issue{Path: path, Message: fmt.Sprintf(format, a...)})
}

func (v *validator) run() {
	d := v.doc
	if d.Schema < SchemaVersion || d.Schema > MaxReadableSchemaVersion {
		v.add("schema", "unsupported schema %d (this build reads up to %d)", d.Schema, MaxReadableSchemaVersion)
		return
	}
	if strings.TrimSpace(d.Meta.Name) == "" {
		v.add("meta.name", "name is required")
	}
	v.tokens()
	v.site()
	v.sharedDividerStyles()
	v.editorTray()
	v.listStyles()
	v.listStyleDefaults()
	uniq := func(kind string, ids []string, re *regexp.Regexp) {
		seen := map[string]bool{}
		for i, id := range ids {
			p := fmt.Sprintf("%s[%d]", kind, i)
			if !re.MatchString(id) {
				v.add(p, "invalid id %q", id)
			}
			if seen[id] {
				v.add(p, "duplicate id %q", id)
			}
			seen[id] = true
		}
	}
	var partIDs, tplIDs, pageIDs, pageSlugs, menuIDs []string
	for _, p := range d.Parts {
		partIDs = append(partIDs, p.ID)
	}
	for _, t := range d.Templates {
		tplIDs = append(tplIDs, t.ID)
	}
	for _, p := range d.Pages {
		pageIDs = append(pageIDs, p.ID)
		pageSlugs = append(pageSlugs, p.Slug)
	}
	for _, m := range d.Menus {
		menuIDs = append(menuIDs, m.ID)
	}
	uniq("parts", partIDs, slugRe)
	uniq("templates", tplIDs, slugRe)
	uniq("pages", pageIDs, idRe)
	uniq("pages.slug", pageSlugs, pageRe)
	uniq("menus", menuIDs, idRe)

	if _, ok := d.Template("index"); !ok {
		v.add("templates", `an "index" template is required as the fallback`)
	}
	for _, p := range d.Parts {
		if !slices.Contains([]PartArea{AreaHeader, AreaFooter, AreaGeneral, AreaSidebar, AreaBeforeHeader, AreaAfterFooter}, p.Area) {
			v.add("part:"+p.ID, "area must be header, footer, sidebar or general, before-header or after-footer")
		}
		if p.Sticky && p.Area != AreaHeader {
			v.add("part:"+p.ID, "only a header part can be sticky")
		}
		if p.Overlay && p.Area != AreaHeader {
			v.add("part:"+p.ID, "only a header part can lie over the page")
		}
		v.nodes("part:"+p.ID, p.Nodes, scopePart)
	}
	for _, t := range d.Templates {
		v.nodes("template:"+t.ID, t.Nodes, scopeTemplate)
		if n := countType(t.Nodes, NodeContent); n > 1 {
			v.add("template:"+t.ID, "a template may contain at most one content slot, found %d", n)
		}
		if sb := t.Sidebar; sb != nil {
			at := "template:" + t.ID + "/sidebar"
			if p, ok := d.Part(sb.Part); !ok || p.Area != AreaSidebar {
				v.add(at, "sidebar must name a part with area sidebar, got %q", sb.Part)
			}
			if sb.Side != "left" && sb.Side != "right" {
				v.add(at, `side must be "left" or "right"`)
			}
			if sb.Width != "" && !lenRe.MatchString(sb.Width) {
				v.add(at, "width must be a CSS length, got %q", sb.Width)
			}
			if sb.Height != "" && sb.Height != "content" && sb.Height != "full" {
				v.add(at, `height must be "content" or "full", got %q`, sb.Height)
			}
			if countType(t.Nodes, NodeContent) == 0 {
				v.add(at, "a sidebar sits beside the content slot; add a content node")
			}
		}
	}
	areas := map[string]string{}
	for _, owner := range v.areaOwners(d) {
		for _, a := range owner.areas {
			if first, dup := areas[a]; dup {
				v.add(owner.path, "area name %q is already used in %s", a, first)
			} else {
				areas[a] = owner.path
			}
		}
	}
	homes := 0
	for _, p := range d.Pages {
		if strings.TrimSpace(p.Title) == "" {
			v.add("page:"+p.ID, "title is required")
		}
		if p.Status != PageDraft && p.Status != PagePublished {
			v.add("page:"+p.ID, "status must be draft or publish")
		}
		if p.Template != "" {
			if _, ok := d.Template(p.Template); !ok {
				v.add("page:"+p.ID, "unknown template %q", p.Template)
			}
		}
		if p.Home {
			homes++
		}
		v.checkBelongsTo(p)
		v.translations("page:"+p.ID, p.Translations)
		v.pageSEO("page:"+p.ID+".seo", p.SEO)
		v.sections("page:"+p.ID, p.Nodes)
	}
	if homes > 1 {
		v.add("pages", "only one page can be the home page")
	}
	v.localizedPages()
	for _, m := range d.Menus {
		v.menuItems("menu:"+m.ID, m.Items, 1)
	}
}

func (v *validator) tokens() {
	t := v.doc.Tokens
	if t.ScrollToTopStyle != "" {
		if v.doc.Schema < ScrollToTopStyleSchemaVersion {
			v.add("tokens.scrollToTopStyle", "an authored back-to-top style requires schema %d", ScrollToTopStyleSchemaVersion)
		}
		if t.ScrollToTopStyle != "rounded-square" && t.ScrollToTopStyle != "outline" {
			v.add("tokens.scrollToTopStyle", "choose a supported back-to-top style")
		}
	}
	seen := map[string]bool{}
	for i, c := range t.Colors {
		p := fmt.Sprintf("tokens.colors[%d]", i)
		if !slugRe.MatchString(c.Slug) || seen["c"+c.Slug] {
			v.add(p, "invalid or duplicate slug %q", c.Slug)
		}
		seen["c"+c.Slug] = true
		switch {
		case hexRe.MatchString(c.Value):
		case !translucentHex.MatchString(c.Value):
			v.add(p, "colour must be #rrggbb or #rrggbbaa, got %q", c.Value)
		case c.Slug == t.Base.Background || c.Slug == t.Base.Text:
			v.add(p, "the page background and text colours must be opaque")
		case v.doc.Schema < AuthoringControlsSchemaVersion:
			v.add(p, "a colour with opacity requires schema %d", AuthoringControlsSchemaVersion)
		}
	}
	for i, f := range t.Fonts {
		p := fmt.Sprintf("tokens.fonts[%d]", i)
		if !slugRe.MatchString(f.Slug) || seen["f"+f.Slug] {
			v.add(p, "invalid or duplicate slug %q", f.Slug)
		}
		seen["f"+f.Slug] = true
		if f.Stack == "" || cssBad.MatchString(f.Stack) {
			v.add(p, "font stack must be a plain CSS font-family list")
		}
		if _, ok := FontSourceName(f.Source); f.Source != "" && !ok {
			v.add(p+".source", "choose a local WOFF2 font file")
		}
	}
	for i, s := range t.FontSizes {
		p := fmt.Sprintf("tokens.fontSizes[%d]", i)
		if !slugRe.MatchString(s.Slug) || seen["s"+s.Slug] {
			v.add(p, "invalid or duplicate slug %q", s.Slug)
		}
		seen["s"+s.Slug] = true
		if !lenRe.MatchString(s.Value) {
			v.add(p, "size must be a CSS length, got %q", s.Value)
		}
	}
	for name, w := range map[string]string{"contentWidth": t.ContentWidth, "wideWidth": t.WideWidth} {
		if !lenRe.MatchString(w) {
			v.add("tokens."+name, "must be a CSS length, got %q", w)
		}
	}
	if t.RegionGap != "" && !lenRe.MatchString(t.RegionGap) {
		v.add("tokens.regionGap", "must be a CSS length, got %q", t.RegionGap)
	}
	if _, ok := t.Color(t.Base.Background); !ok {
		v.add("tokens.base.background", "unknown colour %q", t.Base.Background)
	}
	if _, ok := t.Color(t.Base.Text); !ok {
		v.add("tokens.base.text", "unknown colour %q", t.Base.Text)
	}
	if _, ok := t.Font(t.Base.Font); !ok {
		v.add("tokens.base.font", "unknown font %q", t.Base.Font)
	}
	if hf := t.Base.HeadingFont; hf != "" {
		if _, ok := t.Font(hf); !ok {
			v.add("tokens.base.headingFont", "unknown font %q", hf)
		}
	}
	for i, sp := range t.Spacing {
		p := fmt.Sprintf("tokens.spacing[%d]", i)
		if !slugRe.MatchString(sp.Slug) || seen["p"+sp.Slug] {
			v.add(p, "invalid or duplicate slug %q", sp.Slug)
		}
		seen["p"+sp.Slug] = true
		if !lenRe.MatchString(sp.Value) {
			v.add(p, "spacing must be a CSS length, got %q", sp.Value)
		}
	}
	v.checkStyleMap("tokens.body", t.Body)
	for _, key := range sortedElementKeys(t.Elements) {
		if !slices.Contains(ElementKeys, key) {
			v.add("tokens.elements", "unknown element %q", key)
			continue
		}
		v.checkStyleMap("tokens.elements."+key, t.Elements[key])
	}
	if t.Base.LineHeight != "" && !regexp.MustCompile(`^[0-9](\.[0-9]+)?$`).MatchString(t.Base.LineHeight) {
		v.add("tokens.base.lineHeight", "must be a unitless number like 1.6")
	}
}

type scope int

const (
	scopePart scope = iota
	scopeTemplate
	scopePage
)

// Node paths are "<scope>/<index>/<index>…" where scope is part:<id>,
// template:<id> or page:<id>: the same paths targets put on preview
// output, so an issue can select the node it is about.
func (v *validator) nodes(base string, nodes []Node, sc scope) {
	for i, n := range nodes {
		v.node(fmt.Sprintf("%s/%d", base, i), n, sc)
	}
}

func (v *validator) node(path string, n Node, sc scope) {
	spec, ok := Vocabulary[n.Type]
	if !ok {
		v.add(path, "unknown node type %q", n.Type)
		return
	}
	if spec.TemplateOnly && sc != scopeTemplate {
		v.add(path, "%s can only be used in templates", n.Type)
	}
	for _, r := range spec.Required {
		if strings.TrimSpace(n.Prop(r)) == "" {
			v.add(path, "%s needs %q", n.Type, r)
		}
	}
	v.translations(path, n.Translations)
	for prop, allowed := range spec.Allowed {
		if !slices.Contains(allowed, n.Prop(prop)) {
			v.add(path, "%s: %q is not a valid %s", n.Type, n.Prop(prop), prop)
		}
	}
	if name := n.Prop("labelIcon"); name != "" {
		if !validLabelIcon(name) {
			v.add(path, "choose a built-in or imported label icon")
		} else if v.doc.Schema < LabelIconSchemaVersion {
			v.add(path, "authored label icon requires schema %d", LabelIconSchemaVersion)
		}
	} else if n.Prop("labelIconPosition") != "" {
		v.add(path, "label icon position requires a label icon")
	} else if n.Prop("labelIconGap") != "" || n.Prop("labelIconSize") != "" {
		v.add(path, "a label icon's space and size require a label icon")
	}
	v.props(path, n, spec)
	if spec.Children != "" {
		for i, c := range n.Children {
			if c.Type != spec.Children {
				v.add(fmt.Sprintf("%s/%d", path, i), "%s may only contain %s nodes", n.Type, spec.Children)
			}
		}
	}
	if spec.Parent != "" && v.parent != spec.Parent {
		v.add(path, "%s must be inside %s", n.Type, spec.Parent)
	}
	if rich := n.Prop("rich"); rich != "" {
		if tree, err := ParseInline(rich); err != nil {
			v.add(path, "%v", err)
		} else {
			if words(InlinePlain(tree)) != words(n.Prop("text")) {
				v.add(path, "text must hold the plain words of rich")
			}
			for _, c := range InlineColors(tree) {
				if _, ok := v.doc.Tokens.Color(c); !ok {
					v.add(path, "rich text uses unknown colour %q", c)
				}
			}
			EachInline(tree, func(piece Inline) {
				if _, ok := v.doc.Tokens.Font(piece.Font); piece.Font != "" && !ok {
					v.add(path, "rich text uses unknown font %q", piece.Font)
				}
				if _, ok := v.doc.Tokens.Size(piece.Size); piece.Size != "" && !ok {
					v.add(path, "rich text uses unknown text size %q", piece.Size)
				}
			})
		}
	}
	if colour := n.Prop("captionFixedBackground"); n.Type == NodeImage && colour != "" {
		if v.doc.Schema < PhotoLabelBackgroundSchemaVersion {
			v.add(path, "exact photo label colour requires schema %d", PhotoLabelBackgroundSchemaVersion)
		}
		if _, ok := n.PhotoLabelBackground(); !ok {
			v.add(path, "exact photo label colour must be #rrggbb")
		}
	}
	v.checkAuthoringControls(path, n)
	if n.HasPhotoLabelPreference() && v.doc.Schema < PhotoLabelSchemaVersion {
		v.add(path, "photo label requires schema %d", PhotoLabelSchemaVersion)
	}
	if n.WantsHorizontalSteps() && v.doc.Schema < HorizontalStepSchemaVersion {
		v.add(path, "horizontal step layout requires schema %d", HorizontalStepSchemaVersion)
	}
	if n.StepListPreference() != "" && v.doc.Schema < StepListSchemaVersion {
		v.add(path, "step style requires schema %d", StepListSchemaVersion)
	}
	if n.isDescriptionNode() && v.doc.Schema < DescriptionListSchemaVersion {
		v.add(path, "description list requires schema %d", DescriptionListSchemaVersion)
	}
	if n.Type == NodeDescriptionItem && (len(n.Children) != 1 || n.Children[0].Type != NodeParagraph) {
		v.add(path, "a description pair requires one explanation paragraph")
	}
	if (n.FeatureListWanted() || n.HasFeatureState()) && v.doc.Schema < FeatureListSchemaVersion {
		v.add(path, "feature availability requires schema %d", FeatureListSchemaVersion)
	}
	if n.Type == NodeListItem && n.Prop("itemMarker") != "" && v.doc.Schema < ListItemMarkerSchemaVersion {
		v.add(path, "item marker requires schema %d", ListItemMarkerSchemaVersion)
	}
	if details, ok := n.ListItemDetails(); ok {
		v.listItemDetails(path, details)
	}
	if n.hasVisitorListMetadata() {
		v.visitorMetadata(path, n)
	}
	switch n.Type {
	case NodeGroup:
		v.grid(path, n)
		v.adaptiveGrid(path, n)
		if n.Prop("galleryLayout") != "" {
			category, _ := n.SectionLayout()
			if category != "gallery" {
				v.add(path, "galleryLayout belongs only to a configured gallery section")
			}
		}
		if raw := n.Prop("pricingData"); raw != "" {
			cat, _ := n.SectionLayout()
			if cat != "pricing" {
				v.add(path, "pricingData belongs only to a configured pricing section")
			} else if _, err := ParsePricingComparison(raw); err != nil {
				v.add(path, "%v", err)
			}
		}
		for _, key := range []string{"imageTextTreatment", "imageTextOpacity", "imageTextSide", "imageTextFocal", "imageTextBleed"} {
			if n.Prop(key) != "" && n.Prop("imageTextLayout") == "" {
				v.add(path, "%s belongs only to an image and text group", key)
			}
		}
		if sequence := n.Prop("imageTextSequence"); sequence != "" && !imageTextSequenceRe.MatchString(sequence) {
			v.add(path, "imageTextSequence must be 32 lowercase hex digits")
		}
		if share := n.Prop("imageTextShare"); share != "" && !ValidImageTextShare(share) {
			v.add(path, "imageTextShare must be a whole number from 30 to 70, got %q", share)
		}
	case NodePublishedPageList:
		if v.doc.Schema < PublishedPageListSchemaVersion {
			v.add(path, "published page list requires schema %d", PublishedPageListSchemaVersion)
		}
		if sc != scopePage || !strings.HasPrefix(path, "page:") {
			v.add(path, "published page list is allowed only in page content")
		}
		if _, err := n.publishedPageListConfig(); err != nil {
			v.add(path, "%v", err)
		}
	case NodePart:
		if _, ok := v.doc.Part(n.Prop("ref")); !ok {
			v.add(path, "unknown part %q", n.Prop("ref"))
		}
	case NodeMenu:
		if _, ok := v.doc.Menu(n.Prop("menu")); !ok {
			v.add(path, "unknown menu %q", n.Prop("menu"))
		} else if n.ResourceMenu() {
			if v.doc.Schema < ResourceMenuSchemaVersion {
				v.add(path, "resource menu requires schema %d", ResourceMenuSchemaVersion)
			}
			if _, err := ProjectResourceMenu(v.doc, n.Prop("menu")); err != nil {
				v.add(path, "%v", err)
			}
		}
	case NodeButton:
		v.link(path, n.Prop("page"), n.Prop("url"))
		if _, err := n.DownloadSelection(); err != nil {
			v.add(path, "%v", err)
		} else if n.Prop("download") != "" && (n.Prop("page") != "" || n.Prop("url") != "") {
			v.add(path, "link to a page, a URL or a download, not several")
		}
	case NodeImage:
		if src := n.Prop("src"); !MissingMedia(src) && !SafeURL(src) && !strings.HasPrefix(src, "assets/") {
			v.add(path, "image src must be a safe URL or a file under assets/")
		}
	case NodeDownloadList:
		if v.doc.Schema < DownloadListSchemaVersion {
			v.add(path, "download list requires schema %d", DownloadListSchemaVersion)
		}
		if _, err := n.DownloadSelection(); err != nil {
			v.add(path, "%v", err)
		} else if n.needsPDFDownloadSchema() && v.doc.Schema < PDFDownloadSchemaVersion {
			v.add(path, "PDF download requires schema %d", PDFDownloadSchemaVersion)
		}
		if _, err := n.DownloadLabels(); err != nil {
			v.add(path, "%v", err)
		}
	case NodeList:
		if color := n.Prop("markerColor"); color != "" {
			if _, ok := v.doc.Tokens.Color(color); !ok {
				v.add(path, "markerColor must be a site palette token")
			}
		}
		if v.listDepth >= MaxListLevels {
			v.add(path, "lists may only nest six levels")
		}
		if st := n.Prop("start"); st != "" && !startRe.MatchString(st) {
			v.add(path, "start must be a whole number from 1, got %q", st)
		}
	case NodeSiteLogo:
		if src := n.Prop("src"); !MissingMedia(src) && !SafeURL(src) && !strings.HasPrefix(src, "assets/") {
			v.add(path, "logo src must be a safe URL or a file under assets/")
		}
	case NodeSiteTagline:
		if strings.TrimSpace(v.doc.Meta.Description) == "" {
			v.add(path, "the site has no tagline: set meta.description")
		}
	case NodeSocialLink:
		if u := n.Prop("url"); !MissingMedia(u) {
			if !SafeURL(u) {
				v.add(path, "unsafe URL %q", u)
			} else if (n.Prop("service") == "mail") != strings.HasPrefix(u, "mailto:") {
				v.add(path, `the mail service takes a "mailto:" address, and only it does`)
			}
		}
	case NodeVideo:
		for _, k := range []string{"src", "poster"} {
			if u := n.Prop(k); u != "" && !(k == "src" && MissingMedia(u)) && !SafeURL(u) && !strings.HasPrefix(u, AssetPrefix) {
				v.add(path, "video %s must be a safe URL or a file under assets/", k)
			}
		}
		if src := strings.ToLower(n.Prop("src")); !MissingMedia(src) && !videoRe.MatchString(src) {
			v.add(path, "video src must be an .mp4, .webm or .ogv file; use a link for YouTube and similar")
		}
	case NodeSpacer:
		for _, prop := range []string{"dividerSpace", "dividerSpaceTablet", "dividerSpaceMobile"} {
			if value := n.Prop(prop); value != "" {
				if n.Prop("dividerSpecimen") != "true" {
					v.add(path, "%s requires a Divider gallery spacer", prop)
				} else if reason := v.doc.Tokens.checkStyle(prop, StyleProp{Kind: KindSpacing}, value); reason != "" {
					v.add(path, "%s", reason)
				}
			}
		}
	case NodeSeparator:
		v.checkDivider(path, n)
	case NodeIcon:
		if name := n.Prop("name"); name != "" {
			if _, ok := Icons[name]; !ok && !LocalIcon(name) {
				v.add(path, "unknown icon %q (one of: %s)", name, strings.Join(IconNames(), ", "))
			}
		}
	case NodeSlideshow:
		if n.HasSlideshowNavigation() && v.doc.Schema < SlideshowNavigationSchemaVersion {
			v.add(path, "authored slideshow navigation requires schema %d", SlideshowNavigationSchemaVersion)
		}
		if len(n.Children) == 0 {
			v.add(path, "a slideshow needs at least one slide")
		}
		if iv := n.Prop("interval"); iv != "" && !intervalRe.MatchString(iv) {
			v.add(path, "interval must be 2 to 30 seconds, got %q", iv)
		}
	case NodeTabs:
		if len(n.Children) == 0 {
			v.add(path, "tabs need at least one tab")
		}
	case NodeArea:
		if sc == scopePage {
			v.add(path, "areas belong in templates and parts, not pages")
		}
		if name := n.Prop("name"); name != "" && !slugRe.MatchString(name) {
			v.add(path, "area name must be a slug like sidebar-ads, got %q", name)
		}
	case NodeMap:
		// The negated ranges also refuse NaN, which compares false with any bound.
		if lat, err := strconv.ParseFloat(n.Prop("lat"), 64); n.Prop("lat") != "" && (err != nil || !(lat >= -90 && lat <= 90)) {
			v.add(path, "lat must be a latitude from -90 to 90, got %q", n.Prop("lat"))
		}
		if lng, err := strconv.ParseFloat(n.Prop("lng"), 64); n.Prop("lng") != "" && (err != nil || !(lng >= -180 && lng <= 180)) {
			v.add(path, "lng must be a longitude from -180 to 180, got %q", n.Prop("lng"))
		}
		if z := n.Prop("zoom"); z != "" {
			if zi, err := strconv.Atoi(z); err != nil || zi < 1 || zi > 19 {
				v.add(path, "zoom must be a whole number from 1 to 19, got %q", z)
			}
		}
	case NodeEmbed:
		if id := n.Prop("video"); id != "" {
			if re, ok := embedIDs[n.Prop("provider")]; ok && !re.MatchString(id) {
				v.add(path, "video must be a %s video ID (not a link), got %q", n.Prop("provider"), id)
			}
		}
		if st := n.Prop("start"); st != "" && !startSecRe.MatchString(st) {
			v.add(path, "start must be whole seconds, got %q", st)
		}
	case NodePostList:
		if c := n.Prop("count"); c != "" {
			if ci, err := strconv.Atoi(c); err != nil || ci < 1 || ci > 50 {
				v.add(path, "count must be a whole number from 1 to 50, got %q", c)
			}
		}
		if v.postList > 0 {
			v.add(path, "a post-list cannot be inside another post-list")
		}
	case NodePostExcerpt:
		if w := n.Prop("words"); w != "" {
			if wi, err := strconv.Atoi(w); err != nil || wi < 10 || wi > 100 {
				v.add(path, "words must be a whole number from 10 to 100, got %q", w)
			}
		}
	case NodeContactForm:
		for _, field := range []string{"nameLabel", "emailLabel", "messageLabel", "submitLabel"} {
			label := n.Prop(field)
			if label == "" {
				continue // an omitted label takes the target's default
			}
			if strings.TrimSpace(label) == "" || strings.ContainsFunc(label, unicode.IsControl) ||
				strings.ContainsAny(label, "\u2028\u2029") || utf8.RuneCountInString(label) > 80 {
				v.add(path, "%s must be a single line of at most 80 characters", field)
			}
		}
		if ref := n.Prop("privacyPage"); ref != "" {
			if _, ok := v.doc.Page(ref); !ok {
				v.add(path, "unknown privacy page %q", ref)
			}
		}
	case NodeBreadcrumbs:
		if sc == scopePage {
			v.add(path, "breadcrumbs belong in templates and parts, not pages")
		}
	case NodeCopyright:
		if from := n.Prop("from"); from != "" && !yearRe.MatchString(from) {
			v.add(path, "from must be a year like 2019, got %q", from)
		}
	}
	if slices.Contains(PostFields, n.Type) && v.postList == 0 && !strings.HasPrefix(path, "template:single/") {
		v.add(path, "%s goes inside a post-list, or in the single template", n.Type)
	}
	if a := n.Prop("anchor"); a != "" {
		scope, _, _ := strings.Cut(path, "/")
		if !slugRe.MatchString(a) {
			v.add(path, "anchor must be a slug like opening-hours, got %q", a)
		} else if slices.ContainsFunc(v.anchors[scope][a], func(n *Node) bool { return meet(n, v.section) }) {
			v.add(path, "anchor %q is already used in %s", a, scope)
		} else {
			if v.anchors == nil {
				v.anchors = map[string]map[string][]*Node{}
			}
			if v.anchors[scope] == nil {
				v.anchors[scope] = map[string][]*Node{}
			}
			v.anchors[scope][a] = append(v.anchors[scope][a], v.section)
		}
	}
	if len(n.Children) > 0 && !spec.Container {
		v.add(path, "%s cannot have children", n.Type)
	}
	outer, outerGrid := v.parent, v.parentGrid
	v.parent = n.Type
	_, _, v.parentGrid = n.GridSize()
	if n.Type == NodePostList {
		v.postList++
	}
	if n.Type == NodeList {
		v.listDepth++
	}
	if n.Type == NodeForm {
		v.inForm++
	}
	for i, c := range n.Children {
		v.node(fmt.Sprintf("%s/%d", path, i), c, sc)
	}
	if n.Type == NodePostList {
		v.postList--
	}
	if n.Type == NodeList {
		v.listDepth--
	}
	if n.Type == NodeForm {
		v.inForm--
	}
	v.parent, v.parentGrid = outer, outerGrid
}

// props checks every property: content props the type accepts, style
// props by kind, device suffixes on the props that take them. Unknown
// properties are refused.
func (v *validator) props(path string, n Node, spec Spec) {
	if n.Type == NodeGroup && n.Prop("faqMode") != "" {
		if category, _ := n.SectionLayout(); category != "faq" {
			v.add(path, "faqMode requires an FAQ section")
		}
	}
	for _, k := range SortedKeys(n.Props) {
		val := n.Props[k]
		base, dev := SplitProp(k)
		if dev != "" && !KnownDevice(dev) {
			v.add(path, "unknown device %q in %q", dev, k)
			continue
		}
		if sp, ok := StyleProps[base]; ok {
			if slices.Contains(WholeProps, base) {
				if dev != "" {
					v.add(path, "%q cannot differ per device", base)
					continue
				}
				if !spec.Container {
					v.add(path, "%s goes on a container (a part's group, a group, a slide), not a %s", base, n.Type)
					continue
				}
			}
			if val != "" {
				if ImageFrameProp(base) && n.Type != NodeImage {
					v.add(path, "%s goes on an image, not a %s", base, n.Type)
					continue
				}
				if SlideshowStyleProp(base) && n.Type != NodeSlideshow {
					v.add(path, "%s goes on a slideshow, not a %s", base, n.Type)
					continue
				}
				if base == "textureOpacity" && v.doc.Schema < TextureOpacitySchemaVersion {
					v.add(path, "texture opacity requires schema %d", TextureOpacitySchemaVersion)
				}
				if msg := v.doc.Tokens.checkStyle(base, sp, val); msg != "" {
					v.add(path, "%s", msg)
				}
			}
			continue
		}
		if base == "alignSelf" {
			if !slices.Contains(ItemAlignmentTypes, n.Type) {
				v.add(path, "%s has no property %q", n.Type, k)
			} else if val != "auto" && !slices.Contains(alignItemsValues, val) {
				v.add(path, "%s: %q is not a valid %s", n.Type, val, k)
			}
			continue
		}
		if !slices.Contains(spec.Props, base) && !slices.Contains(CommonProps, base) {
			v.add(path, "%s has no property %q", n.Type, k)
			continue
		}
		if dev != "" {
			if !slices.Contains(ResponsiveContentProps, base) {
				v.add(path, "%q cannot differ per device", base)
				continue
			}
			if allowed, ok := spec.Allowed[base]; ok && !slices.Contains(allowed, val) {
				v.add(path, "%s: %q is not a valid %s", n.Type, val, k)
			}
		}
		if base == "gap" || base == "itemGap" || base == "labelIconGap" || base == "labelIconSize" || base == "height" || base == "width" || (base == "size" && n.Type == NodeIcon) {
			if val != "" && !lenRe.MatchString(val) {
				v.add(path, "%s must be a CSS length, got %q", base, val)
			}
		}
	}
}

// Embed IDs (S6b): an ID, never a link, so a target builds the address.
var (
	embedIDs = map[string]*regexp.Regexp{
		"youtube": regexp.MustCompile(`^[A-Za-z0-9_-]{11}$`),
		"vimeo":   regexp.MustCompile(`^[0-9]{6,12}$`),
	}
	startSecRe = regexp.MustCompile(`^[0-9]{1,5}$`)
)

// Site settings limits (S5).
var (
	langRe      = regexp.MustCompile(`^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$`)
	iconRe      = regexp.MustCompile(`^assets/[^"'()\\<>\s]+\.(png|svg|ico)$`)
	thumbRe     = regexp.MustCompile(`^assets/[^"'()\\<>\s]+\.(png|jpe?g)$`)
	scriptEnd   = regexp.MustCompile(`(?i)</script`)
	MaxSiteCode = 64 << 10 // bytes of custom CSS, and of custom JavaScript
)

func (v *validator) site() {
	s := v.doc.Site
	if s == nil {
		return
	}
	v.siteSEO(s.SEO)
	v.storefront(s.Storefront)
	if s.Scrollbar != nil {
		if v.doc.Schema < SiteScrollbarSchemaVersion {
			v.add("site.scrollbar", "scrollbar colours require schema %d", SiteScrollbarSchemaVersion)
		}
		for _, entry := range []struct{ name, value string }{{"thumb", s.Scrollbar.Thumb}, {"track", s.Scrollbar.Track}} {
			if entry.value == "" {
				continue
			}
			found := false
			for _, c := range v.doc.Tokens.Colors {
				if c.Slug == entry.value {
					found = true
					break
				}
			}
			if !found {
				v.add("site.scrollbar."+entry.name, "choose a colour from the site palette")
			}
		}
	}
	if s.Language != "" && !langRe.MatchString(s.Language) {
		v.add("site.language", "language must be a tag like en or fr-CA, got %q", s.Language)
	}
	if s.Direction != "" && s.Direction != "ltr" && s.Direction != "rtl" {
		v.add("site.direction", `direction must be "ltr" or "rtl", got %q`, s.Direction)
	}
	if s.Icon != "" && !iconRe.MatchString(strings.ToLower(s.Icon)) {
		v.add("site.icon", "the site icon must be a PNG, SVG or ICO file under assets/")
	}
	if s.Thumbnail != "" && !thumbRe.MatchString(strings.ToLower(s.Thumbnail)) {
		v.add("site.thumbnail", "the thumbnail must be a PNG or JPEG file under assets/")
	}
	if len(s.CustomCSS) > MaxSiteCode {
		v.add("site.customCss", "custom CSS is limited to %d KiB", MaxSiteCode>>10)
	}
	if strings.Contains(s.CustomCSS, "</") {
		v.add("site.customCss", `custom CSS must not contain "</"`)
	}
	if len(s.CustomJS) > MaxSiteCode {
		v.add("site.customJs", "custom JavaScript is limited to %d KiB", MaxSiteCode>>10)
	}
	if scriptEnd.MatchString(s.CustomJS) {
		v.add("site.customJs", `custom JavaScript must not contain "</script"`)
	}
}

func (v *validator) link(path, page, url string) {
	switch {
	case page != "" && url != "":
		v.add(path, "link to a page or a URL, not both")
	case page != "":
		if _, ok := v.doc.Page(page); !ok {
			v.add(path, "unknown page %q", page)
		}
	case url != "":
		if !SafeURL(url) {
			v.add(path, "unsafe URL %q", url)
		}
	}
}

func (v *validator) menuItems(path string, items []MenuItem, depth int) {
	if len(items) == 0 {
		return
	}
	if depth > 3 {
		v.add(path, "menus nest at most 3 levels")
		return
	}
	for i, it := range items {
		p := fmt.Sprintf("%s/%d", path, i)
		v.translations(p, it.Translations)
		if strings.TrimSpace(it.Label) == "" {
			v.add(p, "label is required")
		}
		if it.Page == "" && it.URL == "" {
			v.add(p, "link to a page or a URL")
		}
		v.link(p, it.Page, it.URL)
		if it.Anchor != "" {
			if it.Page == "" || it.URL != "" {
				v.add(p, "a section anchor requires a page destination")
			}
			if !slugRe.MatchString(it.Anchor) {
				v.add(p, "section anchor must be a slug like opening-hours")
			}
		}
		if _, builtIn := Icons[it.Icon]; it.Icon != "" && !builtIn && !(LocalIcon(it.Icon) && !strings.Contains(it.Icon, "..")) {
			v.add(p+"/icon", "choose a built-in or imported icon")
		}
		if it.PanelImage != "" && !MenuPanelImage(it.PanelImage) {
			v.add(p+"/panelImage", "choose a local raster image")
		}
		v.menuItemPanel(p, it)
		v.menuItems(p, it.Items, depth+1)
	}
}

func countType(nodes []Node, t NodeType) int {
	n := 0
	for _, x := range nodes {
		if x.Type == t {
			n++
		}
		n += countType(x.Children, t)
	}
	return n
}

func sortedElementKeys(m map[string]map[string]string) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	slices.Sort(keys)
	return keys
}

// words collapses white space, so rich and plain text compare by words.
func words(s string) string { return strings.Join(strings.Fields(s), " ") }

type areaOwner struct {
	path  string
	areas []string
}

// areaOwners lists the area names in each part and template: area names
// identify CMS regions, so they must be unique in the design.
func (v *validator) areaOwners(d Document) []areaOwner {
	var names func([]Node) []string
	names = func(ns []Node) []string {
		var out []string
		for _, n := range ns {
			if n.Type == NodeArea && n.Prop("name") != "" {
				out = append(out, n.Prop("name"))
			}
			out = append(out, names(n.Children)...)
		}
		return out
	}
	var out []areaOwner
	for _, p := range d.Parts {
		out = append(out, areaOwner{"part:" + p.ID, names(p.Nodes)})
	}
	for _, t := range d.Templates {
		out = append(out, areaOwner{"template:" + t.ID, names(t.Nodes)})
	}
	return out
}
