package wordpress

import (
	"encoding/json"
	"fmt"
	"html"
	"sort"
	"strings"

	"studiora/internal/adapters/targets/choice"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

// blockWriter turns design nodes into WordPress block markup, the format of
// block theme templates and parts.
type blockWriter struct {
	doc            *design.Document
	year           int    // Source.Year, for copyright
	name           string // the site's name
	slug           string // the theme's slug, for pattern names
	live           bool
	language       string              // page locale, or project default for shared theme layout
	siteURL        string              // only set for portable content, where WordPress rewrites it
	assetURL       func(string) string // optional portable Media Library URL
	publicGallery  bool                // native lightbox only for published portable pages
	menuCurrent    map[string]int      // the section marked for each page, in a menu that marks
	menuSection    int                 // the top-level menu item being written
	menuClick      bool                // submenus of this menu open on a click
	inGallery      bool                // inside a configured gallery, whose photos may have a crop
	downloadSource *ports.Source
	downloadURL    func(string) string
	// patterns collects theme patterns for images from the design's
	// assets (assets.go); nil writes them nowhere.
	patterns    map[string][]byte
	tpl         *design.Template // the template being written, if any
	nextQueryID func() int       // allocated across all theme templates
	b           strings.Builder
}

// attrJSON serialises block attributes the way WordPress does, so the
// comment delimiter can never be closed early: --, <, >, & and quotes are
// escaped as unicode sequences.
func attrJSON(attrs map[string]any) string {
	if len(attrs) == 0 {
		return ""
	}
	raw, _ := json.Marshal(attrs) // Go escapes <, > and & already
	// Escapes are spelled with a backslash constant so no tool or editor
	// turns them back into the characters they replace.
	const bs = `\`
	s := strings.ReplaceAll(string(raw), "--", bs+"u002d"+bs+"u002d")
	s = strings.ReplaceAll(s, bs+`"`, bs+"u0022")
	return " " + s
}

func (w *blockWriter) open(name string, attrs map[string]any) {
	fmt.Fprintf(&w.b, "<!-- wp:%s%s -->", name, attrJSON(attrs))
}
func (w *blockWriter) close(name string) { fmt.Fprintf(&w.b, "<!-- /wp:%s -->", name) }
func (w *blockWriter) void(name string, attrs map[string]any) {
	fmt.Fprintf(&w.b, "<!-- wp:%s%s /-->", name, attrJSON(attrs))
}
func (w *blockWriter) raw(s string) { w.b.WriteString(s) }

func (w *blockWriter) nodes(nodes []design.Node) {
	for i := 0; i < len(nodes); i++ {
		if n := nodes[i]; n.Type == design.NodePostList {
			end := i + 1
			for end < len(nodes) && nodes[end].Type == design.NodePagination {
				end++
			}
			w.postList(n, nodes[i+1:end])
			i = end - 1
		} else {
			w.node(n)
		}
		w.b.WriteByte('\n')
	}
}

// pageURL is the permalink of a design page on WordPress with pretty
// permalinks (the blueprint and the content importer set /%postname%/).
func (w *blockWriter) pageURL(id string) string {
	p, ok := w.doc.Page(id)
	if !ok || p.Home {
		return w.siteURL + "/"
	}
	return w.siteURL + "/" + p.Slug + "/"
}

func esc(s string) string { return html.EscapeString(s) }

func (w *blockWriter) node(n design.Node) {
	if code, _ := design.MediaPlaceholder(n); code != "" || design.SectionSampleCopy(n) {
		return
	}
	switch n.Type {
	case design.NodeGroup:
		w.group(n)
	case design.NodeColumns:
		attrs := map[string]any{}
		width := blockContainerWidth(n, attrs)
		mobileClass := ""
		if n.Prop("mobileColumns") == "keep" {
			attrs["isStackedOnMobile"] = false
			mobileClass = "is-not-stacked-on-mobile"
		}
		mobilePairs := stylecss.PhoneColumnPairsClass(n)
		separators := stylecss.ColumnSeparatorClass(n)
		decoration := mobilePairs
		if scroll := stylecss.PhoneColumnScrollClass(n); scroll != "" {
			decoration = scroll
		}
		decoration = strings.TrimSpace(join(decoration, strings.TrimSpace(join(separators, join(stylecss.TabletColumnsClass(n), stylecss.EqualCardsClass(n))))))
		if decoration != "" {
			if prev, _ := attrs["className"].(string); prev != "" {
				attrs["className"] = join(prev, decoration)
			} else {
				attrs["className"] = decoration
			}
		}
		if g := n.Prop("gap"); g != "" && !n.VariesPerDevice("gap") {
			attrs["style"] = map[string]any{"spacing": map[string]any{"blockGap": map[string]string{"top": g, "left": g}}}
		}
		c := classed(n, attrs)
		id := blockAnchor(n.Prop("anchor"), attrs)
		w.open("columns", attrs)
		w.raw(`<div class="` + join(join(join(join("wp-block-columns", mobileClass), width), decoration), c) + `"` + id + `>`)
		w.nodes(n.Children)
		w.raw(`</div>`)
		w.close("columns")
	case design.NodeColumn:
		attrs := map[string]any{}
		style := ""
		if width := n.Prop("width"); width != "" {
			attrs["width"] = width
			style = ` style="flex-basis:` + esc(width) + `"`
		}
		c := classed(n, attrs)
		id := blockAnchor(n.Prop("anchor"), attrs)
		w.open("column", attrs)
		w.raw(`<div class="` + join("wp-block-column", c) + `"` + style + id + `>`)
		w.nodes(n.Children)
		w.raw(`</div>`)
		w.close("column")
	case design.NodeLanguageSwitcher:
		w.languageSwitcher(n)
	case design.NodeContactForm:
		w.contact(n)
	case design.NodeSpacer:
		h := n.Prop("height")
		if n.DividerRecipe() && n.Prop("dividerSpace") != "" && w.doc != nil {
			h = design.DividerGap(w.doc.Tokens, n.Prop("dividerSpace"))
		}
		attrs := map[string]any{"height": h}
		c := classed(n, attrs)
		id := blockAnchor(n.Prop("anchor"), attrs)
		w.open("spacer", attrs)
		w.raw(`<div style="height:` + esc(h) + `" aria-hidden="true" class="` + join("wp-block-spacer", c) + `"` + id + `></div>`)
		w.close("spacer")
	case design.NodeHeading:
		level := n.Prop("level")
		if level == "" {
			level = "2"
		}
		attrs := map[string]any{}
		if level != "2" {
			attrs["level"] = atoi(level)
		}
		class := "wp-block-heading"
		if a := n.Prop("align"); a != "" {
			attrs["textAlign"] = a
			class += " has-text-align-" + a
		}
		class = classWithLabelIcon(n, attrs, join(class, classed(n, attrs)))
		id := blockAnchor(n.Prop("anchor"), attrs)
		w.open("heading", attrs)
		w.raw(fmt.Sprintf(`<h%s class="%s"%s>%s</h%s>`, level, class, id, richText(n), level))
		w.close("heading")
	case design.NodeParagraph:
		attrs := map[string]any{}
		class := ""
		if a := n.Prop("align"); a != "" {
			attrs["align"] = a
			class = "has-text-align-" + a
		}
		if c := classed(n, attrs); c != "" {
			class = strings.TrimSpace(join(class, c))
		}
		class = classWithLabelIcon(n, attrs, class)
		tag := "<p"
		if class != "" {
			tag += ` class="` + class + `"`
		}
		tag += blockAnchor(n.Prop("anchor"), attrs) + ">"
		w.open("paragraph", attrs)
		w.raw(tag + richText(n) + "</p>")
		w.close("paragraph")
	case design.NodeButton:
		href := n.Prop("url")
		if pg := n.Prop("page"); pg != "" {
			href = w.pageURL(pg)
			if anchor := n.Prop("pageAnchor"); anchor != "" && href != "" && href != "#" {
				href += "#" + anchor
			}
		}
		attrs, class, target := map[string]any{}, "wp-block-button", ""
		if name, opens := n.DownloadButton(); name != "" {
			if w.downloadURL == nil {
				return
			}
			href = w.downloadURL(name)
			if opens {
				target = ` target="_blank" rel="noopener"`
			} else {
				attrs["className"] = "studiora-download"
				class += " studiora-download"
			}
		}
		if s := n.Prop("style"); s == "outline" || s == "text" {
			attrs["className"] = strings.TrimSpace(classNameOf(attrs) + " is-style-" + s)
			class += " is-style-" + s
		}
		if n.Prop("sendChoices") == "true" {
			attrs["className"] = strings.TrimSpace(classNameOf(attrs) + " " + choice.Sends)
			class += " " + choice.Sends
		}
		class = classWithLabelIcon(n, attrs, join(class, classed(n, attrs)))
		id := blockAnchor(n.Prop("anchor"), attrs)
		w.open("buttons", nil)
		w.raw(`<div class="wp-block-buttons">`)
		w.open("button", attrs)
		w.raw(fmt.Sprintf(`<div class="%s"%s><a class="wp-block-button__link wp-element-button" href="%s"%s>%s</a></div>`, class, id, esc(href), target, esc(n.Prop("text"))))
		w.close("button")
		w.raw(`</div>`)
		w.close("buttons")
	case design.NodeImage:
		write := func(w *blockWriter, src string) {
			attrs := map[string]any{}
			c := classed(n, attrs)
			if label := stylecss.PhotoLabelClass(n); label != "" {
				c = strings.TrimSpace(join(c, label))
				attrs["className"] = c
			}
			class, style := "wp-block-image", imageShape(n, attrs)
			if w.inGallery {
				style = append(style, galleryShape(n, attrs)...)
			}
			if sized := figureWidthClass(n); sized != "" {
				c = strings.TrimSpace(join(c, sized))
				attrs["className"] = c
			} else if width := n.Prop("width"); width != "" && !n.VariesPerDevice("width") {
				attrs["width"] = width
				class += " is-resized"
				style = append(style, "width:"+width)
			}
			styleAttr := ""
			if len(style) > 0 {
				styleAttr = ` style="` + esc(strings.Join(style, ";")) + `"`
			}
			id := blockAnchor(n.Prop("anchor"), attrs)
			w.open("image", attrs)
			w.raw(fmt.Sprintf(`<figure class="%s"%s><img src="%s" alt="%s"%s/>`, join(class, c), id, esc(src), esc(n.Prop("alt")), styleAttr))
			if caption := n.Prop("caption"); strings.TrimSpace(caption) != "" {
				w.raw(`<figcaption class="wp-element-caption">` + esc(caption) + `</figcaption>`)
			}
			w.raw("</figure>")
			w.close("image")
		}
		if name := themeAsset(n.Prop("src")); name != "" {
			w.assetImage(name, write)
		} else {
			write(w, n.Prop("src"))
		}
	case design.NodeSiteTitle:
		// WordPress defaults to h1; the design uses a paragraph when no
		// level is specified, so a page title can be its only h1.
		attrs := map[string]any{"level": atoi(n.Prop("level"))}
		classed(n, attrs)
		dynamicAnchor(n, attrs)
		w.void("site-title", attrs)
	case design.NodeMenu:
		w.menu(n)
	case design.NodePart:
		w.templatePart(n)
	case design.NodeSiteLogo:
		w.siteLogo(n)
	case design.NodeSiteTagline:
		w.paragraph(n, "site-tagline", w.doc.Meta.Description)
	case design.NodeCopyright:
		w.paragraph(n, "copyright", design.CopyrightText(n, w.name, w.year))
	case design.NodeSocialLinks:
		w.socialLinks(n)
	case design.NodeDownloadList:
		w.downloadList(n)
	case design.NodeDescriptionList:
		w.descriptionList(n)
	case design.NodeList:
		w.list(n)
	case design.NodeDetails:
		w.details(n, stylecss.ToggleClass(n), n.Prop("summary"), n.Prop("open") == "true")
	case design.NodeForm:
		w.form(n)
	case design.NodeFormField:
		w.formField(n)
	case design.NodeChoice:
		w.choice(n)
	case design.NodeTabs:
		w.tabs(n)
	case design.NodeQuote:
		w.quote(n)
	case design.NodeSeparator:
		w.separator(n)
	case design.NodeVideo:
		w.video(n)
	case design.NodeMap, design.NodeEmbed:
		w.consentNode(n)
	case design.NodeIcon:
		w.icon(n)
	case design.NodeTable:
		w.table(n)
	case design.NodeContent:
		w.content(n)
	case design.NodeSlideshow:
		w.slideshow(n)
	case design.NodeArea:
		// The area class gives its widgets the canvas's flow spacing.
		attrs := map[string]any{"slug": areaSlug(n), "area": "uncategorized", "className": "area " + areaSlug(n)}
		classed(n, attrs)
		dynamicAnchor(n, attrs)
		w.void("template-part", attrs)
	case design.NodePageTitle:
		w.pageTitle(n)
	case design.NodePostTitle, design.NodePostDate, design.NodePostAuthor, design.NodePostCategories,
		design.NodePostExcerpt, design.NodePostImage, design.NodePostReadMore:
		w.postField(n)
	case design.NodeBreadcrumbs:
		w.breadcrumbs(n)
	}
}

// blockContainerWidth preserves WordPress's own Wide and Full toolbar attributes.
func blockContainerWidth(n design.Node, attrs map[string]any) string {
	class := stylecss.ContainerWidthClass(n)
	if class == "" {
		return ""
	}
	switch width := n.Prop("containerWidth"); width {
	case "wide", "full":
		// Let the native alignment control remain authoritative after export.
		attrs["align"] = width
		return "align" + width
	default:
		attrs["className"] = class
		return class
	}
}

func (w *blockWriter) group(n design.Node) {
	var render func()
	if n.GalleryLayout() != "" {
		defer func(outer bool) { w.inGallery = outer }(w.inGallery)
		w.inGallery = true
	}
	if w.publicGallery {
		if body, sources, ok := nativeGalleryBody(n, w.assetURL); ok {
			render = func() {
				for i, child := range n.Children {
					if i == body {
						w.groupWithContent(child, func() { w.nativeGallery(child.Children, sources, n.Prop("galleryColumns"), n.OpensPhotos()) })
					} else {
						w.node(child)
					}
					w.raw("\n")
				}
			}
		}
	}
	w.groupWithContent(n, render)
}

func (w *blockWriter) groupWithContent(n design.Node, render func()) {
	attrs := map[string]any{}
	tag := n.Prop("tag")
	if tag == "" {
		tag = "div"
	}
	if tag != "div" {
		attrs["tagName"] = tag
	}
	switch n.Prop("layout") {
	case "constrained":
		attrs["layout"] = map[string]any{"type": "constrained"}
	case "row", "wrap":
		l := map[string]any{"type": "flex", "flexWrap": "wrap"}
		if j := n.Prop("justify"); j != "" {
			l["justifyContent"] = map[string]string{"start": "left", "center": "center", "end": "right", "space-between": "space-between"}[j]
		}
		attrs["layout"] = l
	case "adaptive-grid":
		if minWidth, ok := n.AdaptiveGridMin(); ok {
			attrs["layout"] = map[string]any{"type": "grid", "minimumColumnWidth": fmt.Sprintf("%dpx", minWidth), "autoFit": true}
		}
	case "stack", "grid":
		// In a vertical layout WordPress uses verticalAlignment for the
		// main axis and justifyContent for the cross axis.
		// No justify in the design means none here either: the canvas
		// leaves a stack's main axis at its default, and an explicit "top"
		// makes WordPress write a justify-content the canvas does not have.
		vertical := map[string]string{
			"start": "top", "center": "center", "end": "bottom", "space-between": "space-between",
		}
		l := map[string]any{"type": "flex", "orientation": "vertical", "flexWrap": "nowrap", "justifyContent": "stretch"}
		if v := vertical[n.Prop("justify")]; v != "" {
			l["verticalAlignment"] = v
		}
		attrs["layout"] = l
	default:
		attrs["layout"] = map[string]any{"type": "default"}
	}
	classes := []string{join("wp-block-group", blockContainerWidth(n, attrs))}
	if c := classed(n, attrs); c != "" {
		classes = append(classes, c)
	}
	classesForSection := stylecss.SectionClasses(n)
	if _, ok := n.AdaptiveGridMin(); ok {
		classesForSection = join(classesForSection, "studiora-adaptive-grid")
	}
	if mode := n.FAQMode(); mode != "" {
		classesForSection = join(classesForSection, "studiora-faq-"+mode)
	}
	if c := strings.TrimSpace(join(stylecss.ImageTextClasses(n), classesForSection)); c != "" {
		previous, _ := attrs["className"].(string)
		attrs["className"] = strings.TrimSpace(join(previous, c))
		classes = append(classes, c)
	}
	var styles []string
	if c := n.Prop("color"); c != "" {
		attrs["textColor"] = c
		classes = append(classes, "has-"+presetSlug(c)+"-color")
	}
	if bg := n.Prop("background"); bg != "" {
		attrs["backgroundColor"] = bg
		classes = append(classes, "has-"+presetSlug(bg)+"-background-color")
	}
	if n.Prop("color") != "" {
		classes = append(classes, "has-text-color")
	}
	if n.Prop("background") != "" {
		classes = append(classes, "has-background")
	}
	spacing := map[string]any{}
	if g := n.Prop("gap"); g != "" {
		spacing["blockGap"] = g
	}
	if len(spacing) > 0 {
		attrs["style"] = map[string]any{"spacing": spacing}
	}
	id := blockAnchor(n.Prop("anchor"), attrs)
	w.open("group", attrs)
	styleAttr := ""
	if len(styles) > 0 {
		styleAttr = ` style="` + esc(strings.Join(styles, ";")) + `"`
	}
	w.raw(fmt.Sprintf(`<%s class="%s"%s%s>`, tag, strings.Join(classes, " "), styleAttr, id))
	if render != nil {
		render()
	} else if pricing, ok := n.Pricing(); ok && !pricing.Sample {
		placed := false
		for _, child := range n.Children {
			if !placed && child.SectionSlot() == "action" {
				w.tableWithClass(pricing.Table(), nativePricingBillingClass(pricing))
				placed = true
			}
			w.node(child)
		}
		if !placed {
			w.tableWithClass(pricing.Table(), nativePricingBillingClass(pricing))
		}
	} else if placement := n.SpannedGridPlacement(); placement != nil {
		for i, slot := range placement {
			child := n.Children[i]
			if !slot.Covered && !child.GridCellVacant() {
				w.node(child)
			}
		}
	} else {
		w.nodes(n.Children)
	}
	w.raw("</" + tag + ">")
	w.close("group")
}

// menu writes a Navigation block with the menu's links inline, so the theme
// carries its menu without depending on imported content.
func (w *blockWriter) menu(n design.Node) {
	if n.ResourceMenu() {
		w.resourceMenu(n)
		return
	}
	m, _ := w.doc.Menu(n.Prop("menu"))
	overlay := n.Prop("overlay")
	if overlay == "" {
		overlay = "mobile"
	}
	if overlay == "tablet" {
		// Core only knows phones; menuTabletCSS stretches that to tablets.
		overlay = "mobile"
	}
	attrs := map[string]any{
		"overlayMenu": overlay, "ariaLabel": m.Name,
		"overlayBackgroundColor": w.doc.Tokens.Base.Background,
		"overlayTextColor":       w.doc.Tokens.Base.Text,
	}
	gap := n.Prop("itemGap")
	if gap == "" && n.Prop("orientation") == "vertical" {
		gap = ".5rem" // the canvas's; a theme's block gap is wider
	}
	if gap != "" {
		attrs["style"] = map[string]any{"spacing": map[string]any{"blockGap": gap}}
	}
	if n.Prop("orientation") == "vertical" {
		attrs["layout"] = map[string]any{"type": "flex", "orientation": "vertical"}
	}
	if n.Prop("submenu") == "click" {
		attrs["openSubmenusOnClick"] = true
	}
	if n.Prop("submenu") == "mega" {
		attrs["className"] = megaMenuClass
		if n.Prop("panelBackdrop") == "dim" {
			attrs["className"] = megaMenuClass + " " + stylecss.MegaDim
		}
		attrs["className"] = join(attrs["className"].(string), stylecss.MegaPlaceClass(n))
	}
	if active := stylecss.MenuActiveClass(n); active != "" {
		mega, _ := attrs["className"].(string)
		attrs["className"] = strings.TrimSpace(mega + " " + active)
	}
	if rows := stylecss.MenuRowsClass(n); rows != "" {
		prior, _ := attrs["className"].(string)
		attrs["className"] = strings.TrimSpace(prior + " " + rows)
	}
	if n.Prop("overlay") == "tablet" {
		prior, _ := attrs["className"].(string)
		attrs["className"] = strings.TrimSpace(prior + " " + menuTabletClass)
	}
	classed(n, attrs)
	dynamicAnchor(n, attrs)
	w.open("navigation", attrs)
	w.menuCurrent = nil
	if n.MarksActiveItem() {
		w.menuCurrent = w.doc.MenuCurrentSections(m.Items)
	}
	w.menuClick = n.Prop("submenu") == "click"
	w.menuBranch(m.Items, true, n.Prop("submenu") == "mega")
	w.close("navigation")
}

func atoi(s string) int {
	n := 0
	fmt.Sscanf(s, "%d", &n)
	return n
}

// sortedKeys is used where deterministic output matters.
func sortedKeys[V any](m map[string]V) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func classNameOf(attrs map[string]any) string {
	name, _ := attrs["className"].(string)
	return name
}
