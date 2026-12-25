package wordpress

import (
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func previewGalleryNode(title string, mixed bool) design.Node {
	body := []design.Node{
		{Type: design.NodeImage, Props: map[string]string{"src": "https://example.com/alpha.jpg", "alt": "The first photo", "caption": title + " first", "galleryCrop": "square"}},
		{Type: design.NodeImage, Props: map[string]string{"src": "https://example.com/beta.jpg", "alt": "The second photo", "caption": title + " second"}},
	}
	if mixed {
		body = append(body[:1:1], design.Node{Type: design.NodeButton, Props: map[string]string{"text": "Unchanged authored link", "url": "https://example.com/target"}}, body[1])
	}
	return design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "sectionCategory": "gallery", "sectionFrame": "stack", "galleryLayout": "masonry"}, Children: []design.Node{
		{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "lead"}},
		{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body", "anchor": "photos-" + strings.ToLower(title)}, Children: body},
	}}
}

func TestPublishedPhotoOnlyGalleryExportsNativeViewerWithoutRewritingMixedContent(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = []design.Node{previewGalleryNode("Eligible", false), previewGalleryNode("Mixed", true)}
	d.Pages = append(d.Pages, design.Page{ID: "draft-gallery", Slug: "draft-gallery", Title: "Draft gallery", Status: design.PageDraft,
		Nodes: []design.Node{previewGalleryNode("Unpublished", false)}})
	src := ports.Source{Kind: project.KindSite, Name: "Gallery theme", Slug: "gallery-theme", Design: d}
	bundles, err := (Target{}).Compile(src)
	if err != nil || len(bundles) != 2 {
		t.Fatalf("compilation failed: %v, bundles %d", err, len(bundles))
	}
	content := string(bundles[1].Files[bundles[1].Root+"/content.xml"])
	gallery := regexp.MustCompile(`(?s)<!-- wp:gallery.*?<!-- /wp:gallery -->`).FindAllString(content, -1)
	if len(gallery) != 1 {
		t.Fatalf("want one native viewer for the published photo-only body, got %d", len(gallery))
	}
	m := gallery[0]
	for _, needle := range []string{`"lightbox":{"enabled":true}`, "The first photo", "The second photo", "Eligible first", "Eligible second", `"imageCrop":false`} {
		if !strings.Contains(m, needle) {
			t.Fatalf("native gallery lost %q: %s", needle, m)
		}
	}
	if strings.Contains(m, "Unpublished") || strings.Contains(m, "Mixed") || strings.Index(m, "Eligible second") < strings.Index(m, "Eligible first") {
		t.Fatalf("unexpected gallery content/order: %s", m)
	}
	for _, needle := range []string{"photos-eligible", "photos-mixed", "Unchanged authored link", "https://example.com/target", "Mixed first", "Mixed second"} {
		if !strings.Contains(content, needle) {
			t.Fatalf("outer body or mixed fallback lost %q", needle)
		}
	}
	var viewer, fallback bool
	for _, issue := range (Target{}).Compatibility(src) {
		viewer = viewer || issue.Code == "gallery-native-viewer"
		fallback = fallback || issue.Code == "gallery-editable-images"
	}
	if !viewer || !fallback {
		t.Fatal("compatibility needs distinct native-viewer and editable-image fallback receipts")
	}
}

func TestNativeGalleryKeepsPortableMediaAndRejectsUnresolvedOrCustomizedPhotos(t *testing.T) {
	d := loadStarter(t, "simple")
	n := previewGalleryNode("Files", false)
	n.Children[1].Children[0].Props["src"] = "assets/first.png"
	n.Children[1].Children[1].Props["src"] = "assets/second.png"
	d.Pages[0].Nodes = []design.Node{n}
	src := ports.Source{Kind: project.KindSite, Name: "Gallery assets", Slug: "gallery-assets", Design: d,
		Assets: map[string][]byte{"first.png": {1}, "second.png": {2}}}
	compile := func() string {
		t.Helper()
		b, err := (Target{}).Compile(src)
		if err != nil || len(b) != 2 {
			t.Fatalf("expected site content: %v", err)
		}
		return string(b[1].Files[b[1].Root+"/content.xml"])
	}
	both := compile()
	if !strings.Contains(both, "<!-- wp:gallery ") ||
		!strings.Contains(both, `src="https://studiora.invalid/media/first.png"`) ||
		!strings.Contains(both, `src="https://studiora.invalid/media/second.png"`) {
		t.Fatal("native Gallery media must use the same portable URLs as WXR attachments")
	}

	delete(src.Assets, "second.png")
	if strings.Contains(compile(), "<!-- wp:gallery ") {
		t.Fatal("unresolved source must not put a theme pattern inside a native Gallery")
	}
	src.Assets["second.png"] = []byte{2}
	n.Children[1].Children[0].Props["width"] = "50%"
	if strings.Contains(compile(), "<!-- wp:gallery ") {
		t.Fatal("authored image width must not imply a vanilla photo-only Gallery")
	}
}

func TestNativeGalleryKeepsColumnsAndCrops(t *testing.T) {
	d := loadStarter(t, "simple")
	gallery := previewGalleryNode("Framed", false)
	gallery.Props["galleryLayout"], gallery.Props["galleryColumns"] = "grid", "4"
	d.Schema = design.AuthoringControlsSchemaVersion
	d.Pages[0].Nodes = []design.Node{gallery}
	bundles, err := (Target{}).Compile(ports.Source{Kind: project.KindSite, Name: "Gallery theme", Slug: "gallery-theme", Design: d})
	if err != nil {
		t.Fatal(err)
	}
	content := string(bundles[1].Files[bundles[1].Root+"/content.xml"])
	for _, want := range []string{`"columns":4`, "columns-4", `"aspectRatio":"1"`, "aspect-ratio:1;object-fit:cover"} {
		if !strings.Contains(content, want) {
			t.Errorf("native gallery lost %s", want)
		}
	}
}
