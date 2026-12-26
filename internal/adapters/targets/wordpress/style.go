package wordpress

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/choice"
	"studiora/internal/adapters/targets/consent"
	"studiora/internal/adapters/targets/form"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/adapters/targets/totop"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

// Style properties (schema batch S1) on WordPress. Core blocks have no
// per-device styles, so a styled node's block carries a class (className)
// and theme.json styles.css holds the rules, the same rules the canvas and
// the static site use. theme.json custom CSS needs no plugin, so the theme
// keeps its look on a fresh WordPress.
//
// Selectors start with :root so they outrank WordPress's own block and
// element styles (mostly :root :where(...), specificity 0,1,0).

var styleOpts = stylecss.Options{ColumnAlignmentImportant: true, ImageFigure: true, CentredFlow: ".is-layout-constrained", ContentWidth: "var(--wp--style--global--content-size)", Vars: stylecss.Vars{
	Color:   func(s string) string { return presetVar("color", s) },
	Font:    func(s string) string { return presetVar("font-family", s) },
	Size:    func(s string) string { return presetVar("font-size", s) },
	Spacing: func(s string) string { return presetVar("spacing", s) },
}}

var wpElementSelectors = map[string]string{
	"link":                 ":root a:where(:not(.wp-element-button))",
	"link:hover":           ":root a:where(:not(.wp-element-button)):hover",
	"button":               ":root .wp-block-button:not(.is-style-outline, .is-style-text) .wp-block-button__link",
	"button:hover":         ":root .wp-block-button:not(.is-style-outline, .is-style-text) .wp-block-button__link:hover",
	"button-outline":       ":root .wp-block-button.is-style-outline .wp-block-button__link",
	"button-outline:hover": ":root .wp-block-button.is-style-outline .wp-block-button__link:hover",
	"button-text":          ":root .wp-block-button.is-style-text .wp-block-button__link",
	"button-text:hover":    ":root .wp-block-button.is-style-text .wp-block-button__link:hover",
	"heading":              ":root :is(h1, h2, h3, h4, h5, h6)",
	"h1":                   ":root h1", "h2": ":root h2", "h3": ":root h3", "h4": ":root h4", "h5": ":root h5", "h6": ":root h6",
	"site-title": ":root .wp-block-site-title", "menu": ":root .wp-block-navigation",
	"paragraph": ":root p:where(:not(.wp-block-site-title, .site-tagline, .copyright, .wp-block-quote p))",
	"quote":     ":root .wp-block-quote", "separator": ":root .wp-block-separator", "list": ":root .wp-block-list",
	"table": ":root .wp-block-table", "table-header": ":root .wp-block-table :where(thead) th",
	"widget":           ":root :where(.wp-block-template-part.area) > :where(*)",
	"widget-title":     ":root :where(.wp-block-template-part.area) :where(h1, h2, h3, h4, h5, h6)",
	"post-title":       ":root .studiora-post-title",
	"post-title:hover": ":root .studiora-post-title > a:hover",
	"post-meta":        ":root .studiora-post-meta",
	"breadcrumbs":      ":root .studiora-breadcrumbs",
	"pagination":       ":root .studiora-pagination",
}

func elementNodeType(key string) design.NodeType {
	if key == "quote" {
		return design.NodeQuote
	}
	return ""
}

// withoutAssets moves the entire image stack to studiora-assets.css when
// it uses a local image. Inline CSS cannot resolve theme-relative URLs.
func withoutAssets(props map[string]string) map[string]string {
	assetLayers := assetProps(props)
	out := map[string]string{}
	for k, v := range props {
		base, _ := design.SplitProp(k)
		if _, moved := assetLayers[k]; moved || unshippableBackgroundImage(base, v) {
			continue
		}
		out[k] = v
	}
	return out
}

func unshippableBackgroundImage(prop, value string) bool {
	return prop == "backgroundImage" && strings.HasPrefix(value, design.AssetPrefix) && themeAsset(value) == ""
}

// nodeSelector is where a node's style goes: buttons style their link, as
// the canvas does, everything else its block wrapper.
func nodeSelector(n design.Node, class string) string {
	if n.Type == design.NodeButton {
		// One button's own look outranks the site-wide Buttons style.
		return ":root ." + class + ".wp-block-button .wp-block-button__link"
	}
	return ":root ." + class
}

// linkReach gives the link colour to the links WordPress keeps from it, as
// the canvas does: there every <a> takes the element layer's link colour
// unless a rule of that layer is more specific. Core Navigation sets its
// links to inherit at (0,2,0), above the global link rule, and the outline
// and text button styles colour themselves with currentColor.
func linkReach(b *strings.Builder, t design.Tokens) {
	for _, state := range []string{"", ":hover"} {
		color := map[string]string{}
		for k, v := range t.Elements["link"+state] {
			if base, _ := design.SplitProp(k); base == "color" {
				color[k] = v
			}
		}
		if len(color) == 0 {
			continue
		}
		styleOpts.Rules(b, t, "", ":root .wp-block-navigation a.wp-block-navigation-item__content"+state, color)
		for _, style := range []string{"outline", "text"} {
			reached := map[string]string{}
			for k, v := range color {
				if _, own := t.Elements["button-"+style+state][k]; !own {
					reached[k] = v
				}
			}
			if len(reached) > 0 {
				styleOpts.Rules(b, t, "", ":root .wp-block-button.is-style-"+style+" > .wp-block-button__link:not(.has-text-color)"+state, reached)
			}
		}
	}
}

// textButtonCSS draws the Text style, which core buttons do not have.
const textButtonCSS = `:root .wp-block-button.is-style-text .wp-block-button__link { padding: 0; border: 0; border-radius: 0; background: transparent; color: inherit; text-align: start; text-decoration: underline; text-underline-offset: .25em; }
`

// customCSS is theme.json styles.css: body, element defaults, node styles.
func customCSS(d *design.Document) string {
	var b strings.Builder
	t := d.Tokens
	b.WriteString(layoutCSS(d))
	if d.UsesAdaptiveGrid() {
		b.WriteString(`.studiora-adaptive-grid:where(.is-layout-grid) { min-inline-size: 0; overflow-wrap: anywhere; }
.studiora-adaptive-grid:where(.is-layout-grid) > * { min-inline-size: 0; }
`)
	}
	b.WriteString(stylecss.FooterFlowCSS(".wp-site-blocks", ":is(main, .wp-block-post-content, .with-sidebar)", "var(--wp-admin--admin-bar--height, 0px)"))
	b.WriteString(stylecss.RegionGapCSS(d.Tokens, ":root .wp-site-blocks > header + *, :root .wp-site-blocks > div:not(.studiora-header-overlay):has(> header) + *, :root .wp-site-blocks > footer"))
	// WordPress's global root block gap should not detach an optional site strip from its immediate neighbor.
	b.WriteString(stylecss.OuterStripFlowCSS(":root .wp-site-blocks"))
	b.WriteString(depthLayoutCSS(d))
	if usesType(d, design.NodeBreadcrumbs) {
		b.WriteString(breadcrumbsCSS)
	}
	if usesType(d, design.NodeTable) {
		// Core draws a 3px line under the header row.
		b.WriteString(":root .wp-block-table thead { border-block-end-width: 1px; }\n")
		small := ".875rem"
		if _, ok := t.Size("small"); ok {
			small = presetVar("font-size", "small")
		}
		b.WriteString(":root .wp-block-table > figcaption { margin-block: 0; padding-block-start: .5rem; font-size: " + small + "; text-align: center; }\n")
	}
	if usesType(d, design.NodeDetails) {
		b.WriteString(":root .wp-block-details > summary + * { margin-block-start: .75rem; }\n")
	}
	if usesType(d, design.NodeColumn) {
		// Core counts a column's padding on top of its width.
		b.WriteString(".wp-block-column { box-sizing: border-box; }\n")
	}
	if usesNode(d, design.Node.TextButton) {
		b.WriteString(textButtonCSS)
	}
	if usesNode(d, stylecss.StylesToggles) {
		b.WriteString(styleOpts.ToggleCSS(t))
	}
	if usesNode(d, func(n design.Node) bool { return stylecss.TableLinesClass(n) != "" }) {
		b.WriteString(stylecss.TableLinesCSS)
	}
	if usesNode(d, form.Uses) {
		b.WriteString(form.CSS(styleOpts.Vars.Color(t.Base.Text), styleOpts.Vars.Color(t.Base.Background)))
	}
	if usesNode(d, choice.Uses) {
		b.WriteString(choice.CSS(styleOpts.Vars.Color(t.Base.Text), styleOpts.Vars.Color(t.Base.Background)))
	}
	if d.ChoosesBackground() {
		b.WriteString(backdrop.CSS)
	}
	if usesNode(d, tabs.Uses) {
		b.WriteString(tabs.CSS("var(--wp--style--block-gap)", styleOpts.Vars.Color(t.Base.Text), styleOpts.Vars.Color(t.Base.Background)))
	}
	if d.FiltersCards() {
		b.WriteString(cardfilter.CSS)
	}
	if d.OpensPhotos() {
		b.WriteString(photoviewer.CSS)
	}
	b.WriteString(menuPanelCSS(d))
	b.WriteString(stylecss.StickyHeaderCSS(d))
	if d.MarksActiveMenuItems() {
		b.WriteString(stylecss.MenuActiveCSS(menuActive))
		// A Mega panel opens right under its item, so leave room for the line.
		// The item's padding keeps the pointer on it across that gap.
		b.WriteString(":root " + megaBarList + ":is(.menu-active-line *) > .wp-block-navigation-item { padding-block-end: .4rem; }\n")
		b.WriteString(":root " + megaBarList + ":is(.menu-active-line *) > .has-child > .wp-block-navigation__submenu-container { margin-block-start: .4rem; }\n")
		b.WriteString(":root .menu-active-line:not(.is-vertical, .studiora-mega-menu) .wp-block-navigation__container:not(.is-menu-open *) > .has-child { padding-block-end: .4rem; margin-block-end: -.4rem; }\n")
	}
	if usesMegaMenu(d) {
		writeMegaCSS(&b)
	}
	if usesType(d, design.NodeIcon) {
		b.WriteString(".studiora-icon { display: inline-flex; line-height: 1; font-size: 1.5rem; }\n")
	}
	if usesType(d, design.NodeLanguageSwitcher) {
		b.WriteString(`.studiora-language-switcher ul { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; list-style: none; padding: 0; margin: 0; }
.studiora-language-switcher a { display: inline-block; padding: .35em .55em; }
.studiora-language-switcher a[aria-current="page"] { font-weight: 700; text-decoration: none; }
.studiora-language-switcher.is-codes ul { gap: 0; flex-wrap: nowrap; }
.studiora-language-switcher.is-codes a { text-decoration: none; }
.studiora-language-switcher.is-codes a:not([aria-current]) { opacity: .75; }
.studiora-language-switcher.is-codes a:not([aria-current]):is(:hover, :focus-visible) { opacity: 1; text-decoration: underline; }
`)
	}
	if t.ScrollToTop {
		b.WriteString(totop.CSS(":root ", presetVar("color", t.Base.Text), presetVar("color", t.Base.Background), t.ScrollToTopStyle))
	}
	b.WriteString(`:root .is-layout-constrained > .wp-block-post-content:where(:has(> :is(.wp-block-group, .wp-block-columns):is(.alignwide, .alignfull))) { max-width: none; }
`)
	b.WriteString(stylecss.ContentGutterCSS(
		".wp-site-blocks > main, .wp-block-post-content",
		"h1, h2, h3, h4, h5, h6, p, .studiora-contact, :is(.studiora-width-content, .wp-block-group.is-layout-constrained):not(main, .alignfull, .alignwide, :has(> .wp-block-post-content, > .with-sidebar))",
	))
	b.WriteString(stylecss.ContainerWidthCSS(
		":root .studiora-width-content:where(:not(.alignwide, .alignfull))",
		":root :where(.wp-block-group, .wp-block-columns).alignwide",
		":root :where(.wp-block-group, .wp-block-columns).alignfull",
		"--wp--style--global--content-size", "--wp--style--global--wide-size",
	))
	b.WriteString(stylecss.WaveDividerCSS(":root .wp-block-separator:where(.is-style-wave)"))
	if d.UsesDividerRecipes() {
		b.WriteString(stylecss.DividerRecipeCSS)
	}
	if d.UsesColumnSeparators() {
		b.WriteString(stylecss.ColumnSeparatorCSS)
	}
	if usesType(d, design.NodeMenu) {
		// The same 32px target as the menu button on the canvas and static site.
		b.WriteString(":root .wp-block-navigation__responsive-container-open { padding: .25rem; }\n")
	}
	if usesType(d, design.NodeDetails) {
		// The answer sits close to its question, as on the canvas. An element's
		// own margin comes later and wins.
		b.WriteString(":root .wp-block-details > :where(summary + *) { margin-block-start: .75rem; }\n")
	}
	if len(t.Body) > 0 {
		styleOpts.Rules(&b, t, "", ":root body", withoutAssets(t.Body))
	}
	for _, key := range design.ElementKeys {
		if m := t.Elements[key]; len(m) > 0 {
			styleOpts.Rules(&b, t, elementNodeType(key), wpElementSelectors[key], withoutAssets(m))
		}
	}
	if usesNode(d, design.UsesDirectionalIcon) {
		b.WriteString(stylecss.MirroredIconCSS)
	}
	if usesNode(d, stylecss.StylesToggles) {
		styleOpts.ToggleDefaults(&b, t)
	}
	linkReach(&b, t)
	writeFigureWidths(&b, d)
	if usesNode(d, func(n design.Node) bool { return n.GalleryLayout() != "" }) {
		b.WriteString(nativeGalleryCSS)
	}
	for _, r := range stylecss.Collect(d) {
		sel := nodeSelector(r.Node, r.Class)
		item := sel
		if r.Node.Type == design.NodeButton {
			item = ":root .wp-block-buttons:has(> ." + r.Class + ")"
		}
		n := r.Node
		n.Props = withoutAssets(n.Props)
		if n.Type == design.NodeButton {
			// The width belongs to the block around the link; the link fills it.
			// Otherwise a share like 100% is a share of the words alone.
			width := map[string]string{}
			for k, v := range n.Props {
				if base, _ := design.SplitProp(k); base == "boxWidth" {
					width[k], n.Props[k] = v, "100%"
				}
			}
			if len(width) > 0 {
				styleOpts.Rules(&b, t, "", ":root ."+r.Class+".wp-block-button", width)
			}
		}
		styleOpts.NodeRules(&b, t, n, sel, item)
		stylecss.AuthoredGutterRules(&b, sel, n)
		styleOpts.BackgroundRoomRules(&b, t, sel, r.Node)
	}
	stylecss.WriteEntranceKeyframes(&b, d)
	if consent.Uses(d) || consent.UsesRatio(d) {
		b.WriteString(consent.CSS)
	}
	return b.String()
}

// styleIssues reports style values WordPress output leaves out.
func styleIssues(src ports.Source) []design.Issue {
	d := src.Design
	var out []design.Issue
	report := func(path string, node design.NodeType, props map[string]string) {
		for _, k := range design.SortedKeys(props) {
			base, _ := design.SplitProp(k)
			if unshippableBackgroundImage(base, props[k]) {
				out = append(out, design.Issue{Path: path,
					Message: fmt.Sprintf("%s %q is not a file name WordPress can ship; rename it in Images.", k, props[k])})
			}
			if base != "backgroundVideo" || props[k] == "" {
				continue
			}
			if path != "tokens.body" && backgroundVideoBlock(node) == "" {
				out = append(out, design.Issue{Path: path, Message: fmt.Sprintf("%s is unavailable on a WordPress %s block; put it on a group around the block.", k, node)})
				continue
			}
			if _, problem := backgroundVideoSource(props[k], src.AssetSize); problem != "" {
				out = append(out, design.Issue{Path: path, Message: k + ": " + problem + "."})
			}
		}
	}
	report("tokens.body", "", d.Tokens.Body)
	for _, key := range sortedKeys(d.Tokens.Elements) {
		report("tokens.elements."+key, "", d.Tokens.Elements[key])
	}
	var visit func(string, []design.Node)
	visit = func(p string, ns []design.Node) {
		for i, n := range ns {
			np := fmt.Sprintf("%s/%d", p, i)
			report(np, n.Type, n.Props)
			visit(np, n.Children)
		}
	}
	for _, p := range d.Parts {
		visit("part:"+p.ID, p.Nodes)
	}
	for _, tpl := range d.Templates {
		visit("template:"+tpl.ID, tpl.Nodes)
	}
	for _, p := range d.Pages {
		visit("page:"+p.ID, p.Nodes)
	}
	return out
}

// classed adds a node's style class to a block's attributes and returns it
// for the saved markup ("" when the node has no style).
func classed(n design.Node, attrs map[string]any) string {
	c := strings.TrimSpace(stylecss.Class(n))
	for _, more := range []string{cardfilter.Class(n), photoviewer.Class(n), stylecss.SectionLanguagesClass(n)} {
		c = strings.TrimSpace(join(c, more))
	}
	if c == "" {
		return ""
	}
	if prev, ok := attrs["className"].(string); ok && prev != "" {
		attrs["className"] = prev + " " + c
	} else {
		attrs["className"] = c
	}
	return c
}

// join adds a class to a class list when it is set.
func join(classes, c string) string {
	if c == "" {
		return classes
	}
	return classes + " " + c
}

// usesType reports whether any part, template or page has a node of type.
func usesType(d *design.Document, nt design.NodeType) bool {
	return usesNode(d, func(n design.Node) bool { return n.Type == nt })
}

func usesNode(d *design.Document, matches func(design.Node) bool) bool {
	var walk func([]design.Node) bool
	walk = func(ns []design.Node) bool {
		for _, n := range ns {
			if matches(n) || walk(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Parts {
		if walk(p.Nodes) {
			return true
		}
	}
	for _, t := range d.Templates {
		if walk(t.Nodes) {
			return true
		}
	}
	for _, p := range d.Pages {
		if walk(p.Nodes) {
			return true
		}
	}
	return false
}
