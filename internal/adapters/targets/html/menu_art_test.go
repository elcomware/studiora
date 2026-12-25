package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestMenuArtworkIsOptionalAndDecorativeInCanvasAndStatic(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Menus[0].Items = []design.MenuItem{
		{Label: "Services", URL: "/services/", Icon: "star", PanelImage: "assets/menu-card.webp", Items: []design.MenuItem{
			{Label: "Design", URL: "/design/", Icon: "assets/icon-design.svg", PanelImage: "assets/ignored.webp"},
			{Label: "Missing art", URL: "/fallback/", Icon: "assets/icon-missing.svg"},
		}},
		{Label: "No children", URL: "/about/", PanelImage: "assets/ignored.webp"},
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeMenu, Props: map[string]string{"menu": d.Menus[0].ID, "overlay": "never", "submenu": "mega"}})
	assets := map[string][]byte{"menu-card.webp": []byte("art"), "icon-design.svg": []byte("icon"), "ignored.webp": []byte("ignore")}
	for _, preview := range []bool{false, true} {
		src := ports.Source{Design: d, Assets: assets, Preview: preview}
		body := string(compile(t, src).Files["site/index.html"])
		if preview {
			canvas, err := (Target{}).RenderCanvas(src, d.Pages[0].ID, "")
			if err != nil {
				t.Fatal(err)
			}
			body = withoutWritable(canvas.Body)
		}
		for _, want := range []string{
			`aria-hidden="true" focusable="false"`,
			`<li class="studiora-mega-art" aria-hidden="true"><img src="assets/menu-card.webp" alt="" decoding="async" loading="lazy"></li>`,
			`<a href="/design/"><span class="menu-item-icon" aria-hidden="true"><img src="assets/icon-design.svg" alt=""></span>Design</a>`,
			`<a href="/fallback/">Missing art</a>`,
			`<a href="/about/">No children</a>`,
		} {
			if !strings.Contains(body, want) {
				t.Errorf("preview=%v missing %q", preview, want)
			}
		}
		if strings.Contains(body, "assets/ignored.webp") || strings.Contains(body, "assets/icon-missing.svg") {
			t.Errorf("preview=%v rendered unusable art", preview)
		}
	}
	if uses := d.AssetUseCounts(); uses["menu-card.webp"] != 1 || uses["icon-design.svg"] != 1 {
		t.Fatalf("missing media-use protection: %v", uses)
	}
}

func TestMenuArtworkRejectsExternalOrExecutableReferences(t *testing.T) {
	for _, tt := range []struct{ icon, image, issue string }{
		{icon: "http://example.com/icon.svg", issue: "choose a built-in or imported icon"},
		{icon: "assets/icon-a..b.svg", issue: "choose a built-in or imported icon"},
		{image: "https://example.com/card.webp", issue: "choose a local raster image"},
		{image: "assets/executable.svg", issue: "choose a local raster image"},
		{image: "assets/../other.png", issue: "choose a local raster image"},
	} {
		d := loadStarter(t, "simple")
		d.Menus[0].Items[0].Icon, d.Menus[0].Items[0].PanelImage = tt.icon, tt.image
		if err := d.Validate(); err == nil || !strings.Contains(err.Error(), tt.issue) {
			t.Errorf("%+v: %v", tt, err)
		}
	}
}
