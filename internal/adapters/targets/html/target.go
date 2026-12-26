// Package html is the static HTML target: it renders a design into a
// self-contained site (one folder per page, a stylesheet from the tokens,
// the design's assets). It needs no server and no CMS.
//
// The same renderer feeds the Studio canvas: with Source.Preview set, every
// rendered node carries data-studiora="<scope>/<index>/<index>…" so a click
// in the canvas can select the node it came from, and draft pages are
// included.
package html

import (
	"fmt"
	"html"
	"path"
	"strings"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/choice"
	"studiora/internal/adapters/targets/consent"
	"studiora/internal/adapters/targets/form"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/adapters/targets/totop"
	"studiora/internal/adapters/targets/visitorlist"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// ID is the target id.
const ID = "html"

// Stylesheet is the generated stylesheet's path inside the bundle.
const Stylesheet = "studiora.css"

// Target implements ports.Target.
type Target struct{}

var _ ports.Target = Target{}

func (Target) Info() ports.TargetInfo {
	return ports.TargetInfo{
		ID: ID, Name: "Static HTML", Status: ports.TargetAvailable,
		Capabilities: capabilities(),
		Description:  "A finished website in plain HTML and CSS. Upload it to any web hosting; it needs no CMS.",
		Kinds:        []project.Kind{project.KindSite, project.KindTheme},
	}
}

// Compatibility reports what a static export leaves out.
func (Target) Compatibility(src ports.Source) []design.Issue {
	if src.Design == nil {
		return nil
	}
	out := append((Target{}).Info().UnsupportedSettings(src.Design), src.Design.UnfinishedContent()...)
	out = append(out, draftIssues(src.Design)...)
	out = append(out, seoCompatibility(src)...)
	out = append(out, stylecss.FontIssues(src.Design.Tokens.Fonts, src.AssetSize)...)
	out = append(out, regionIssues(src)...)
	out = append(out, postIssues(src.Design)...)
	out = append(out, contactIssues(src.Design)...)
	return append(out, anchorIssues(src)...)
}

func draftIssues(d *design.Document) []design.Issue {
	var out []design.Issue
	for _, p := range d.Pages {
		if p.Status != design.PagePublished {
			out = append(out, design.Issue{Disposition: "omitted", Path: "page:" + p.ID,
				Message: fmt.Sprintf("Draft page %q is not exported; links to it point nowhere.", p.Title)})
		}
	}
	return out
}

// Compile renders every page (published only, unless previewing).
func (Target) Compile(src ports.Source) ([]export.Bundle, error) {
	if src.Kind != project.KindSite && src.Kind != project.KindTheme {
		return nil, fmt.Errorf("html: unsupported kind %q", src.Kind)
	}
	if src.Design == nil {
		return nil, fmt.Errorf("html: %s project has no design", src.Kind)
	}
	if err := src.Design.Validate(); err != nil {
		return nil, err
	}
	root := src.Slug
	files := map[string][]byte{}
	if slideshow.Uses(src.Design) && !src.Preview {
		files[path.Join(root, slideshow.Script)] = []byte(slideshow.JS)
	}
	if consent.Uses(src.Design) && !src.Preview {
		files[path.Join(root, consent.Script)] = []byte(consent.JS)
	}
	if site := src.Design.Site; site != nil {
		if site.CustomCSS != "" {
			files[path.Join(root, customStylesheet)] = []byte(site.CustomCSS)
		}
		if site.CustomJS != "" && !src.Preview {
			files[path.Join(root, customScript)] = []byte(site.CustomJS)
		}
	}
	files[path.Join(root, Stylesheet)] = []byte(stylesheet(src.Design, src.Preview, src.AssetSize))
	bundle := export.Bundle{Kind: export.KindSite, Root: root, Files: files}
	for _, name := range src.AssetNames() {
		if export.Excluded(name) || !safeRel(name) {
			continue
		}
		src.ShipAsset(&bundle, path.Join(root, "assets", name), name)
	}
	addRenditions(src, &bundle)
	r := renderer{src: src, doc: src.Design, locales: localeGroups(src.Design, src.Preview)}
	for _, p := range src.Design.Pages {
		if !r.included(p) {
			continue
		}
		files[path.Join(root, r.pageFile(p))] = []byte(r.page(p))
		if r.hasGallery && !src.Preview {
			files[path.Join(root, galleryScript)] = []byte(galleryJS)
		}
		if r.hasCardFilter {
			files[path.Join(root, cardfilter.Script)] = []byte(cardfilter.JS)
		}
		if r.opensPhotos {
			files[path.Join(root, photoviewer.Script)] = []byte(photoviewer.JS)
		}
		if r.choices > 0 {
			files[path.Join(root, choice.Script)] = []byte(choice.JS)
		}
		if r.hasForm {
			files[path.Join(root, form.Script)] = []byte(form.JS)
		}
		if r.hasTabs {
			files[path.Join(root, tabs.Script)] = []byte(tabs.JS)
		}
		if r.hasBackdrop {
			files[path.Join(root, backdrop.Script)] = []byte(backdrop.JS)
		}
		if r.hasVisitorList {
			files[path.Join(root, visitorlist.Script)] = []byte(visitorlist.JS)
			files[path.Join(root, visitorlist.Style)] = []byte(visitorlist.CSS)
		}
		if r.megaDisclosure {
			files[path.Join(root, megaMenuScript)] = []byte(megaMenuJS)
		}
	}
	if src.Preview {
		r.previewPosts(files, root)
	} else {
		if r.missingDownload != "" {
			return nil, fmt.Errorf("static export: selected download %q is missing", r.missingDownload)
		}
		for name := range r.selectedDownloads {
			src.ShipDownload(&bundle, path.Join(root, "downloads", name), name)
		}
	}
	if err := addSitemap(src, root, files); err != nil {
		return nil, fmt.Errorf("static sitemap: %w", err)
	}
	version := src.Version
	if version == "" {
		version = src.Design.Meta.Version
	}
	bundle.Version = version
	return []export.Bundle{bundle}, nil
}

// safeRel reports whether a relative path stays inside its folder.
func safeRel(p string) bool {
	if p == "" || strings.HasPrefix(p, "/") || strings.Contains(p, `\`) {
		return false
	}
	clean := path.Clean(p)
	return clean == p && clean != ".." && !strings.HasPrefix(clean, "../")
}

type renderer struct {
	src               ports.Source
	host              *Host // set when another system shows the pieces
	doc               *design.Document
	pageCur           design.Page     // the page being rendered
	tplCur            design.Template // its template
	locales           map[string][]design.Page
	rootPrefix        string // from the current output directory to the site root
	postView          postView
	currentPost       *design.SamplePost
	repeatedPost      bool
	shows             int             // slideshows on the page so far, for ids
	resourceMenus     int             // private page-local counter for resource descriptions
	selectedDownloads map[string]bool // only rows actually rendered in this bundle
	missingDownload   string
	fragmentIDs       map[string]string
	hasConsent        bool
	hasGallery        bool
	hasVisitorList    bool
	hasCardFilter     bool
	opensPhotos       bool
	hasTabs           bool
	choices           int // on this page so far
	fields            int // of forms, on this page so far
	hasForm           bool
	hasBackdrop       bool
	megaDisclosure    bool
	menuCurrent       map[string]int // the section marked for each page, in a menu that marks
	menuSection       int            // the top-level menu item being written
	menuCount         int            // on this page so far
	menuGroup         string         // the name the top-level submenus of a list share
	lazyImages        bool
	faq               faqRender
	b                 strings.Builder
}

func (r *renderer) included(p design.Page) bool {
	return r.src.Preview || p.Status == design.PagePublished
}

// rel is the prefix from the current page back to the site root.
func (r *renderer) rel() string {
	return r.rootPrefix
}

func (r *renderer) siteName() string {
	return r.src.SiteTitle()
}

func esc(s string) string { return html.EscapeString(s) }

func (r *renderer) w(format string, a ...any) { fmt.Fprintf(&r.b, format, a...) }

func (r *renderer) page(p design.Page) string {
	return r.renderPage(p, r.pageTemplate(p), r.pageFile(p), postView{})
}

func (r *renderer) pageTemplate(p design.Page) design.Template {
	if p.Template == "" {
		if primary, ok := r.doc.Page(p.TranslationOf); ok && primary.Home {
			p.Home = true
		}
	}
	return r.doc.TemplateFor(p)
}

// startPage resets what the renderer keeps per page; root leads from the page
// to the site's root.
func (r *renderer) startPage(p design.Page, tpl design.Template, root string, posts postView) {
	r.pageCur = p
	r.tplCur = tpl
	r.rootPrefix = root
	r.postView = posts
	r.currentPost = posts.single
	r.repeatedPost = false
	r.shows = 0
	r.fragmentIDs = pageAnchors(r.doc, p, r.tplCur, r.src.Preview, nil)
	r.hasConsent = false
	r.hasGallery = false
	r.hasVisitorList = false
	r.hasCardFilter = false
	r.opensPhotos = false
	r.hasTabs = false
	r.choices = 0
	r.fields = 0
	r.hasForm = false
	r.hasBackdrop = false
	r.megaDisclosure = false
	r.lazyImages = false
	r.faq = faqRender{nodes: make(map[string]*faqGroup)}
}

func (r *renderer) pageBody(p design.Page, tpl design.Template, file string, posts postView) (body, video string) {
	r.startPage(p, tpl, strings.Repeat("../", strings.Count(file, "/")), posts)
	// The body first: the head depends on what it holds.
	r.b.Reset()
	r.template(r.tplCur)
	if r.doc.Tokens.ScrollToTop {
		r.w("%s\n", totop.Markup)
	}
	video = r.backgroundVideoSource(r.doc.Tokens.Body["backgroundVideo"])
	r.writeBackgroundVideo(video)
	return r.b.String(), video
}

func (r *renderer) renderPage(p design.Page, tpl design.Template, file string, posts postView) string {
	body, video := r.pageBody(p, tpl, file, posts)
	r.b.Reset()
	title := p.Title
	if name := r.siteName(); name != "" && !p.Home {
		title += " – " + name
	} else if p.Home && name != "" {
		title = name
	}
	language, direction := r.doc.PageLanguage(p), ""
	site := r.doc.Site
	if site != nil {
		dir := r.doc.PageDirection(p)
		if dir == "" {
			dir = "ltr"
		}
		direction = ` dir="` + esc(dir) + `"`
	}
	r.w("<!DOCTYPE html>\n<html lang=\"%s\"%s>\n<head>\n<meta charset=\"utf-8\">\n", esc(language), direction)
	r.w("<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n")
	description := r.doc.Meta.Description
	if p.SEO != nil && !r.src.Preview {
		if custom := strings.TrimSpace(p.SEO.Title); custom != "" {
			title = custom
		}
		if custom := strings.TrimSpace(p.SEO.Description); custom != "" {
			description = custom
		}
	}
	r.w("<title>%s</title>\n", esc(title))
	if description != "" {
		r.w("<meta name=\"description\" content=\"%s\">\n", esc(description))
	}
	r.seoHead(p, title, description)
	r.faqHead(p)
	r.localeHead(p)
	if site != nil && site.Icon != "" && hasAsset(r.src, site.Icon) {
		r.w("<link rel=\"icon\" href=\"%s\">\n", esc(r.assetSrc(site.Icon)))
	}
	r.w("<link rel=\"stylesheet\" href=\"%s%s\">\n", r.rel(), Stylesheet)
	if site != nil && site.CustomCSS != "" {
		r.w("<link rel=\"stylesheet\" href=\"%s%s\">\n", r.rel(), customStylesheet)
	}
	if r.shows > 0 && !r.src.Preview {
		// Motion for slideshows; the canvas forbids script and shows them
		// without it.
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), slideshow.Script)
	}
	if r.hasGallery && !r.src.Preview {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), galleryScript)
	}
	if r.hasCardFilter {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), cardfilter.Script)
	}
	if r.opensPhotos {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), photoviewer.Script)
	}
	if r.choices > 0 && !r.src.Preview {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), choice.Script)
	}
	if r.hasForm {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), form.Script)
	}
	if r.hasTabs {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), tabs.Script)
	}
	if r.hasBackdrop {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), backdrop.Script)
	}
	if r.hasVisitorList {
		r.w("<link rel=\"stylesheet\" href=\"%s%s\">\n", r.rel(), visitorlist.Style)
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), visitorlist.Script)
	}
	if r.megaDisclosure {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), megaMenuScript)
	}
	if r.hasConsent {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), consent.Script)
	}
	if site != nil && site.CustomJS != "" && !r.src.Preview {
		r.w("<script src=\"%s%s\" defer></script>\n", r.rel(), customScript)
	}
	r.w("</head>\n<body%s>\n", classAttr(backgroundVideoClass(video)))
	r.b.WriteString(body)
	r.w("</body>\n</html>\n")
	return r.b.String()
}

// template places primary content in one main landmark. Leading headers and
// trailing footers keep their own landmarks and their position in the design.
func (r *renderer) template(tpl design.Template) {
	start, end := 0, len(tpl.Nodes)
	for start < end && r.boundaryLandmark(tpl.Nodes[start]) != "" {
		start++
	}
	for end > start && r.boundaryLandmark(tpl.Nodes[end-1]) != "" {
		end--
	}
	hasMain := start < end
	fallbackAt := -1
	if !hasMain && r.postView.appendFallback {
		fallbackAt = len(tpl.Nodes)
		for fallbackAt > 0 && r.boundaryLandmark(tpl.Nodes[fallbackAt-1]) == "footer" {
			fallbackAt--
		}
	}
	var mainID string
	if hasMain || fallbackAt >= 0 {
		mainID = r.reserveID("main")
		r.w("<a class=\"skip-link\" href=\"#%s\">Skip to content</a>\n", esc(mainID))
	}
	openMain := func() { r.w("<main id=\"%s\" class=\"page-main\" tabindex=\"-1\">\n", esc(mainID)) }
	fallbackMain := func() {
		openMain()
		r.sampleArchiveList()
		r.w("\n</main>\n")
	}
	for i, node := range tpl.Nodes {
		if i == fallbackAt {
			fallbackMain()
		}
		if hasMain && i == start {
			openMain()
		}
		r.node(fmt.Sprintf("template:%s/%d", tpl.ID, i), node)
		r.b.WriteByte('\n')
		if hasMain && i+1 == end {
			if r.postView.appendFallback {
				r.sampleArchiveList()
				r.b.WriteByte('\n')
			}
			r.w("</main>\n")
		}
	}
	if fallbackAt == len(tpl.Nodes) {
		fallbackMain()
	}
}

func (r *renderer) boundaryLandmark(n design.Node) string {
	switch n.Type {
	case design.NodePart:
		part, _ := r.doc.Part(n.Prop("ref"))
		// Outer strips are not landmarks themselves, but they stay outside main.
		switch part.Area {
		case design.AreaBeforeHeader:
			return "header"
		case design.AreaAfterFooter:
			return "footer"
		}
		if tag := partLandmark(part.Area); tag != "div" {
			return tag
		}
	case design.NodeGroup:
		tag := n.Prop("tag")
		if (tag == "header" || tag == "footer") && !hasPageContent(n.Children) {
			return tag
		}
	}
	return ""
}

func hasPageContent(nodes []design.Node) bool {
	for _, node := range nodes {
		if node.Type == design.NodePageTitle || node.Type == design.NodeContent ||
			node.Type == design.NodePostTitle || node.Type == design.NodePostList ||
			(node.Type == design.NodeGroup && node.Prop("tag") == "main") || hasPageContent(node.Children) {
			return true
		}
	}
	return false
}

func partLandmark(area design.PartArea) string {
	switch area {
	case design.AreaHeader:
		return "header"
	case design.AreaFooter:
		return "footer"
	default:
		return "div"
	}
}

// hasPartLandmark looks through ordinary layout wrappers, but leaves headers
// and footers inside a sectioning element independent of the part's landmark.
func hasPartLandmark(nodes []design.Node, tag string) bool {
	for _, node := range nodes {
		switch node.Type {
		case design.NodeGroup:
			switch node.Prop("tag") {
			case tag:
				return true
			case "", "div":
			default:
				continue
			}
		case design.NodeColumns, design.NodeColumn:
		default:
			continue
		}
		if hasPartLandmark(node.Children, tag) {
			return true
		}
	}
	return false
}

// mark returns the data-studiora attribute in preview mode.
func (r *renderer) mark(scopePath string) string {
	if !r.src.Preview {
		return ""
	}
	return ` data-studiora="` + esc(r.doc.OriginPath(scopePath)) + `"`
}

func (r *renderer) nodes(base string, nodes []design.Node) {
	for i := range nodes {
		r.sequenceNode(base, nodes, i)
		r.b.WriteByte('\n')
	}
}

func (r *renderer) sequenceNode(base string, nodes []design.Node, i int) {
	n := nodes[i]
	np := fmt.Sprintf("%s/%d", base, i)
	if n.Type == design.NodeSeparator && n.Prop("dividerKind") == "shape" {
		edge := r.dividerEdge(nil, nodes, i-1, "--divider-before", "transparent")
		edge = r.dividerEdge(edge, nodes, i+1, "--divider-after", "")
		r.divider(n, r.nodeAttrs(np, n), styleClass(n), edge)
		return
	}
	r.node(np, n)
}

func (r *renderer) node(np string, n design.Node) {
	r.nodeWithGridSlot(np, n, nil)
}

func (r *renderer) nodeWithGridSlot(np string, n design.Node, position *design.GridSlot) {
	m := r.nodeAttrs(np, n)
	question := r.faq.nodes[np]
	delete(r.faq.nodes, np)
	if design.SectionSampleCopy(n) && !r.src.Preview {
		return
	}
	sc := styleClass(n)
	if code, message := design.MediaPlaceholder(n); code != "" {
		if r.src.Preview {
			r.w(`<div%s%s data-studiora-placeholder="%s" role="group"><span>%s</span></div>`,
				classAttr("studiora-media-placeholder", sc), m, esc(code), esc(message))
		}
		return
	}
	var video string
	if stylecss.SupportsBackgroundVideo(n.Type) {
		video = r.backgroundVideoSource(n.Prop("backgroundVideo"))
	}
	backdropChoice, chosen := r.backgroundChoice(n)
	if chosen {
		video = ""
	}
	switch n.Type {
	case design.NodeGroup:
		r.faq.register(np, n)
		tag := n.Prop("tag")
		if tag == "" || tag == "main" {
			tag = "div"
		}
		classes := []string{"group", stylecss.ContainerWidthClass(n), sc, backgroundVideoClass(video), stylecss.ImageTextClasses(n), stylecss.SectionClasses(n)}
		if chosen {
			classes = append(classes, backdrop.HostClasses(backdropChoice.Mode))
		}
		if l := n.Prop("layout"); l != "" {
			classes = append(classes, "is-"+l)
		}
		if j := n.Prop("justify"); j != "" {
			classes = append(classes, "justify-"+j)
		}
		if c := n.Prop("color"); c != "" {
			classes = append(classes, "has-"+c+"-color")
		}
		if bg := n.Prop("background"); bg != "" {
			classes = append(classes, "has-"+bg+"-background-color")
		}
		var style []string
		if g := n.Prop("gap"); g != "" {
			style = append(style, "--gap:"+g)
		}
		if minWidth, ok := n.AdaptiveGridMin(); ok {
			style = append(style, fmt.Sprintf("--studiora-card-min:%dpx", minWidth))
		}
		if columns, _, ok := n.GridSize(); ok {
			style = append(style, fmt.Sprintf("--studiora-grid-columns:%d", columns))
			m += " data-studiora-grid"
		}
		placement := n.SpannedGridPlacement()
		if placement != nil {
			m += " data-grid-placement"
		}
		if n.Prop("gridCell") == "true" {
			m += " data-grid-cell"
			if position != nil {
				if n.CanFollowGridSlot(*position) && n.Children[0].FollowsParentGridColumns() {
					m += " data-grid-column-bridge"
				}
				style = append(style, fmt.Sprintf("--studiora-column-start:%d;--studiora-column-span:%d;--studiora-row-start:%d;--studiora-row-span:%d",
					position.Column, position.Columns, position.Row, position.Rows))
				if n.GridCellVacant() {
					m += " data-grid-vacant"
				}
			}
		}
		r.w("<%s%s%s%s>\n", tag, classAttr(classes...), styleAttr(style), m)
		if n.FiltersCards() {
			r.cardFilter(np, n)
		}
		r.opensPhotos = r.opensPhotos || n.OpensPhotos() && !r.src.Preview
		if pricing, ok := n.Pricing(); ok && (!pricing.Sample || r.src.Preview) {
			placed := false
			for i, child := range n.Children {
				if !placed && child.SectionSlot() == "action" {
					r.pricing(pricing)
					placed = true
				}
				r.node(fmt.Sprintf("%s/%d", np, i), child)
				r.b.WriteByte('\n')
			}
			if !placed {
				r.pricing(pricing)
			}
		} else if index, ok := n.GalleryBody(); ok {
			for i, child := range n.Children {
				childPath := fmt.Sprintf("%s/%d", np, i)
				if i == index {
					r.galleryBody(childPath, child, n.GalleryLayout(), n.Prop("galleryColumns"))
				} else {
					r.node(childPath, child)
				}
				r.b.WriteByte('\n')
			}
		} else if placement != nil {
			for i, slot := range placement {
				child := n.Children[i]
				if slot.Covered || !r.src.Preview && child.GridCellVacant() {
					continue
				}
				r.nodeWithGridSlot(fmt.Sprintf("%s/%d", np, i), child, &slot)
				r.b.WriteByte('\n')
			}
		} else {
			r.nodes(np, n.Children)
		}
		r.writeBackgroundVideo(video)
		if chosen {
			r.writeBackgroundChoice(backdropChoice)
		}
		r.w("</%s>", tag)
	case design.NodeColumns:
		mobileClass := ""
		if n.Prop("mobileColumns") == "keep" {
			mobileClass = "studiora-columns-keep"
		}
		scroll := stylecss.PhoneColumnScrollClass(n)
		focus := ""
		if scroll != "" && len(n.Children) > 1 && !r.src.Preview {
			label := "Scrollable columns"
			language, _, _ := strings.Cut(r.doc.PageLanguage(r.pageCur), "-")
			if strings.EqualFold(language, "fr") {
				label = "Colonnes défilantes"
			}
			focus = ` tabindex="0" role="region" aria-label="` + esc(label) + `"`
		}
		gap := ""
		if g := n.Prop("gap"); g != "" && !n.VariesPerDevice("gap") {
			gap = styleAttr([]string{"gap:" + g})
		}
		r.w("<div%s%s%s%s>\n", classAttr("columns", mobileClass, stylecss.PhoneColumnPairsClass(n), scroll, stylecss.TabletColumnsClass(n), stylecss.EqualCardsClass(n), stylecss.ColumnSeparatorClass(n), stylecss.ContainerWidthClass(n), sc, backgroundVideoClass(video)), gap, m, focus)
		r.nodes(np, n.Children)
		r.writeBackgroundVideo(video)
		r.w("</div>")
	case design.NodeColumn:
		var style []string
		if w := n.Prop("width"); w != "" {
			style = append(style, "--basis:"+w)
		}
		r.w("<div%s%s%s>\n", classAttr("column", sc, backgroundVideoClass(video)), styleAttr(style), m)
		r.nodes(np, n.Children)
		r.writeBackgroundVideo(video)
		r.w("</div>")
	case design.NodeContactForm:
		r.contact(n, m, sc)
	case design.NodeSpacer:
		if n.DividerRecipe() {
			extra := ""
			if r.src.Preview {
				extra = "divider-space-preview"
			}
			height := n.Prop("dividerSpace")
			if height == "" {
				height = n.Prop("height")
			}
			sizes := []string{"--divider-space:" + design.DividerGap(r.doc.Tokens, height)}
			for i, prop := range []string{"dividerSpaceTablet", "dividerSpaceMobile"} {
				if value := n.Prop(prop); value != "" {
					sizes = append(sizes, []string{"--divider-space-tablet:", "--divider-space-mobile:"}[i]+design.DividerGap(r.doc.Tokens, value))
				}
			}
			r.w(`<div%s%s data-divider-style="space" aria-hidden="true"%s></div>`, classAttr("spacer", sc, extra), styleAttr(sizes), m)
		} else {
			r.w("<div%s style=\"height:%s\" aria-hidden=\"true\"%s></div>", classAttr("spacer", sc), esc(n.Prop("height")), m)
		}
	case design.NodeHeading:
		level := n.Prop("level")
		if level == "" {
			level = "2"
		}
		r.w("<h%s%s%s>%s</h%s>", level, classAttr(alignClass(n), sc), m, r.labelWithIcon(n, richText(n)), level)
	case design.NodeParagraph:
		r.w("<p%s%s>%s</p>", classAttr(alignClass(n), sc), m, r.labelWithIcon(n, richText(n)))
	case design.NodeButton:
		href := n.Prop("url")
		if pg := n.Prop("page"); pg != "" {
			href = r.pageHref(pg)
			if anchor := n.Prop("pageAnchor"); anchor != "" {
				if p, ok := r.doc.Page(pg); ok && r.included(p) {
					// As in menus: a translation can have different sections.
					href = r.exactPageHref(p) + "#" + anchor
				}
			}
		}
		style := "fill"
		if s := n.Prop("style"); s != "" {
			style = s
		}
		if name, opens := n.DownloadButton(); name != "" {
			var behaviour string
			href, behaviour = r.downloadLink(name, opens)
			m += behaviour
		}
		if n.Prop("sendChoices") == "true" {
			sc = strings.TrimSpace(sc + " " + choice.Sends)
		}
		r.w("<div class=\"buttons\"><a%s href=\"%s\"%s%s>%s</a></div>", classAttr("button", "is-"+style, sc), esc(href), m, r.labelMarker(n), r.labelWithIcon(n, esc(n.Prop("text"))))
	case design.NodeImage:
		ref := n.Prop("src")
		src := r.assetSrc(ref)
		attrs := r.imageAttrs(ref, r.lazyImages)
		width := ""
		if w := n.Prop("width"); w != "" && !n.VariesPerDevice("width") {
			width = styleAttr([]string{"width:" + w})
		}
		if caption := n.Prop("caption"); strings.TrimSpace(caption) != "" {
			if label := stylecss.PhotoLabelClass(n); label != "" {
				r.w("<figure%s%s%s>", classAttr("studiora-image-figure", sc, label), m, width)
				width = ""
			} else {
				r.w("<figure%s%s>", classAttr("studiora-image-figure", sc), m)
			}
			r.w("<img src=\"%s\" alt=\"%s\"%s%s>", esc(src), esc(n.Prop("alt")), width, attrs)
			r.w("<figcaption%s>%s</figcaption></figure>", r.writable("caption"), esc(caption))
		} else {
			r.w("<img%s src=\"%s\" alt=\"%s\"%s%s%s>", classAttr(sc), esc(src), esc(n.Prop("alt")), width, attrs, m)
		}
	case design.NodeLanguageSwitcher:
		r.languageSwitcher(n, m, sc)
	case design.NodeSiteTitle:
		home := r.home()
		level := n.Prop("level")
		if level == "" || level == "0" {
			r.w("<p%s%s><a href=\"%s\"%s>%s</a></p>", classAttr("site-title", sc), m, home, r.writable("site:title"), r.siteTitleText())
			return
		}
		r.w("<h%s%s%s><a href=\"%s\"%s>%s</a></h%s>", level, classAttr("site-title", sc), m, home, r.writable("site:title"), r.siteTitleText(), level)
	case design.NodeMenu:
		r.menu(n, m, sc)
	case design.NodeSiteLogo:
		r.siteLogo(n, m, sc)
	case design.NodeSiteTagline:
		r.siteTagline(n, m, sc)
	case design.NodeSocialLinks:
		r.socialLinks(np, n, m, sc)
	case design.NodeCopyright:
		r.copyright(n, m, sc)
	case design.NodePublishedPageList:
		r.publishedPageList(n, m, sc)
	case design.NodeDownloadList:
		r.downloadList(n, m, sc)
	case design.NodeDescriptionList:
		r.descriptionList(np, n, m, sc)
	case design.NodeList:
		r.list(np, n, m, sc)
	case design.NodeDetails:
		state := r.faq.details(question, n)
		r.w("<details%s%s%s><summary%s>%s</summary>", classAttr("studiora-details", sc, stylecss.ToggleClass(n)), m, state, r.writable("summary"), r.labelWithIcon(n, esc(n.Prop("summary"))))
		r.nodes(np, n.Children)
		r.w("</details>")
	case design.NodeQuote:
		r.quote(n, m, sc)
	case design.NodeSeparator:
		if n.DividerRecipe() {
			r.divider(n, m, sc, nil)
		} else {
			r.separator(n, m, sc)
		}
	case design.NodeVideo:
		r.video(n, m, sc)
	case design.NodeMap, design.NodeEmbed:
		r.embed(np, n, m, sc)
	case design.NodeIcon:
		r.icon(n, m, sc)
	case design.NodeTable:
		r.table(np, n, m, sc, video)
	case design.NodePart:
		part, _ := r.doc.Part(n.Prop("ref"))
		tag := partLandmark(part.Area)
		if tag != "div" && hasPartLandmark(part.Nodes, tag) {
			tag = "div"
		}
		sticky := ""
		if part.Sticky {
			sticky = "is-sticky"
		}
		if part.Overlay {
			r.w("<div%s>\n", classAttr("studiora-header-overlay", sticky))
			sticky = ""
		}
		region := ""
		switch part.Area {
		case design.AreaFooter:
			region = stylecss.FooterRegionClass
		case design.AreaBeforeHeader:
			region = stylecss.BeforeHeaderClass
		case design.AreaAfterFooter:
			region = stylecss.AfterFooterClass
		}
		r.w("<%s%s%s>\n", tag, classAttr("part", "part-"+part.ID, region, sticky, sc), m)
		r.partNodes(part)
		r.w("</%s>", tag)
		if part.Overlay {
			r.w("\n</div>")
		}
	case design.NodeContent:
		side := r.tplCur.Sidebar
		if side != nil {
			width := side.Width
			if width == "" {
				width = "30%"
			}
			r.w("<div class=\"with-sidebar sidebar-%s\"%s>\n", esc(side.Side), styleAttr([]string{"--sidebar-width:" + width}))
		}
		r.w("<div%s%s>\n", classAttr("content", "is-constrained", sc), m)
		r.contentSlot()
		r.w("</div>")
		if side != nil {
			part, _ := r.doc.Part(side.Part)
			classes := []string{"sidebar", "part", "part-" + part.ID}
			if side.Height == "full" {
				classes = append(classes, "sidebar-full")
			}
			r.w("\n<aside%s aria-label=\"%s\">\n", classAttr(classes...), esc(part.Name))
			r.partNodes(part)
			r.w("</aside>\n</div>")
		}
	case design.NodeForm:
		r.form(np, n, m, sc)
	case design.NodeFormField:
		r.formField(n, m, sc)
	case design.NodeChoice:
		r.choice(np, n, m, sc)
	case design.NodeTabs:
		r.tabs(np, n, m, sc)
	case design.NodeSlideshow:
		r.slideshow(np, n, m, sc, video)
	case design.NodeArea:
		r.w("<div%s%s>\n", classAttr("area", "area-"+n.Prop("name"), sc, backgroundVideoClass(video)), m)
		r.nodes(np, n.Children)
		r.writeBackgroundVideo(video)
		r.w("</div>")
	case design.NodePageTitle:
		r.w("<h1%s%s%s>%s</h1>", classAttr("page-title", sc), m, r.writable("page:title"), r.pageTitleText())
	case design.NodeBreadcrumbs:
		r.breadcrumbs(n, m, sc)
	default:
		if r.src.Preview && isPostNode(n.Type) {
			r.postNode(np, n, m, sc)
		}
	}
}

func (r *renderer) hasMenuAsset(ref string) bool {
	name, ok := strings.CutPrefix(ref, design.AssetPrefix)
	_, available := r.src.AssetSize(name)
	return ok && available
}

func (r *renderer) menuLinkLabel(icon, escapedLabel string) string {
	body := design.IconSVG(icon, "")
	if design.LocalIcon(icon) && !strings.Contains(icon, "..") && r.hasMenuAsset(icon) {
		body = fmt.Sprintf(`<img src="%s" alt=""%s>`, esc(r.assetSrc(icon)), r.imageAttrs(icon, false))
	}
	if body == "" {
		return escapedLabel
	}
	return `<span class="menu-item-icon" aria-hidden="true">` + body + "</span>" + escapedLabel
}

func alignClass(n design.Node) string {
	if a := n.Prop("align"); a != "" {
		return "has-text-align-" + a
	}
	return ""
}

// classAttr joins the non-empty class names into a class attribute.
func classAttr(names ...string) string {
	var keep []string
	for _, n := range names {
		if n != "" {
			keep = append(keep, n)
		}
	}
	if len(keep) == 0 {
		return ""
	}
	return ` class="` + esc(strings.Join(keep, " ")) + `"`
}

func styleAttr(decls []string) string {
	if len(decls) == 0 {
		return ""
	}
	return ` style="` + esc(strings.Join(decls, ";")) + `"`
}
