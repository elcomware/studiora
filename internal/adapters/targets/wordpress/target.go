// Package wordpress is the WordPress target: it compiles a Studiora design
// into a block theme (theme.json, templates, parts), turns plugin starters
// into the project's own plugin, and runs projects locally through
// WordPress Playground (subpackage playground).
//
// Everything WordPress-specific lives here; the core never imports it.
package wordpress

import (
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/choice"
	"studiora/internal/adapters/targets/consent"
	"studiora/internal/adapters/targets/form"
	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/adapters/targets/visitorlist"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// ID is the target id stored in manifests.
const ID = "wordpress"

// DefaultPins are the versions new WordPress projects pin.
var DefaultPins = map[string]string{"wordpress": "7.2", "php": "8.3"}

// ThemeRequired lists the files WordPress needs to recognise a block theme.
var ThemeRequired = []string{"style.css", "theme.json", "templates/index.html"}

// Target implements ports.PluginTarget.
type Target struct {
	// OmitCollectionPreflight keeps derived adapters from shipping the optional
	// WordPress-only destination report as an implicit feature.
	OmitCollectionPreflight bool
}

var _ ports.PluginTarget = Target{}

func (Target) Info() ports.TargetInfo {
	return ports.TargetInfo{
		ID: ID, Name: "WordPress", Status: ports.TargetAvailable, Live: true, Pins: DefaultPins,
		Capabilities:         capabilities(),
		CapabilityVersionPin: ID,
		Description:          "Install the theme, then import your pages. They stay editable in the WordPress editor.",
		Kinds:                []project.Kind{project.KindSite, project.KindTheme, project.KindPlugin},
	}
}

// fileProps are the node props whose value is a file: an assets/ value there
// must be a name the theme can ship.
var fileProps = map[string]bool{"src": true, "poster": true, "dividerImage": true,
	"backgroundImage2": true, "backgroundImage3": true, "backgroundImage4": true, "backgroundImage5": true, "backgroundImage6": true}

// Compatibility reports design features WordPress output cannot carry yet.
func (Target) Compatibility(src ports.Source) []design.Issue {
	if src.Design == nil {
		return nil
	}
	out := append((Target{}).Info().UnsupportedSettings(src.Design), src.Design.UnfinishedContent()...)
	out = append(out, presetSlugIssues(src.Design.Tokens)...)
	if hasLocales(src.Design) {
		message := "Theme export does not import pages. Set up languages and translations in Polylang separately."
		if src.Live {
			message = "The local WordPress preview shows each language on a page of its own, linked by the language switcher. It does not run Polylang."
		} else if src.Kind == project.KindSite {
			message = "Each imported page shows its own language and reading direction. The language switcher links the versions of a page. Addresses such as /fr/ need Polylang and the explicit assignment step in the WordPress content bundle. Review destination navigation after import."
		}
		out = append(out, design.Issue{Path: "site.locales", Message: message})
	}
	if src.Kind == project.KindSite && !src.Live {
		for _, name := range src.AssetNames() {
			if themeAsset("assets/"+name) != "" && !export.Excluded(name) && !portableMedia(name) {
				out = append(out, design.Issue{Path: "assets/" + name, Code: "asset-in-theme", Disposition: "fallback",
					Message: fmt.Sprintf("%s stays in the theme, not in the WordPress Media Library import.", name)})
			}
		}
	}
	var contactVersionNote string
	portableGalleryAssets := map[string]bool{}
	if src.Kind == project.KindSite && !src.Live {
		for _, name := range src.AssetNames() {
			if themeAsset("assets/"+name) != "" && !export.Excluded(name) && portableMedia(name) {
				portableGalleryAssets[name] = true
			}
		}
	}
	galleryAssetURL := func(name string) string {
		if portableGalleryAssets[name] {
			return portableOrigin + "/media/" + name
		}
		return ""
	}
	for _, cap := range (Target{}).Info().CapabilitiesAt(src.TargetVersion) {
		if cap.Feature == "node.contact-form" && cap.Support == ports.CapabilityNone {
			contactVersionNote = cap.Note
		}
	}
	walk := func(scope string, nodes []design.Node, portablePage bool) {
		var visit func(string, []design.Node)
		visit = func(p string, ns []design.Node) {
			for i, n := range ns {
				np := fmt.Sprintf("%s/%d", p, i)
				if n.Type == design.NodePublishedPageList {
					out = append(out, design.Issue{Disposition: "omitted", Path: np, Code: "published-page-list-unsupported", Message: publishedPageListOmission})
				}
				if n.Type == design.NodeDownloadList {
					if portablePage {
						out = append(out, design.Issue{Disposition: "fallback", Path: np, Code: "download-list-native-snapshot",
							Message: "This published list uses native editable blocks and local imported attachments. Later CMS changes do not sync back to Studiora."})
					} else {
						out = append(out, design.Issue{Disposition: "omitted", Path: np, Code: "download-list-published-content-only",
							Message: "Only published page downloads in the portable site content install the list and attachments; drafts, theme regions and live preview do not publish them."})
					}
				}
				if name, opens := n.DownloadButton(); name != "" {
					if !portablePage {
						out = append(out, design.Issue{Disposition: "omitted", Path: np, Code: "download-button-published-content-only",
							Message: "Only buttons on published pages carry their file, in the portable site content. Drafts, theme regions and live preview leave this button out."})
					} else if !opens {
						out = append(out, design.Issue{Path: np, Code: "download-button-theme-runtime", Disposition: "fallback", Message: downloadButtonNote})
					}
				}
				if n.ResourceMenu() {
					out = append(out, design.Issue{Disposition: "fallback", Path: np, Code: "resource-menu-native-snapshot",
						Message: "WordPress uses an editable list snapshot. Re-export after changing the menu in Studiora; the website's navigation does not resync this list. Resource icons and outside-site styling are available in static output."})
				}
				if form.Uses(n) {
					out = append(out, design.Issue{Path: np, Code: "form-delivery-plugin", Message: formEditingNote})
				}
				if choice.Uses(n) {
					out = append(out, design.Issue{Path: np, Code: "choice-theme-runtime", Disposition: "fallback", Message: choiceEditingNote})
				}
				if tabs.Uses(n) {
					out = append(out, design.Issue{Path: np, Code: "tabs-theme-runtime", Disposition: "fallback", Message: tabsEditingNote})
				}
				if choosesBackground(n) {
					out = append(out, design.Issue{Path: np, Code: "background-choice-theme-runtime", Disposition: "fallback", Message: backgroundEditingNote})
				}
				if n.FiltersCards() {
					out = append(out, design.Issue{Path: np, Code: "card-filter-theme-runtime", Disposition: "fallback", Message: cardFilterEditingNote})
				}
				if _, visitors := n.VisitorListOptions(); visitors {
					out = append(out, design.Issue{Path: np, Code: "visitor-list-theme-runtime", Disposition: "fallback", Message: visitorListEditingNote})
				}
				if _, rich := n.ListItemDetails(); rich {
					out = append(out, design.Issue{Path: np, Code: "rich-list-native-content", Disposition: "fallback", Message: richListEditingNote})
				}
				if n.Type == design.NodeDescriptionList {
					out = append(out, design.Issue{Path: np, Code: "description-list-groups", Disposition: "fallback",
						Message: "Each description pair remains editable as a WordPress Group with separate term and explanation paragraphs, rather than a semantic description list."})
				}
				if n.FollowsParentGridColumns() {
					out = append(out, design.Issue{Path: np, Code: "grid-follow-stack-only", Disposition: "fallback",
						Message: "This nested grid becomes editable stacked Groups. Following the parent grid’s desktop columns and column gap is not exported."})
				}
				if n.SpannedGridPlacement() != nil {
					out = append(out, design.Issue{Path: np, Code: "grid-span-stack-only", Disposition: "fallback",
						Message: "Spanned grid cells become editable Groups in a vertical stack in reading order. The desktop spans do not carry over."})
				} else if _, _, ok := n.GridSize(); ok {
					out = append(out, design.Issue{Path: np, Disposition: "fallback", Message: gridFallbackNote})
				}
				if _, ok := n.AdaptiveGridMin(); ok {
					out = append(out, design.Issue{Path: np, Code: "adaptive-grid-native-track-fit", Disposition: "fallback",
						Message: "The adaptive card grid is an editable WordPress Grid Group. Older WordPress versions may leave empty tracks instead of expanding the remaining cards."})
				}
				if n.DividerRecipe() {
					out = append(out, design.Issue{Path: np, Disposition: "fallback", Message: dividerFallbackNote})
				}
				if n.GalleryLayout() != "" {
					code, message := "gallery-editable-images", galleryFallbackNote
					if _, _, ok := nativeGalleryBody(n, galleryAssetURL); portablePage && ok {
						code, message = "gallery-native-viewer", galleryNativeViewerNote
					}
					out = append(out, design.Issue{Path: np, Code: code, Disposition: "fallback", Message: message})
				}
				if _, ok := n.Pricing(); ok {
					out = append(out, design.Issue{Path: np, Disposition: "fallback",
						Message: "Monthly and yearly prices remain editable native Table rows. The theme adds visitor billing choices when both uniquely labelled rows survive editing; otherwise both remain visible."})
				}
				if n.Type == design.NodeLanguageSwitcher {
					out = append(out, design.Issue{Path: np, Message: "The language-switcher renders on the live site once Polylang has linked published translations."})
				}
				if n.Type == design.NodeContactForm {
					message := "Install the optional Studiora Contact plugin and enable delivery in WordPress Settings."
					if src.Live {
						message = "Live preview does not send contact messages."
					} else if contactVersionNote != "" {
						message = contactVersionNote
					}
					out = append(out, design.Issue{Path: np, Message: message})
				}
				if code, _ := design.MediaPlaceholder(n); code == "" && (n.Type == design.NodeMap || n.Type == design.NodeEmbed) {
					if _, field := consent.ForNode(n); field != "" {
						out = append(out, design.Issue{Path: np, Message: fmt.Sprintf(
							"%s %q cannot produce a destination for this %s block.", field, n.Prop(field), n.Type)})
					}
				}
				// The props that hold a file (an image or logo src, a video
				// src or poster); background images are styleIssues'. Text
				// that merely starts with "assets/" is not a file.
				for _, k := range design.SortedKeys(n.Props) {
					v := n.Props[k]
					base, _, _ := strings.Cut(k, "@")
					if !fileProps[base] || !strings.HasPrefix(v, "assets/") || themeAsset(v) != "" {
						continue
					}
					out = append(out, design.Issue{Path: np,
						Message: fmt.Sprintf("File %q (%s) is not a file name WordPress can ship (lowercase letters, digits, dots and dashes, no folders); rename it in Images.", v, k)})
				}
				visit(np, n.Children)
			}
		}
		visit(scope, nodes)
	}
	for _, p := range src.Design.Parts {
		walk("part:"+p.ID, p.Nodes, false)
	}
	for _, t := range src.Design.Templates {
		walk("template:"+t.ID, t.Nodes, false)
	}
	// Pages reach WordPress on the live site (live content), so their
	// files are checked as well.
	for _, p := range src.Design.Pages {
		walk("page:"+p.ID, p.Nodes, src.Kind == project.KindSite && !src.Live && p.Status == design.PagePublished)
	}
	out = append(out, styleIssues(src)...)
	out = append(out, siteIssues(src)...)
	out = append(out, seoIssues(src)...)
	out = append(out, stylecss.FontIssues(src.Design.Tokens.Fonts, src.AssetSize)...)
	out = append(out, anchorCollisions(src)...)
	out = append(out, menuArtworkIssues(src)...)
	out = append(out, postIssues(src.Design)...)
	return append(out, tableIssues(src.Design)...)
}

// Compile builds a block theme from a design, or packages a plugin.
func (t Target) Compile(src ports.Source) ([]export.Bundle, error) {
	switch src.Kind {
	case project.KindPlugin:
		return t.compilePlugin(src)
	case project.KindSite, project.KindTheme:
		if src.Design == nil {
			return nil, fmt.Errorf("wordpress: %s project has no design", src.Kind)
		}
		if err := src.Design.Validate(); err != nil {
			return nil, err
		}
		theme, err := compileTheme(src)
		if err != nil {
			return nil, err
		}
		bundles := []export.Bundle{theme}
		addContact := !src.Live && (usesType(src.Design, design.NodeContactForm) || usesType(src.Design, design.NodeForm))
		if src.Kind == project.KindTheme {
			if addContact {
				bundles = append(bundles, contactBundle())
			}
			return bundles, nil
		}
		var content export.Bundle
		if src.Live {
			content, err = compileLiveContent(src)
		} else {
			content, err = compilePortableContent(src, !src.Preview && !t.OmitCollectionPreflight)
		}
		if err != nil {
			return nil, err
		}
		bundles = append(bundles, content)
		if addContact {
			bundles = append(bundles, contactBundle())
		}
		return bundles, nil
	}
	return nil, fmt.Errorf("wordpress: unsupported kind %q", src.Kind)
}

func compileTheme(src ports.Source) (export.Bundle, error) {
	d := src.Design
	root := src.Slug
	files := map[string][]byte{}
	put := func(p string, b []byte) { files[path.Join(root, p)] = b }

	put("style.css", []byte(styleCSS(src)))
	videos := collectThemeVideos(src)
	tj, err := themeJSON(d, src.AssetSize, videos.any() || d.ChoosesBackground())
	if err != nil {
		return export.Bundle{}, err
	}
	put("theme.json", tj)
	patterns := map[string][]byte{}
	queryID := 0
	writer := func() *blockWriter {
		w := newBlockWriter(src)
		w.patterns = patterns
		w.nextQueryID = func() int {
			queryID++
			return queryID
		}
		return w
	}
	for _, p := range d.Parts {
		w := writer()
		w.nodes(p.Nodes)
		put("parts/"+p.ID+".html", []byte(w.b.String()))
	}
	writeTemplate := func(tpl design.Template) {
		w := writer()
		w.tpl = &tpl
		w.nodes(tpl.Nodes)
		put("templates/"+tpl.ID+".html", []byte(w.b.String()))
	}
	for _, tpl := range d.Templates {
		writeTemplate(tpl)
	}
	if archive, ok := d.Template("archive"); ok {
		if _, hasSearch := d.Template("search"); !hasSearch {
			archive.ID = "search"
			writeTemplate(archive)
		}
	}
	if src.Kind == project.KindSite {
		// Live pages and portable content can refer to theme-only assets.
		for _, p := range d.Pages {
			writer().nodes(p.Nodes)
		}
	}
	bundle := export.Bundle{Kind: export.KindTheme, Root: root, Version: themeVersion(src), Files: files}
	shipAssets(&bundle, src)
	css := assetStylesheet(d, src.AssetSize) + menuArtworkCSS(src)
	if css != "" {
		put(assetCSS, []byte(css))
	}
	scrollbar := stylecss.SiteScrollbarCSS(d)
	if scrollbar != "" {
		put("studiora-scrollbar.css", []byte(scrollbar))
	}
	shows := slideshow.Uses(d)
	if shows {
		put(slideshow.Script, []byte(slideshow.JS))
	}
	hasConsent := consent.Uses(d)
	if hasConsent {
		put(consent.Script, []byte(consent.JS))
	}
	site := shipSiteFiles(put, src)
	currentMenu := ""
	if d.MarksActiveMenuItems() {
		currentMenu = menuActivePHP(d)
	}
	f := themeFeatures{
		CSS: css != "", Scrollbar: scrollbar != "", Slideshow: shows, Consent: hasConsent, Anchors: usesDynamicAnchors(d),
		Breadcrumbs:   usesType(d, design.NodeBreadcrumbs),
		Locales:       usesType(d, design.NodeLanguageSwitcher),
		PageLanguages: hasLocales(d),
		ToTop:         d.Tokens.ScrollToTop, Site: site, Videos: videos, SEO: shipSEO(put, src),
		MenuActive:  currentMenu,
		ImageHooks:  themeImageSizesPHP(src.PreparedImages),
		PhoneScroll: usesNode(d, func(n design.Node) bool { return stylecss.PhoneColumnScrollClass(n) != "" }),
		FAQ:         usesNode(d, func(n design.Node) bool { return n.FAQMode() != "" }),
		CardFilter:  d.FiltersCards(),
		Choice:      usesNode(d, choice.Uses),
		Tabs:        usesNode(d, tabs.Uses),
		Downloads:   usesNode(d, design.Node.SavesDownload),
		VisitorList: usesNode(d, func(n design.Node) bool { _, active := n.VisitorListOptions(); return active }),
		PricingBilling: usesNode(d, func(n design.Node) bool {
			p, active := n.Pricing()
			return active && nativePricingBillingClass(p) != ""
		}),
	}
	f.Backgrounds = shipBackgrounds(put, src)
	if f.PricingBilling {
		put(pricingBillingScript, pricingBillingJS)
		put(pricingBillingStyle, pricingBillingCSS)
	}
	if f.FAQ {
		put("studiora-faq.php", faqView)
	}
	if f.Choice {
		put(choice.Script, []byte(choice.JS))
	}
	if f.Tabs {
		put(tabs.Script, []byte(tabs.JS))
	}
	if f.CardFilter {
		put(cardfilter.Script, []byte(cardfilter.JS))
	}
	if f.VisitorList {
		put(visitorlist.Script, []byte(visitorlist.JS))
		put(visitorlist.Style, []byte(visitorlist.CSS))
		put("studiora-visitor-native.js", visitorNativeBridge)
		put("studiora-visitor-list.php", visitorListHook)
	}
	if f.PageLanguages {
		put("studiora-page-language.php", localePage)
	}
	if f.Locales {
		put("studiora-locales.php", localeView)
	}
	if f.any() {
		put("functions.php", []byte(functionsPHP(src.Slug, themeVersion(src), f)))
	}
	// Each widget area is a template part the site owner fills in the Site
	// Editor; its default content is the area's children.
	for _, a := range areas(d) {
		w := writer()
		w.nodes(a.Children)
		put("parts/"+areaSlug(a)+".html", []byte(w.b.String()))
	}
	for name, data := range patterns {
		put(name, data)
	}
	return bundle, nil
}

func themeVersion(src ports.Source) string {
	if src.Version != "" {
		return src.Version
	}
	if v := src.Design.Meta.Version; v != "" {
		return v
	}
	return "0.1.0"
}

func styleCSS(src ports.Source) string {
	version := themeVersion(src)
	clean := func(s string) string { return strings.NewReplacer("*/", "", "\n", " ", "\r", " ").Replace(s) }
	return fmt.Sprintf(`/*
Theme Name: %s
Description: %s
Author: %s
Version: %s
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
License: GNU General Public License v2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Text Domain: %s
*/
`, clean(src.Name), clean(src.Design.Meta.Description), clean(src.Design.Meta.Author), clean(version), src.Slug)
}

// themeJSON maps design tokens onto theme.json version 3.
func themeJSON(d *design.Document, assetSize func(string) (int64, bool), hasBackgroundVideo bool) ([]byte, error) {
	t := d.Tokens
	palette := []map[string]string{}
	for _, c := range t.Colors {
		palette = append(palette, map[string]string{"slug": c.Slug, "name": c.Name, "color": c.Value})
	}
	fonts := []map[string]any{}
	for _, f := range t.Fonts {
		family := map[string]any{"slug": f.Slug, "name": f.Name, "fontFamily": f.Stack}
		if face, ok := stylecss.FontSourceBySize(f, assetSize); ok {
			family["fontFamily"] = face.Stack(f.Stack)
			family["fontFace"] = []map[string]any{{
				"fontFamily": face.Family, "fontStyle": "normal", "fontWeight": "400",
				"fontDisplay": "swap", "src": []string{"file:./" + face.Source},
			}}
		}
		fonts = append(fonts, family)
	}
	sizes := []map[string]string{}
	for _, s := range t.FontSizes {
		sizes = append(sizes, map[string]string{"slug": s.Slug, "name": s.Name, "size": s.Value})
	}
	spacing := []map[string]string{}
	for _, s := range t.Spacing {
		spacing = append(spacing, map[string]string{"slug": s.Slug, "name": s.Name, "size": s.Value})
	}
	parts := []map[string]string{}
	for _, p := range d.Parts {
		parts = append(parts, map[string]string{"name": p.ID, "title": p.Name, "area": wpArea(p.Area)})
	}
	for _, a := range areas(d) {
		title := a.Prop("label")
		if title == "" {
			title = a.Prop("name")
		}
		parts = append(parts, map[string]string{"name": areaSlug(a), "title": title, "area": "uncategorized"})
	}
	customTemplates := []map[string]any{}
	for _, tpl := range d.Templates {
		switch tpl.ID {
		case "index", "page", "front-page", "home", "single", "archive", "404", "search":
		default:
			customTemplates = append(customTemplates, map[string]any{"name": tpl.ID, "title": tpl.Name, "postTypes": []string{"page"}})
		}
	}
	settings := map[string]any{
		"appearanceTools": true,
		"layout":          map[string]string{"contentSize": t.ContentWidth, "wideSize": t.WideWidth},
		"color":           map[string]any{"defaultPalette": false, "palette": palette},
		"typography": map[string]any{
			"fluid": false, "defaultFontSizes": false, "fontFamilies": fonts, "fontSizes": sizes,
		},
	}
	if len(spacing) > 0 {
		settings["spacing"] = map[string]any{"defaultSpacingSizes": false, "spacingSizes": spacing}
	}
	styles := designStyles(t)
	css := customCSS(d) + stylecss.ImageTextCSS(d) + stylecss.SectionCSS(d) + stylecss.PhotoLabelCSS(d)
	if hasBackgroundVideo {
		css += stylecss.BackgroundVideoCSS
	}
	if css != "" {
		styles["css"] = css
	}
	doc := map[string]any{
		"$schema":       "https://schemas.wp.org/wp/6.6/theme.json",
		"version":       3,
		"settings":      settings,
		"styles":        styles,
		"templateParts": parts,
	}
	if len(customTemplates) > 0 {
		doc["customTemplates"] = customTemplates
	}
	return json.MarshalIndent(doc, "", "\t")
}

// designStyles applies the schema 1 roles on top of the configured presets.
// The HTML compiler uses the same roles and fallback values.
func designStyles(t design.Tokens) map[string]any {
	preset := presetVar
	size := func(slug, fallback string) string {
		for _, s := range t.FontSizes {
			if s.Slug == slug {
				return preset("font-size", slug)
			}
		}
		return fallback
	}
	headingFont := t.Base.HeadingFont
	if headingFont == "" {
		headingFont = t.Base.Font
	}
	lineHeight := t.Base.LineHeight
	if lineHeight == "" {
		lineHeight = "1.6"
	}
	typography := func(font, size, weight, leading string) map[string]string {
		out := map[string]string{"fontFamily": preset("font-family", font), "fontWeight": weight, "lineHeight": leading}
		if size != "" {
			out["fontSize"] = size
		}
		return out
	}
	box := func(vertical, horizontal string) map[string]string {
		return map[string]string{"top": vertical, "right": horizontal, "bottom": vertical, "left": horizontal}
	}
	zeroMargins := map[string]any{"margin": map[string]string{"top": "0", "bottom": "0"}}
	// Preserve the layout engine's top margin on subsequent blocks. A
	// per-block margin-top rule overrides the global blockGap cascade.
	noBottomMargin := map[string]any{"margin": map[string]string{"bottom": "0"}}
	link := func(decoration string) map[string]any {
		return map[string]any{
			"color":      map[string]string{"text": "inherit"},
			"typography": map[string]string{"textDecoration": decoration},
		}
	}
	border := func(color string) map[string]string {
		return map[string]string{"color": color, "radius": "4px", "style": "solid", "width": "2px"}
	}

	bodySize := size("medium", "1rem")
	titleSize := size("large", "1.5rem")
	body := typography(t.Base.Font, bodySize, "400", lineHeight)
	button := typography(t.Base.Font, bodySize, "400", lineHeight)
	button["textDecoration"] = "none"
	button["textAlign"] = "center"
	padding := map[string]any{"padding": box(".6em", "1.2em")}
	background := preset("color", t.Base.Background)
	text := preset("color", t.Base.Text)
	navLink := link("none")
	navLink[":hover"] = map[string]any{"typography": map[string]string{"textDecoration": "underline"}}
	elements := map[string]any{
		"heading": map[string]any{"typography": typography(headingFont, "", "700", "1.2"), "spacing": zeroMargins},
		"link":    link("underline"),
		"button": map[string]any{
			"color":  map[string]string{"background": text, "text": background},
			"border": border(text), "spacing": padding, "typography": button,
		},
	}
	sizes := []string{size("huge", titleSize), titleSize, bodySize, bodySize, bodySize, size("small", ".875rem")}
	for i, s := range sizes {
		elements[fmt.Sprintf("h%d", i+1)] = map[string]any{"typography": map[string]string{"fontSize": s}}
	}
	return map[string]any{
		"color":      map[string]string{"background": background, "text": text},
		"typography": body,
		"spacing":    map[string]any{"blockGap": "1.5rem", "padding": box("0", "0")},
		"elements":   elements,
		"blocks": map[string]any{
			"core/paragraph": map[string]any{"spacing": noBottomMargin},
			"core/site-title": map[string]any{
				"typography": typography(t.Base.Font, titleSize, "700", lineHeight),
				"spacing":    noBottomMargin,
				"elements":   map[string]any{"link": link("none")},
			},
			"core/navigation": map[string]any{
				"typography": body,
				"spacing":    map[string]string{"blockGap": "1rem"},
				"elements":   map[string]any{"link": navLink},
			},
			"core/columns": map[string]any{
				"spacing": map[string]any{"blockGap": "2rem", "margin": map[string]string{"bottom": "0"}},
			},
			"core/button": map[string]any{"variations": map[string]any{
				"outline": map[string]any{
					"color":  map[string]string{"text": "currentColor", "background": "transparent"},
					"border": border("currentColor"), "spacing": padding,
				},
			}},
		},
	}
}

func (Target) compilePlugin(src ports.Source) ([]export.Bundle, error) {
	if _, ok := src.Files[MainFile]; !ok {
		return nil, fmt.Errorf("plugin folder is missing %s", MainFile)
	}
	files := map[string][]byte{}
	for _, p := range sortedKeys(src.Files) {
		if export.Excluded(p) {
			continue
		}
		files[path.Join(src.Slug, p)] = src.Files[p]
	}
	version := HeaderValue(src.Files[MainFile], "Version")
	return []export.Bundle{{Kind: export.KindPlugin, Root: src.Slug, Version: version, Files: files}}, nil
}

// PersonalizePlugin rewrites a plugin starter for the project.
func (Target) PersonalizePlugin(files map[string][]byte, name, slug string) (map[string][]byte, error) {
	out := make(map[string][]byte, len(files))
	for p, data := range files {
		b, _, err := PersonalizePluginFile(p, data, name, slug)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", p, err)
		}
		out[p] = b
	}
	if _, ok := out[MainFile]; !ok {
		return nil, fmt.Errorf("plugin starter has no %s", MainFile)
	}
	return out, nil
}
