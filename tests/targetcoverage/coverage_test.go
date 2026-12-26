// Package targetcoverage guards features across every available target.
package targetcoverage

import (
	"bytes"
	"encoding/base64"
	"encoding/json"
	"image"
	"image/png"
	"maps"
	"path/filepath"
	"reflect"
	"slices"
	"strconv"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/bootstrap"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func registeredTargets(t *testing.T) []ports.Target {
	t.Helper()
	dir := t.TempDir()
	service, err := bootstrap.Build(bootstrap.Paths{Config: filepath.Join(dir, "config"), Cache: filepath.Join(dir, "cache")}, nil, nil)
	if err != nil {
		t.Fatalf("build the application target registry: %v", err)
	}
	t.Cleanup(service.Shutdown)
	out := []ports.Target{}
	for _, info := range service.Targets.List() {
		if info.Status == ports.TargetPlanned {
			continue
		}
		target, err := service.Targets.Get(info.ID)
		if err != nil {
			t.Fatalf("resolve registered target %s: %v", info.ID, err)
		}
		out = append(out, target)
	}
	if len(out) == 0 {
		t.Fatal("the application registered no available targets")
	}
	return out
}

const backgroundClip = "https://example.com/background.webm"

func TestEveryStylePropIsCompiledOrReported(t *testing.T) {
	type sample struct {
		value, declaration string
	}
	samples := map[string]sample{
		"background":               {"paper", "background-color: var("},
		"color":                    {"ink", "color: var("},
		"backgroundImage":          {"https://example.com/wall.png", `background-image: url("https://example.com/wall.png")`},
		"backgroundSize":           {"contain", "background-size: contain"},
		"backgroundPosition":       {"bottom", "background-position: bottom"},
		"backgroundWidth":          {"430px", "background-size: 430px auto"},
		"backgroundRepeat":         {"no-repeat", "background-repeat: no-repeat"},
		"backgroundInset":          {"24px", "background-position: right 24px center"},
		"slidesShown":              {"3", "--slides: 3"},
		"slideGap":                 {"24px", "--slide-gap: 24px"},
		"padding":                  {"7px 11px", "padding: 7px 11px"},
		"margin":                   {"13px 17px", "margin: 13px 17px"},
		"paddingTop":               {"2px", "padding-top: 2px"},
		"paddingRight":             {"3px", "padding-right: 3px"},
		"paddingBottom":            {"4px", "padding-bottom: 4px"},
		"paddingLeft":              {"5px", "padding-left: 5px"},
		"paddingX":                 {"6px", "padding-left: 6px; padding-right: 6px"},
		"paddingY":                 {"7px", "padding-top: 7px; padding-bottom: 7px"},
		"marginTop":                {"8px", "margin-top: 8px"},
		"marginRight":              {"9px", "margin-right: 9px"},
		"marginBottom":             {"10px", "margin-bottom: 10px"},
		"marginLeft":               {"11px", "margin-left: 11px"},
		"marginX":                  {"12px", "margin-left: 12px; margin-right: 12px"},
		"marginY":                  {"13px", "margin-top: 13px; margin-bottom: 13px"},
		"borderWidth":              {"3px", "border-width: 3px"},
		"borderStyle":              {"dashed", "border-style: dashed"},
		"borderColor":              {"accent", "border-color: var("},
		"borderRadius":             {"9px", "border-radius: 9px"},
		"shadow":                   {"medium", "box-shadow: " + design.Shadows["medium"]},
		"boxWidth":                 {"240px", "width: 240px"},
		"rowGap":                   {"32px", "row-gap: 32px"},
		"columnGap":                {"11px", "column-gap: 11px"},
		"boxHeight":                {"100px", "height: 100px"},
		"minWidth":                 {"80px", "min-width: 80px"},
		"maxHeight":                {"420px", "max-height: 420px"},
		"minHeight":                {"123px", "min-height: 123px"},
		"maxWidth":                 {"456px", "max-width: 456px"},
		"fontSize":                 {"27px", "font-size: 27px"},
		"fontFamily":               {"body", "font-family: var("},
		"fontWeight":               {"800", "font-weight: 800"},
		"lineHeight":               {"1.9", "line-height: 1.9"},
		"letterSpacing":            {"2px", "letter-spacing: 2px"},
		"maxFontSize":              {"6rem", "font-size: min(7vw, 6rem)"},
		"borderSides":              {"bottom", "border-width: 0 0 1px 0"},
		"textDecoration":           {"underline", "text-decoration: underline"},
		"textWrap":                 {"balance", "text-wrap: balance"},
		"textTransform":            {"uppercase", "text-transform: uppercase"},
		"textAlign":                {"right", "text-align: right"},
		"position":                 {"relative", "position: relative"},
		"offsetTop":                {"-9px", "top: -9px"},
		"offsetRight":              {"4px", "right: 4px"},
		"offsetBottom":             {"2rem", "bottom: 2rem"},
		"offsetLeft":               {"5%", "left: 5%"},
		"zIndex":                   {"9", "z-index: 9"},
		"advancedCss":              {"outline-offset: -2px; opacity: .85", "outline-offset: -2px; opacity: .85"},
		"hidden":                   {"true", "display: none"},
		"gradientFrom":             {"ink", "linear-gradient(135deg,"},
		"gradientTo":               {"accent", "linear-gradient(135deg,"},
		"gradientAngle":            {"135", "linear-gradient(135deg,"},
		"gradientType":             {"radial", "radial-gradient(circle at center,"},
		"gradientVia":              {"accent", ""},
		"gradientFromStop":         {"12", " 12%"},
		"gradientViaStop":          {"34", " 34%"},
		"gradientToStop":           {"87", " 87%)"},
		"imageFit":                 {"contain", "object-fit: contain"},
		"imageRatio":               {"16:9", "aspect-ratio: 16 / 9"},
		"imagePosition":            {"top left", "object-position: top left"},
		"texture":                  {"lines", design.TextureImage("lines", "light")},
		"textureOpacity":           {"37", design.TextureImageWithOpacity("lines", "light", "37")},
		"textureTone":              {"light", design.TextureImage("lines", "light")},
		"backgroundAttachment":     {"fixed", "background-attachment: fixed"},
		"backgroundOverlay":        {"ink", "color-mix(in srgb, var("},
		"backgroundOverlayOpacity": {"45", "45%, transparent)"},
		"backgroundVideo":          {backgroundClip, ""},
		"rotate":                   {"-17", "rotate: -17deg"},
		"animation":                {"rise", "animation-name: studiora-enter-rise"},
		"animationDelay":           {"600", "animation-delay: 600ms"},
		"appears":                  {"scrolled", "animation-timeline: scroll(root)"},
	}
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			for _, field := range slices.Sorted(maps.Keys(design.StyleProps)) {
				t.Run(field, func(t *testing.T) {
					s, ok := samples[field]
					if !ok {
						t.Fatal("design style key needs an output or Compatibility assertion")
					}
					src := source(t)
					props := map[string]string{field: s.value}
					switch field {
					case "background":
						props[field] = src.Design.Tokens.Base.Background
					case "color":
						props[field] = src.Design.Tokens.Base.Text
					case "borderColor":
						props[field] = src.Design.Tokens.Base.Text
					case "fontFamily":
						props[field] = src.Design.Tokens.Base.Font
					case "gradientFrom", "gradientTo", "gradientAngle":
						from, to := src.Design.Tokens.Base.Text, src.Design.Tokens.Base.Background
						props = map[string]string{"gradientFrom": from, "gradientTo": to, "gradientAngle": "135"}
						s.declaration = design.GradientImage("var(--color-"+from+")", "var(--color-"+to+")", "135")
					case "gradientType", "gradientVia", "gradientFromStop", "gradientViaStop", "gradientToStop":
						from, to := src.Design.Tokens.Base.Text, src.Design.Tokens.Base.Background
						props = map[string]string{"gradientFrom": from, "gradientTo": to, "gradientVia": from}
						if field == "gradientVia" {
							s.declaration = design.Gradient{From: "var(--color-" + from + ")", Via: "var(--color-" + from + ")", To: "var(--color-" + to + ")"}.Image()
						} else {
							props[field] = s.value
						}
					case "backgroundWidth", "backgroundRepeat", "backgroundInset":
						props["backgroundImage"], props["backgroundPosition"] = "https://example.com/wall.png", "right"
					case "backgroundOverlay", "backgroundOverlayOpacity":
						props = map[string]string{"backgroundOverlay": src.Design.Tokens.Base.Text, "backgroundOverlayOpacity": "45"}
					case "textureOpacity":
						props = map[string]string{"texture": "lines", "textureTone": "light", "textureOpacity": s.value}
					case "maxFontSize":
						props["fontSize"] = "7vw"
					case "texture", "textureTone":
						props = map[string]string{"texture": "lines", "textureTone": "light"}
					}
					node := design.Node{Type: design.NodeGroup, Props: props}
					if design.ImageFrameProp(field) {
						node.Type = design.NodeImage
						props["src"], props["alt"] = "https://example.com/kiln.png", "Kiln"
					}
					if design.SlideshowStyleProp(field) {
						node.Type = design.NodeSlideshow
						node.Children = []design.Node{{Type: design.NodeSlide}, {Type: design.NodeSlide}}
					}
					page := &src.Design.Pages[0]
					nodePath := designPath(page, len(page.Nodes))
					page.Nodes = append(page.Nodes, node)
					if field == "textureOpacity" || field == "borderSides" || field == "textDecoration" || field == "textWrap" || field == "maxFontSize" || field == "appears" || design.SlideshowStyleProp(field) ||
						field == "backgroundWidth" || field == "backgroundRepeat" || field == "backgroundInset" || node.Type == design.NodeImage || strings.HasPrefix(field, "gradient") {
						*src.Design = src.Design.ForWrite()
					}
					out := compile(t, target, src)
					if reported(target, src, nodePath, field) || reported(target, src, "page:"+page.ID, "") {
						return
					}
					if field == "backgroundVideo" {
						if strings.Contains(out.markup, backgroundClip) && strings.Contains(out.markup, "studiora-background-video") &&
							strings.Contains(out.markup, "autoplay muted loop playsinline") {
							return
						}
					} else if strings.Contains(out.markup, stylecss.Class(node)) && (hasRule(out.css, stylecss.Class(node), s.declaration) ||
						hasRule(out.css, stylecss.Class(node), strings.ReplaceAll(s.declaration, "--color-", "--wp--preset--color--"))) {
						return
					}
					t.Errorf("%s neither compiled %s nor reported it at %s", target.Info().ID, field, nodePath)
				})
			}
		})
	}
}

func TestEverySiteFieldIsCompiledOrReported(t *testing.T) {
	values := map[string]string{
		"language": "fr-CA", "direction": "rtl", "icon": "assets/icon.svg", "thumbnail": "assets/preview.png",
		"customCss": `.contract-example { outline-width: 7px; }`, "customJs": `document.body.dataset.contract = 'ran';`,
	}
	fields := reflect.TypeFor[design.Site]()
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			for i := range fields.NumField() {
				field, _, _ := strings.Cut(fields.Field(i).Tag.Get("json"), ",")
				t.Run(field, func(t *testing.T) {
					if field == "locales" {
						src := source(t)
						src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
						src.Design.Pages = append(src.Design.Pages, design.Page{
							ID: "accueil", Slug: "accueil", Title: "Accueil", Status: design.PagePublished, TranslationOf: "home", Language: "fr",
						})
						if reported(target, src, "site.locales", "") {
							return
						}
						out := compile(t, target, src)
						if isDrupal(out, src.Slug) {
							site := drupalContentOf(t, out, src.Slug)
							p := site.Pages[len(site.Pages)-1]
							if len(site.Languages) != 2 || site.Languages[1].ID != "fr" || p.Language != "fr" || p.TranslationOf != "home" {
								t.Fatal("the French page did not become a Drupal translation")
							}
							return
						}
						page := string(out.files["coverage/fr/index.html"])
						if !strings.Contains(page, `lang="fr"`) {
							t.Fatal("target neither compiled nor reported additional locales")
						}
						return
					}
					if field == "storefront" {
						src := source(t)
						src.Design.Site = &design.Site{Storefront: &design.StorefrontLayouts{Catalog: "index"}}
						if reported(target, src, "site.storefront", "") {
							return
						}
						const sentinel = "Coverage storefront layout chosen"
						for i := range src.Design.Templates {
							if src.Design.Templates[i].ID == "index" {
								src.Design.Templates[i].Nodes = append(src.Design.Templates[i].Nodes, design.Node{
									Type: design.NodeHeading, Props: map[string]string{"text": sentinel, "level": "2"},
								})
							}
						}
						out := compile(t, target, src)
						if !strings.Contains(string(out.files["coverage/templates/archive-product.html"]), sentinel) {
							t.Fatal("target silently dropped the storefront layout assignment")
						}
						return
					}
					if field == "scrollbar" {
						verifySiteScrollbar(t, target)
						return
					}
					if field == "seo" {
						verifySiteSEO(t, target)
						return
					}
					value, ok := values[field]
					if !ok {
						t.Fatal("design site field needs an output or Compatibility assertion")
					}
					src := source(t)
					src.Design.Site = &design.Site{}
					reflect.ValueOf(src.Design.Site).Elem().Field(i).SetString(value)
					out := compile(t, target, src)
					if siteSettingApplied(field, value, out, src.Assets) || reported(target, src, "site."+field, "") {
						return
					}
					t.Errorf("%s neither compiled nor reported site.%s", target.Info().ID, field)
				})
			}
		})
	}
}

func verifySiteScrollbar(t *testing.T, target ports.Target) {
	t.Helper()
	src := source(t)
	src.Design.Site = &design.Site{Scrollbar: &design.SiteScrollbar{Thumb: "contrast", Track: "base"}}
	saved := src.Design.ForWrite()
	src.Design = &saved
	if reported(target, src, "site.scrollbar", "") {
		return
	}
	out := compile(t, target, src)
	var stylesheet string
	switch target.Info().ID {
	case "html":
		stylesheet = "coverage/studiora.css"
	case "drupal":
		stylesheet = "studiora_coverage/css/styles.css"
	case "wordpress", "woocommerce":
		stylesheet = "coverage/studiora-scrollbar.css"
		hooks := string(out.files["coverage/functions.php"])
		if !strings.Contains(hooks, "wp_enqueue_style( 'coverage-scrollbar', get_theme_file_uri( 'studiora-scrollbar.css' )") ||
			strings.Contains(hooks, "add_editor_style( 'studiora-scrollbar.css' )") {
			t.Fatal("visitor scrollbar stylesheet is not enqueued exclusively on the public site")
		}
	default:
		t.Fatal("target needs a named scrollbar output witness or a Compatibility assertion")
	}
	css := string(out.files[stylesheet])
	if !strings.Contains(css, "@media (forced-colors: none) and (prefers-contrast: no-preference)") ||
		!strings.Contains(css, ":root { scrollbar-color: #111111 #ffffff; }") {
		t.Fatal("expected the visitor viewport colour pair and accessibility media guard in " + stylesheet)
	}
}

func verifySiteSEO(t *testing.T, target ports.Target) {
	t.Helper()
	src := source(t)
	const base = "https://example.test/site/"
	src.Design.Site = &design.Site{SEO: &design.SiteSEO{BaseURL: base, ShareImage: "assets/preview.png"}}
	if reported(target, src, "site.seo", "") {
		return
	}
	out := compile(t, target, src)
	switch {
	case isDrupal(out, src.Slug):
		if drupalContentOf(t, out, src.Slug).Pages[0].ShareImage != "@studiora@/assets/preview.png" || !reported(target, src, "site.seo.baseUrl", "") {
			t.Fatal("Drupal did not carry the default share image and report its own public address")
		}
	case len(out.files["coverage/sitemap.xml"]) > 0:
		if !strings.Contains(out.markup, `rel="canonical" href="`+base+`"`) ||
			!strings.Contains(out.markup, base+"assets/preview.png") || !strings.Contains(string(out.files["coverage/sitemap.xml"]), base) {
			t.Fatal("static site did not compile the public address and default share image")
		}
	case len(out.files["coverage/studiora-seo.php"]) > 0:
		want := base64.StdEncoding.EncodeToString([]byte(`{"enabled":true,"image":"assets/preview.png"}`))
		if !strings.Contains(string(out.files["coverage/studiora-seo.php"]), want) || !reported(target, src, "site.seo.baseUrl", "") {
			t.Fatal("WordPress did not compile the default share image and report its native public address")
		}
	default:
		t.Fatal("add site SEO assertions for the new target")
	}
}

func TestRegionFieldsAreCompiledOrReported(t *testing.T) {
	for _, target := range registeredTargets(t) {
		t.Run(target.Info().ID, func(t *testing.T) {
			src := source(t)
			for i := range src.Design.Parts {
				if src.Design.Parts[i].Area == design.AreaHeader {
					src.Design.Parts[i].Overlay = true
				}
			}
			src.Design.Parts = append(src.Design.Parts, design.Part{ID: "evidence-side", Name: "Evidence sidebar", Area: design.AreaSidebar})
			for i := range src.Design.Templates {
				src.Design.Templates[i].Sidebar = &design.TemplateSidebar{Part: "evidence-side", Side: "right", Height: "full"}
			}
			out := compile(t, target, src)
			if !strings.Contains(out.markup, "studiora-header-overlay") && !reported(target, src, "part:header", "overlay") && !reported(target, src, "part:header", "") {
				t.Error("part:header.overlay is neither compiled nor reported")
			}
			if !(strings.Contains(out.markup, "sidebar-full") && hasRule(out.css, "sidebar-full", "100vh")) && !reported(target, src, "template:index", "height") && !reported(target, src, "template:index", "") {
				t.Error("template:index sidebar.height is neither compiled nor reported")
			}
		})
	}
}

func source(t *testing.T) ports.Source {
	t.Helper()
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var d design.Document
	if err := json.Unmarshal(raw, &d); err != nil {
		t.Fatal(err)
	}
	var preview bytes.Buffer
	if err := png.Encode(&preview, image.NewRGBA(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal(err)
	}
	return ports.Source{Kind: project.KindSite, Live: true, Name: "Coverage", Slug: "coverage", Design: &d,
		Assets: map[string][]byte{
			"icon.svg":    []byte(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>`),
			"preview.png": preview.Bytes(),
		}}
}

func designPath(page *design.Page, index int) string {
	return "page:" + page.ID + "/" + strconv.Itoa(index)
}

type output struct {
	files       map[string][]byte
	markup, css string
}

func compile(t *testing.T, target ports.Target, src ports.Source) output {
	t.Helper()
	if target.Info().ExportOnly {
		src.Live = false
	}
	bundles, err := target.Compile(src)
	if err != nil {
		t.Fatalf("compile valid probe: %v", err)
	}
	files := make(map[string][]byte)
	var css, markup strings.Builder
	for _, bundle := range bundles {
		for file, body := range bundle.Files {
			files[file] = body
			if strings.HasSuffix(file, ".html") || strings.HasSuffix(file, ".php") || strings.HasSuffix(file, "/pages.json") || strings.HasSuffix(file, ".xml") || strings.HasSuffix(file, ".twig") {
				markup.Write(body)
			}
			switch {
			case strings.HasSuffix(file, "_content/content/site.json"):
				site := drupalContentOf(t, output{files: files}, src.Slug)
				for _, c := range append(site.Pages, site.Parts...) {
					markup.WriteString(c.markup())
				}
			case strings.HasSuffix(file, ".css"):
				css.Write(body)
			case strings.HasSuffix(file, "/theme.json"):
				var theme struct {
					Styles struct{ CSS string }
				}
				if err := json.Unmarshal(body, &theme); err != nil {
					t.Fatal(err)
				}
				css.WriteString(theme.Styles.CSS)
			}
		}
	}
	return output{files: files, markup: markup.String(), css: css.String()}
}

func hasRule(css, class, declaration string) bool {
	for _, rule := range strings.Split(css, "}") {
		open := strings.LastIndex(rule, "{")
		if open >= 0 && strings.Contains(rule[:open], "."+class) && strings.Contains(rule[open+1:], declaration) {
			return true
		}
	}
	return false
}

func compatibility(target ports.Target, src ports.Source) []design.Issue {
	if target.Info().ExportOnly {
		src.Live = false
	}
	return target.Compatibility(src)
}

func reported(target ports.Target, src ports.Source, path, field string) bool {
	return slices.ContainsFunc(compatibility(target, src), func(issue design.Issue) bool {
		if strings.TrimSpace(issue.Message) == "" {
			return false
		}
		if field == "" {
			return issue.Path == path
		}
		return issue.Path == path+"."+field || (issue.Path == path && strings.Contains(issue.Message, field))
	})
}

func siteSettingApplied(field, value string, out output, assets map[string][]byte) bool {
	if isDrupal(out, "coverage") {
		return drupalSettingApplied(field, value, out, assets)
	}
	switch field {
	case "language":
		return strings.Contains(out.markup, `lang="`+value+`"`)
	case "direction":
		return strings.Contains(out.markup, `dir="`+value+`"`)
	case "icon":
		return strings.Contains(out.markup, `rel="icon"`) && strings.Contains(out.markup, value)
	case "thumbnail":
		return bytes.Equal(out.files["coverage/screenshot.png"], assets[strings.TrimPrefix(value, design.AssetPrefix)])
	case "customCss":
		return strings.Contains(out.css, value) && strings.Contains(out.markup, "studiora-custom.css")
	case "customJs":
		return bytes.Equal(out.files["coverage/studiora-custom.js"], []byte(value)) && strings.Contains(out.markup, "studiora-custom.js") && strings.Contains(out.markup, "defer")
	}
	return false
}

// A precise owner report also covers nodes the adapter does not install at all.
// A broad target-level or site-level message cannot excuse an omitted node.
func reportedNode(target ports.Target, src ports.Source, node, field string) bool {
	if reported(target, src, node, field) {
		return true
	}
	owner, _, nested := strings.Cut(node, "/")
	return nested && (strings.HasPrefix(owner, "page:") || strings.HasPrefix(owner, "part:") ||
		strings.HasPrefix(owner, "template:")) && reported(target, src, owner, "")
}

func isBlockTheme(out output, slug string) bool {
	return len(out.files[slug+"/theme.json"]) > 0
}
