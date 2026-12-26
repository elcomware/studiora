package wordpress

import (
	"fmt"
	"hash/fnv"
	"path"
	"regexp"
	"strings"

	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/choice"
	"studiora/internal/adapters/targets/consent"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/adapters/targets/slideshow"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/adapters/targets/totop"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

// Design assets on WordPress (ADR 0014). The theme ships the design's files
// under assets/. Block templates are static markup and cannot know where
// the theme is installed, so:
//   - an image from the assets becomes a theme pattern (patterns/*.php)
//     whose src comes from get_theme_file_uri(), and the template refers to
//     it with a pattern block;
//   - background images from the assets go into studiora-assets.css, a
//     theme stylesheet with URLs relative to itself, which functions.php
//     loads on the site and in the editor.
// Both are plain theme features, so they work on a fresh WordPress without
// the companion plugin, wherever WordPress is installed.

const (
	assetCSS     = "studiora-assets.css"
	srcSentinel  = "STUDIORA-ASSET-SRC"
	assetPattern = "studiora-asset-"
)

// assetNameRe is the shape Studio gives asset files (studio.AssetName), safe
// inside a PHP string and a CSS url().
var assetNameRe = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]*$`)

// themeAsset returns the file name of an assets/ reference WordPress can
// ship, or "" when the value is not one.
func themeAsset(v string) string {
	name, ok := strings.CutPrefix(v, "assets/")
	if !ok || !assetNameRe.MatchString(name) || strings.Contains(name, "..") {
		return ""
	}
	return name
}

// assetImage writes an image block whose src is a design asset as a theme
// pattern and a pattern block pointing at it. write renders the block with
// the src it is given.
func (w *blockWriter) assetImage(name string, write func(w *blockWriter, src string)) {
	w.assetBlock([]string{"assets/" + name}, func(w *blockWriter, srcs []string) { write(w, srcs[0]) })
}

// withAssets writes a block that uses values (URLs or assets/ references).
// When any is a design asset, the block goes into a theme pattern where
// those values come from get_theme_file_uri(); otherwise it is written as
// it is.
func (w *blockWriter) withAssets(values []string, write func(w *blockWriter, srcs []string)) {
	for _, v := range values {
		if themeAsset(v) != "" {
			w.assetBlock(values, write)
			return
		}
	}
	write(w, values)
}

func (w *blockWriter) assetBlock(values []string, write func(w *blockWriter, srcs []string)) {
	if w.assetURL != nil {
		portable := append([]string(nil), values...)
		complete := true
		for i, value := range values {
			if name := themeAsset(value); name != "" {
				portable[i] = w.assetURL(name)
				if portable[i] == "" {
					complete = false
					break
				}
			}
		}
		if complete {
			write(w, portable)
			return
		}
	}
	inner := &blockWriter{doc: w.doc, year: w.year, name: w.name, slug: w.slug, patterns: w.patterns, language: w.language, inGallery: w.inGallery}
	srcs := make([]string, len(values))
	php := map[string]string{}
	names := []string{}
	for i, v := range values {
		srcs[i] = v
		if name := themeAsset(v); name != "" {
			sentinel := fmt.Sprintf("%s-%d-", srcSentinel, i)
			srcs[i] = sentinel
			php[sentinel] = fmt.Sprintf("<?php echo esc_url( get_theme_file_uri( 'assets/%s' ) ); ?>", name)
			names = append(names, name)
		}
	}
	write(inner, srcs)
	markup := inner.b.String()
	for sentinel, code := range php {
		markup = strings.ReplaceAll(markup, sentinel, code)
	}
	// The id is the hash of the final markup, file names included: two
	// blocks alike but for their files must not share one pattern.
	h := fnv.New32a()
	h.Write([]byte(markup))
	id := fmt.Sprintf("%s%08x", assetPattern, h.Sum32())
	file := fmt.Sprintf(`<?php
/**
 * Title: Studiora media %s
 * Slug: %s/%s
 * Inserter: no
 */
?>
%s
`, strings.Join(names, ", "), w.slug, id, markup)
	if w.patterns != nil {
		w.patterns["patterns/"+id+".php"] = []byte(file)
	}
	w.void("pattern", map[string]any{"slug": w.slug + "/" + id})
}

// assetProps keeps a complete image stack when it uses a theme-relative
// image, so responsive overrides and other layers cascade in one file.
func assetProps(props map[string]string) map[string]string {
	hasLocalImage := false
	for k, v := range props {
		if base, _ := design.SplitProp(k); base == "backgroundImage" && themeAsset(v) != "" {
			hasLocalImage = true
			break
		}
	}
	if !hasLocalImage {
		return nil
	}
	out := map[string]string{}
	for k, v := range props {
		base, _ := design.SplitProp(k)
		if stylecss.BackgroundLayerProp(base) && !unshippableBackgroundImage(base, v) {
			out[k] = v
		}
	}
	return out
}

// assetStylesheet is studiora-assets.css: the background-image rules that
// point into the theme's assets folder, relative to the stylesheet.
func assetStylesheet(d *design.Document, assetSize func(string) (int64, bool)) string {
	var b strings.Builder
	t := d.Tokens
	if m := assetProps(t.Body); len(m) > 0 {
		styleOpts.Rules(&b, t, "", ":root body", m)
	}
	for _, key := range design.ElementKeys {
		if m := assetProps(t.Elements[key]); len(m) > 0 {
			styleOpts.Rules(&b, t, elementNodeType(key), wpElementSelectors[key], m)
		}
	}
	for _, r := range stylecss.Collect(d) {
		if m := assetProps(stylecss.Props(r.Node)); len(m) > 0 {
			styleOpts.Rules(&b, t, r.Node.Type, nodeSelector(r.Node, r.Class), m)
		}
	}
	writeLabelIconCSS(&b, d, assetSize)
	if b.Len() == 0 {
		return ""
	}
	return "/* Generated by Studiora: decorative and background artwork. */\n" + b.String()
}

// functionsPHP loads the theme's own files: studiora-assets.css (design
// images as backgrounds) and studiora-slideshow.js (slideshow motion),
// each only when the design needs it.
// themeFeatures are the design features functions.php must load.
type themeFeatures struct {
	Scrollbar      bool // site-only viewport colours
	CSS            bool // studiora-assets.css (ADR 0014)
	Slideshow      bool // studiora-slideshow.js (ADR 0013)
	Consent        bool // studiora-consent.js (S6b)
	Anchors        bool // fallback anchors for dynamic blocks
	Breadcrumbs    bool
	Locales        bool // language switcher
	PageLanguages  bool // the language and direction of each page
	SEO            bool // native page metadata and sitemap integration
	FAQ            bool // native Details mode and public structured data
	VisitorList    bool
	CardFilter     bool
	PhotoViewer    bool
	Tabs           bool
	FoldedMenus    bool // sections of a phone menu open one at a time
	Choice         bool
	Backgrounds    bool // studiora-background.php, chosen group backgrounds
	PricingBilling bool
	ToTop          bool // the back-to-top button (R2), printed in the footer
	Site           siteThemeFiles
	Videos         themeVideos
	ImageHooks     string
	PhoneScroll    bool
	Downloads      bool
	MenuActive     string // marks the current page in menus (menu_active.go)
}

func (f themeFeatures) any() bool {
	return f.CSS || f.Scrollbar || f.Slideshow || f.Consent || f.Anchors || f.Breadcrumbs || f.Locales || f.PageLanguages || f.SEO || f.FAQ || f.VisitorList || f.CardFilter || f.PhotoViewer || f.Tabs || f.FoldedMenus || f.Choice || f.Backgrounds || f.Downloads || f.PricingBilling || f.ToTop || f.PhoneScroll || f.MenuActive != "" || f.Site.any() || f.Videos.any() || f.ImageHooks != ""
}

func functionsPHP(slug, version string, f themeFeatures) string {
	version = strings.ReplaceAll(version, "'", "")
	var b strings.Builder
	b.WriteString(`<?php
/**
 * Generated by Studiora. Loads the theme's own stylesheet and script for
 * design features that need them.
 */
`)
	if f.CSS || f.Scrollbar || f.Slideshow || f.Consent || f.PricingBilling || f.CardFilter || f.PhotoViewer || f.Tabs || f.FoldedMenus || f.Choice {
		b.WriteString("add_action( 'wp_enqueue_scripts', function () {\n")
		if f.CSS {
			fmt.Fprintf(&b, "\twp_enqueue_style( '%s-assets', get_theme_file_uri( '%s' ), array(), '%s' );\n", slug, assetCSS, version)
		}
		if f.Scrollbar {
			fmt.Fprintf(&b, "\twp_enqueue_style( '%s-scrollbar', get_theme_file_uri( 'studiora-scrollbar.css' ), array(), '%s' );\n", slug, version)
		}
		if f.Slideshow {
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-slideshow', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer' ) );\n", slug, slideshow.Script, version)
		}
		if f.Consent {
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-consent', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, consent.Script, version)
		}
		if f.CardFilter {
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-card-filter', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, cardfilter.Script, version)
		}
		if f.PhotoViewer {
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-photo-viewer', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, photoviewer.Script, version)
		}
		if f.Choice {
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-choice', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, choice.Script, version)
		}
		if f.Tabs {
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-tabs', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, tabs.Script, version)
		}
		if f.FoldedMenus {
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-menu', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, menuScript, version)
		}
		if f.PricingBilling {
			fmt.Fprintf(&b, "\twp_enqueue_style( '%s-pricing-billing', get_theme_file_uri( '%s' ), array(), '%s' );\n", slug, pricingBillingStyle, version)
			fmt.Fprintf(&b, "\twp_enqueue_script( '%s-pricing-billing', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, pricingBillingScript, version)
		}
		b.WriteString("} );\n")
	}
	if f.CSS {
		fmt.Fprintf(&b, "add_action( 'after_setup_theme', function () {\n\tadd_editor_style( '%s' );\n} );\n", assetCSS)
	}
	if f.ToTop {
		// Its styles are in theme.json; the link needs no script.
		fmt.Fprintf(&b, "add_action( 'wp_footer', function () {\n\techo '%s';\n} );\n", strings.ReplaceAll(totop.Markup, "'", `\'`))
	}
	if f.SEO {
		b.WriteString("require get_theme_file_path( 'studiora-seo.php' );\n")
	}
	if f.FAQ {
		b.WriteString("require get_theme_file_path( 'studiora-faq.php' );\n")
	}
	if f.Backgrounds {
		b.WriteString("require get_theme_file_path( '" + backgroundView + "' );\n")
	}
	if f.VisitorList {
		b.WriteString("require get_theme_file_path( 'studiora-visitor-list.php' );\n")
	}
	if f.PageLanguages {
		b.WriteString("require get_theme_file_path( 'studiora-page-language.php' );\n")
	}
	if f.Locales {
		b.WriteString("require get_theme_file_path( 'studiora-locales.php' );\n")
	}
	f.Site.writeHooks(&b, slug, f.CSS)
	f.Videos.writeHooks(&b)
	b.WriteString(f.ImageHooks)
	if f.PhoneScroll {
		b.WriteString(phoneColumnsPHP)
	}
	if f.Downloads {
		b.WriteString(downloadButtonPHP)
	}
	if f.MenuActive != "" {
		b.WriteString(f.MenuActive)
	}
	if f.Anchors {
		writeAnchorHook(&b)
	}
	if f.Breadcrumbs {
		writeBreadcrumbsHook(&b)
	}
	return b.String()
}

// shipAssets copies the design's asset files into the theme.
func shipAssets(b *export.Bundle, src ports.Source) {
	for _, name := range src.AssetNames() {
		if export.Excluded(name) || themeAsset("assets/"+name) == "" || path.Base(name) != name {
			continue
		}
		src.ShipAsset(b, path.Join(b.Root, "assets", name), name)
	}
}
