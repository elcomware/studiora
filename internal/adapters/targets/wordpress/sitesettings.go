package wordpress

import (
	"bytes"
	"crypto/sha256"
	"encoding/xml"
	"fmt"
	"image"
	_ "image/jpeg" // register JPEG for thumbnail conversion
	"image/png"
	"net/http"
	"path"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

const (
	siteStylesheet = "studiora-custom.css"
	siteScript     = "studiora-custom.js"
	screenshotFile = "screenshot.png"
)

// availableThemeAsset applies the same file name rules as shipAssets and
// also ensures the referenced asset has nonempty content.
func availableThemeAsset(ref string, assetSize func(string) (int64, bool)) (name, problem string) {
	name = themeAsset(ref)
	size, found := assetSize(name)
	switch {
	case name == "" || export.Excluded(name):
		return "", fmt.Sprintf("%q must be a lowercase file name without folders to ship in the theme", ref)
	case !found || size == 0:
		return "", fmt.Sprintf("%q is missing from the design assets", ref)
	default:
		return name, ""
	}
}

func themeIcon(ref string, src ports.Source) (string, string) {
	name, problem := availableThemeAsset(ref, src.AssetSize)
	if problem != "" {
		return "", problem
	}
	data := src.Assets[name]
	var valid bool
	switch path.Ext(name) {
	case ".png":
		_, err := png.DecodeConfig(bytes.NewReader(data))
		valid = err == nil
	case ".svg":
		var svg struct {
			XMLName xml.Name `xml:"svg"`
		}
		valid = xml.Unmarshal(data, &svg) == nil
	case ".ico":
		valid = len(data) > 6 && http.DetectContentType(data) == "image/x-icon"
	}
	if !valid {
		return "", fmt.Sprintf("%q is not a valid PNG, SVG or ICO icon", ref)
	}
	return name, ""
}

// screenshot makes the canonical WordPress screenshot. It preserves PNG
// bytes and bounds the decoded size before converting JPEG.
func screenshot(ref string, assets map[string][]byte) ([]byte, string) {
	name := strings.TrimPrefix(ref, design.AssetPrefix)
	data := assets[name]
	if len(data) == 0 {
		return nil, fmt.Sprintf("%q is missing from the design assets", ref)
	}
	cfg, format, err := image.DecodeConfig(bytes.NewReader(data))
	ext := strings.ToLower(path.Ext(name))
	if err != nil || !((ext == ".png" && format == "png") || ((ext == ".jpg" || ext == ".jpeg") && format == "jpeg")) {
		return nil, fmt.Sprintf("%q is not a valid PNG or JPEG thumbnail", ref)
	}
	const maxPixels = 4096 * 4096
	if cfg.Width < 1 || cfg.Height < 1 || cfg.Width > maxPixels/cfg.Height {
		return nil, fmt.Sprintf("%q exceeds the theme thumbnail limit of %d pixels", ref, maxPixels)
	}
	decoded, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return nil, fmt.Sprintf("%q is not a valid PNG or JPEG thumbnail", ref)
	}
	if format == "png" {
		return data, ""
	}
	var out bytes.Buffer
	if err := png.Encode(&out, decoded); err != nil {
		return nil, fmt.Sprintf("%q could not be converted to screenshot.png", ref)
	}
	return out.Bytes(), ""
}

// InlineMediaNames identifies the two site files verified or converted at compile
// time. All other images, fonts and video remain file references.
func (Target) InlineMediaNames(src ports.Source) []string {
	if src.Design == nil || src.Design.Site == nil {
		return nil
	}
	s := src.Design.Site
	var names []string
	if name, problem := availableThemeAsset(s.Icon, src.AssetSize); s.Icon != "" && problem == "" {
		names = append(names, name)
	}
	if name, ok := strings.CutPrefix(s.Thumbnail, design.AssetPrefix); ok {
		names = append(names, name)
	}
	return names
}

func siteIssues(src ports.Source) []design.Issue {
	s := src.Design.Site
	if s == nil {
		return nil
	}
	var issues []design.Issue
	if s.Icon != "" {
		if _, problem := themeIcon(s.Icon, src); problem != "" {
			issues = append(issues, design.Issue{Path: "site.icon",
				Message: problem + ". Add the file in Images or set the Site Icon in WordPress Settings → General."})
		}
	}
	if s.Thumbnail != "" {
		if _, problem := screenshot(s.Thumbnail, src.Assets); problem != "" {
			issues = append(issues, design.Issue{Path: "site.thumbnail", Message: problem + "."})
		}
	}
	return issues
}

type siteThemeFiles struct {
	icon, cssVersion, jsVersion string
}

func (s siteThemeFiles) any() bool {
	return s.icon != "" || s.cssVersion != "" || s.jsVersion != ""
}

func shipSiteFiles(put func(string, []byte), src ports.Source) siteThemeFiles {
	s := src.Design.Site
	if s == nil {
		return siteThemeFiles{}
	}
	var files siteThemeFiles
	if s.Icon != "" {
		files.icon, _ = themeIcon(s.Icon, src)
	}
	if s.Thumbnail != "" {
		if png, _ := screenshot(s.Thumbnail, src.Assets); png != nil {
			put(screenshotFile, png)
		}
	}
	if s.CustomCSS != "" {
		files.cssVersion = putSiteCode(put, siteStylesheet, s.CustomCSS)
	}
	if s.CustomJS != "" {
		files.jsVersion = putSiteCode(put, siteScript, s.CustomJS)
	}
	return files
}

// Use a content version so a live site reload gets newly saved site code.
func putSiteCode(put func(string, []byte), name, code string) string {
	data := []byte(code)
	put(name, data)
	digest := sha256.Sum256(data)
	return fmt.Sprintf("%x", digest[:8])
}

func (s siteThemeFiles) writeHooks(b *strings.Builder, slug string, assetStylesheet bool) {
	if s.icon != "" {
		fmt.Fprintf(b, `add_action( 'wp_head', function () {
	if ( ! has_site_icon() ) {
		printf( '<link rel="icon" href="%%s" />' . "\n", esc_url( get_theme_file_uri( 'assets/%s' ) ) );
	}
}, 100 );
`, s.icon)
	}
	if s.cssVersion == "" && s.jsVersion == "" {
		return
	}
	b.WriteString("add_action( 'wp_enqueue_scripts', function () {\n")
	if s.cssVersion != "" {
		b.WriteString("\t$dependencies = wp_style_is( 'global-styles', 'registered' ) ? array( 'global-styles' ) : array();\n")
		if assetStylesheet {
			fmt.Fprintf(b, "\t$dependencies[] = '%s-assets';\n", slug)
		}
		fmt.Fprintf(b, "\twp_enqueue_style( '%s-custom', get_theme_file_uri( '%s' ), $dependencies, '%s' );\n", slug, siteStylesheet, s.cssVersion)
	}
	if s.jsVersion != "" {
		fmt.Fprintf(b, "\twp_enqueue_script( '%s-custom', get_theme_file_uri( '%s' ), array(), '%s', array( 'strategy' => 'defer', 'in_footer' => true ) );\n", slug, siteScript, s.jsVersion)
	}
	b.WriteString("}, 100 );\n")
}
