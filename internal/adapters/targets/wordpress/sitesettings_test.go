package wordpress

import (
	"bytes"
	"image"
	"image/jpeg"
	"image/png"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestSiteSettingsShipWithTheme(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{
		Language: "fr-CA", Direction: "rtl", Icon: "assets/icon.svg", Thumbnail: "assets/preview.png",
		CustomCSS: "body { outline-width: 7px; }", CustomJS: "document.body.dataset.custom = 'loaded';",
	}
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/preview.png"}
	var preview bytes.Buffer
	if err := png.Encode(&preview, image.NewRGBA(image.Rect(0, 0, 1, 1))); err != nil {
		t.Fatal(err)
	}
	icon := []byte(`<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>`)
	src := ports.Source{Kind: project.KindTheme, Slug: "example", Design: d,
		Assets: map[string][]byte{"icon.svg": icon, "preview.png": preview.Bytes()}}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	files := bundles[0].Files
	for name, want := range map[string][]byte{
		"screenshot.png": preview.Bytes(), "assets/icon.svg": icon,
		"studiora-custom.css": []byte(d.Site.CustomCSS), "studiora-custom.js": []byte(d.Site.CustomJS),
	} {
		if got := files["example/"+name]; !bytes.Equal(got, want) {
			t.Errorf("%s bytes differ, got %d want %d", name, len(got), len(want))
		}
	}
	functions := string(files["example/functions.php"])
	for _, want := range []string{"wp_head", "has_site_icon()", `rel="icon"`,
		"get_theme_file_uri( 'assets/icon.svg' )", "global-styles", "example-assets",
		"wp_enqueue_style( 'example-custom'", "wp_enqueue_script( 'example-custom'",
		"'strategy' => 'defer'", "'in_footer' => true",
	} {
		if !strings.Contains(functions, want) {
			t.Errorf("functions.php lacks %q", want)
		}
	}
	issues := (Target{}).Compatibility(src)
	if len(issues) != 2 || issues[0].Path != "site.language" || issues[1].Path != "site.direction" {
		t.Errorf("want native locale and direction issues, got %v", issues)
	}
}

func TestInvalidSiteAssetsAreReported(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{Icon: "assets/icon.svg", Thumbnail: "assets/preview.png"}
	src := ports.Source{Kind: project.KindTheme, Slug: "example", Design: d,
		Assets: map[string][]byte{"preview.png": []byte("not a PNG")}}
	issues := (Target{}).Compatibility(src)
	if len(issues) != 2 || issues[0].Path != "site.icon" || issues[1].Path != "site.thumbnail" {
		t.Errorf("want icon and screenshot issues, got %v", issues)
	}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if files := bundles[0].Files; files["example/screenshot.png"] != nil ||
		strings.Contains(string(files["example/functions.php"]), `rel="icon"`) {
		t.Error("invalid site assets were emitted")
	}
}

func TestSiteThumbnailJPEGBecomesPNG(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{Thumbnail: "assets/preview.jpg"}
	var preview bytes.Buffer
	if err := jpeg.Encode(&preview, image.NewRGBA(image.Rect(0, 0, 3, 5)), nil); err != nil {
		t.Fatal(err)
	}
	src := ports.Source{Kind: project.KindTheme, Slug: "example", Design: d,
		Assets: map[string][]byte{"preview.jpg": preview.Bytes()}}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	screenshot := bundles[0].Files["example/screenshot.png"]
	if got, err := png.DecodeConfig(bytes.NewReader(screenshot)); err != nil || got.Width != 3 || got.Height != 5 {
		t.Errorf("want 3×5 PNG screenshot, got %+v, error %v", got, err)
	}
	if issues := (Target{}).Compatibility(src); len(issues) != 0 {
		t.Errorf("a convertible JPEG produced issues: %v", issues)
	}
}

func TestSiteIconReportsInvalidFormat(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Site = &design.Site{Icon: "assets/icon.svg"}
	src := ports.Source{Kind: project.KindTheme, Slug: "example", Design: d,
		Assets: map[string][]byte{"icon.svg": []byte("<html>not an SVG</html>")}}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(bundles[0].Files["example/functions.php"]), `rel="icon"`) {
		t.Error("invalid icon was emitted")
	}
	if issues := (Target{}).Compatibility(src); len(issues) != 1 || issues[0].Path != "site.icon" {
		t.Errorf("want an issue for the invalid icon, got %v", issues)
	}
}
