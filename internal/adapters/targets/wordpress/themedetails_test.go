package wordpress

import (
	"bytes"
	"image/jpeg"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestThemeListsFullDetails(t *testing.T) {
	d := loadStarter(t, "business")
	src := ports.Source{Kind: project.KindTheme, Name: "Harlow", Slug: "harlow", Version: "1.4.0", Design: d}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	files := bundles[0].Files
	css := files["harlow/style.css"]
	for field, want := range map[string]string{
		"Theme Name": "Harlow", "Author": "Studiora", "Version": "1.4.0", "Tested up to": "7.2",
		"Text Domain": "harlow", "Update URI": "false",
	} {
		if got := HeaderValue(css, field); got != want {
			t.Errorf("%s = %q, want %q", field, got, want)
		}
	}
	about := HeaderValue(css, "Description")
	if !strings.HasPrefix(about, "Design and building for homes. A block theme designed in Studiora for Harlow & Reed") {
		t.Errorf("description = %q", about)
	}
	if !strings.Contains(HeaderValue(css, "Tags"), "full-site-editing") {
		t.Error("no tags")
	}
	if readme := string(files["harlow/readme.txt"]); !strings.Contains(readme, "Stable tag: 1.4.0") || !strings.Contains(readme, about) {
		t.Errorf("readme.txt does not match the header:\n%s", readme)
	}
	picture, err := jpeg.DecodeConfig(bytes.NewReader(files["harlow/screenshot.jpg"]))
	if err != nil || picture.Width != 1200 || picture.Height != 900 {
		t.Errorf("drawn picture: %+v %v", picture, err)
	}

	d.Meta.Author, d.Meta.Description = "Ada */ Studio\nAuthor URI: x", ""
	css = []byte(styleCSS(src))
	if got := HeaderValue(css, "Author"); got != "Ada Studio Author URI: x" || bytes.Count(css, []byte("*/")) != 1 {
		t.Errorf("a detail broke out of the header: %q", got)
	}
}

func TestOwnPictureReplacesTheDrawnOne(t *testing.T) {
	d := loadStarter(t, "business")
	src := ports.Source{Kind: project.KindTheme, Slug: "harlow", Design: d}
	if got := (Target{}).CompileMediaNames(src); len(got) != 1 || got[0] != "cedar-house.webp" {
		t.Errorf("picture to draw with = %v", got)
	}
	if d.Site == nil {
		d.Site = &design.Site{}
	}
	d.Site.Thumbnail = "assets/own.png"
	if got := (Target{}).CompileMediaNames(src); got != nil {
		t.Errorf("reads %v although the user set a picture", got)
	}
}

func TestEveryPluginListsFullDetails(t *testing.T) {
	b := contactBundle()
	main := b.Files[contactPluginRoot+"/studiora-contact.php"]
	readme := b.Files[contactPluginRoot+"/readme.txt"]
	assertPluginDetails(t, main, readme)
}

func assertPluginDetails(t *testing.T, main, readme []byte) {
	t.Helper()
	for _, field := range []string{"Plugin Name", "Description", "Version", "Author", "Requires at least", "Requires PHP", "Tested up to", "License", "License URI", "Text Domain", "Update URI"} {
		if HeaderValue(main, field) == "" {
			t.Errorf("plugin header has no %s", field)
		}
	}
	if HeaderValue(readme, "Stable tag") != HeaderValue(main, "Version") {
		t.Errorf("readme.txt is for version %q, the plugin is %q", HeaderValue(readme, "Stable tag"), HeaderValue(main, "Version"))
	}
}
