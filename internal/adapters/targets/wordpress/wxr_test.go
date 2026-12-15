package wordpress

import (
	"bytes"
	"encoding/base64"
	"encoding/xml"
	"reflect"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
)

func TestPortableContentIsSeparateAndNative(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.Year = 2026
	src.Design.Pages[0].Title = "Elcomware & café"
	src.Design.Pages[1].Status = design.PageDraft
	src.Design.Pages[0].Nodes = append(src.Design.Pages[0].Nodes, design.Node{
		Type: design.NodeImage, Props: map[string]string{"src": "assets/sunset.png", "alt": "Test photograph", "caption": "Sunset <over the harbour>"},
	})
	src.Design.Menus[0].Items = append(src.Design.Menus[0].Items, design.MenuItem{
		Label: "Services", URL: "https://example.com/services", Items: []design.MenuItem{{Label: "Design", URL: "https://example.com/design"}},
	})
	data, err := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=")
	if err != nil {
		t.Fatal(err)
	}
	src.Assets = map[string][]byte{"sunset.png": data, "mark.svg": []byte("<svg/>"), "text.txt": []byte("not media")}
	bundles, err := (Target{}).Compile(src)
	if err != nil || len(bundles) != 2 {
		t.Fatalf("expected independent theme and portable content: %d %v", len(bundles), err)
	}
	var got struct {
		Channel struct {
			Version string `xml:"wxr_version"`
			Items   []struct {
				Title      string `xml:"title"`
				Type       string `xml:"post_type"`
				Status     string `xml:"status"`
				Content    string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
				Attachment string `xml:"attachment_url"`
			} `xml:"item"`
		} `xml:"channel"`
	}
	theme, content := bundles[0], bundles[1]
	if theme.Kind != export.KindTheme || content.Kind != export.KindContent {
		t.Fatalf("unexpected export types %s, %s", theme.Kind, content.Kind)
	}
	raw := content.Files["acme-content/content.xml"]
	if err := xml.Unmarshal(raw, &got); err != nil {
		t.Fatalf("invalid WXR: %v", err)
	}
	if got.Channel.Version != "1.2" {
		t.Fatalf("expected WordPress WXR 1.2, got %q", got.Channel.Version)
	}
	want := map[string]int{"page": len(src.Design.Pages), "attachment": 1, "wp_navigation": len(src.Design.Menus)}
	counts := map[string]int{}
	drafts := 0
	for _, i := range got.Channel.Items {
		counts[i.Type]++
		switch i.Type {
		case "page":
			if i.Status == "draft" {
				drafts++
			}
			if i.Title == "Elcomware & café" &&
				(!strings.Contains(i.Content, "<!-- wp:image") || !strings.Contains(i.Content, "https://studiora.invalid/media/sunset.png") ||
					!strings.Contains(i.Content, `alt="Test photograph"/><figcaption class="wp-element-caption">Sunset &lt;over the harbour&gt;</figcaption></figure>`)) {
				t.Fatalf("image not in portable page markup: %s", i.Content)
			}
		case "wp_navigation":
			if !strings.Contains(i.Content, "wp:navigation-submenu") || !strings.Contains(i.Content, "https://example.com/design") {
				t.Fatalf("lost nested mobile-ready native navigation: %s", i.Content)
			}
		case "attachment":
			if i.Attachment != "https://studiora.invalid/media/sunset.png" {
				t.Fatalf("portable attachment URL = %q", i.Attachment)
			}
		}
	}
	if !reflect.DeepEqual(counts, want) || drafts != 1 {
		t.Fatalf("items = %v (want %v); drafts = %d", counts, want, drafts)
	}
	if !bytes.Equal(content.Files["acme-content/media/sunset.png"], data) ||
		content.Files["acme-content/media/mark.svg"] != nil || content.Files["acme-content/media/text.txt"] != nil ||
		content.Files["acme-content/pages.json"] != nil || theme.Files["acme/content.xml"] != nil {
		t.Fatal("wrong portable media or private live content leaked into an export")
	}
	if instructions := string(content.Files["acme-content/README.md"]); !strings.Contains(instructions, "--source-dir") || !strings.Contains(instructions, "mark.svg") {
		t.Fatalf("missing import instructions or native media fallback: %q", instructions)
	}
	issues := (Target{}).Compatibility(src)
	if len(issues) != 2 || issues[0].Path != "assets/mark.svg" || !strings.Contains(issues[0].Message, "stays in the theme") {
		t.Fatalf("missing compatibility notice for non-uploadable files: %+v", issues)
	}
	second, err := (Target{}).Compile(src)
	if err != nil || !reflect.DeepEqual(content.Files, second[1].Files) {
		t.Fatal("portable content must be reproducible")
	}
}
