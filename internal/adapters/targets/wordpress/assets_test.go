package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestAssetsShipWithTheTheme(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Body = map[string]string{"backgroundImage@tablet": "assets/paper.png"}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeSiteLogo, Props: map[string]string{"src": "assets/logo.png", "alt": "Bakery"}},
		design.Node{Type: design.NodeImage, Props: map[string]string{"src": "https://example.com/a.png", "alt": "remote"}},
	)
	src := ports.Source{Kind: project.KindTheme, Name: "Bakery", Slug: "bake", Version: "1.0.0", Design: d,
		Assets: map[string][]byte{"logo.png": []byte("PNG"), "paper.png": []byte("PNG2"), ".DS_Store": nil}}
	bundles, err := Target{}.Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	f := bundles[0].Files
	if string(f["bake/assets/logo.png"]) != "PNG" || string(f["bake/assets/paper.png"]) != "PNG2" || f["bake/assets/.DS_Store"] != nil {
		t.Error("the theme must ship the design's assets, and nothing excluded")
	}
	part := string(f["bake/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	if strings.Contains(part, "assets/logo.png") || !strings.Contains(part, `<!-- wp:pattern {"slug":"bake/studiora-asset-`) {
		t.Errorf("an asset image must go through a theme pattern:\n%s", part)
	}
	if !strings.Contains(part, `src="https://example.com/a.png"`) {
		t.Error("a remote image stays inline")
	}
	var pattern string
	for name, data := range f {
		if strings.HasPrefix(name, "bake/patterns/studiora-asset-") {
			pattern = string(data)
		}
	}
	for _, want := range []string{
		" * Slug: bake/studiora-asset-", " * Inserter: no",
		`<img src="<?php echo esc_url( get_theme_file_uri( 'assets/logo.png' ) ); ?>" alt="Bakery"/>`,
		`<!-- wp:image {"className":"site-logo","linkDestination":"custom"} -->`,
	} {
		if !strings.Contains(pattern, want) {
			t.Errorf("pattern lacks %q:\n%s", want, pattern)
		}
	}
	css := string(f["bake/"+assetCSS])
	if !strings.Contains(css, "@media (min-width: 600px) {\n  :root body { background-image: url(\"assets/paper.png\"); }") {
		t.Errorf("studiora-assets.css = %s", css)
	}
	fn := string(f["bake/functions.php"])
	if !strings.Contains(fn, "get_theme_file_uri( 'studiora-assets.css' )") || !strings.Contains(fn, "add_editor_style") {
		t.Errorf("functions.php = %s", fn)
	}
}

func TestNoAssetFilesWithoutAssetBackgrounds(t *testing.T) {
	b := compileStarterTheme(t, loadStarter(t, "simple"))
	if b.Files["my-site/functions.php"] != nil || b.Files["my-site/"+assetCSS] != nil {
		t.Error("a theme without asset backgrounds needs no functions.php")
	}
}

func TestThemeAssetNames(t *testing.T) {
	for v, want := range map[string]string{
		"assets/logo.png": "logo.png", "assets/a-b_c.2.webp": "a-b_c.2.webp",
		"assets/Logo.png": "", "assets/../x.png": "", "assets/a/b.png": "", "https://x/y.png": "", "assets/x'.png": "",
	} {
		if got := themeAsset(v); got != want {
			t.Errorf("themeAsset(%q) = %q, want %q", v, got, want)
		}
	}
}
