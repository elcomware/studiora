package wordpress

import (
	"fmt"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestDepthPreservesBlockMarkupAndAssetLayers(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Overlay, d.Parts[0].Sticky = true, true
	d.Parts = append(d.Parts, design.Part{ID: "aside", Name: "Sidebar", Area: design.AreaSidebar})
	for i := range d.Templates {
		d.Templates[i].Sidebar = &design.TemplateSidebar{Part: "aside", Side: "right", Height: "full"}
	}
	d.Tokens.Body = map[string]string{"backgroundVideo": "https://example.com/body.mp4"}
	region := design.Node{Type: design.NodeColumns, Props: map[string]string{
		"backgroundVideo": "assets/clip.webm", "backgroundImage": "assets/paper.png",
		"gradientFrom": d.Tokens.Base.Text, "gradientTo": d.Tokens.Base.Background,
		"gradientAngle@tablet": "135", "texture": "dots", "textureTone@desktop": "light",
		"backgroundAttachment": "fixed",
	}, Children: []design.Node{{Type: design.NodeColumn, Children: []design.Node{
		{Type: design.NodeParagraph, Props: map[string]string{"text": "First authored child"}},
	}}}}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, region)
	src := ports.Source{Kind: project.KindTheme, Slug: "example", Design: d,
		Assets: map[string][]byte{"clip.webm": []byte("clip"), "paper.png": []byte("paper")}}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	files := bundles[0].Files
	part := string(files["example/parts/"+d.Parts[0].ID+".html"])
	checkBlocks(t, "part", part)
	if !strings.Contains(part, "<!-- wp:columns") || !strings.Contains(part, "<!-- wp:column") || strings.Contains(part, "<video") {
		t.Error("depth changed the authored columns block tree")
	}
	assertFragments := func(file string, fragments ...string) {
		t.Helper()
		for _, want := range fragments {
			if !strings.Contains(string(files["example/"+file]), want) {
				t.Errorf("%s lacks %q", file, want)
			}
		}
	}
	assertFragments("templates/index.html", "studiora-header-overlay", `"type":"sticky"`, "sidebar-full")
	assertFragments("theme.json", "min-height: 100dvh", "prefers-reduced-motion")
	assertFragments("functions.php", "render_block", "core/columns", stylecss.Class(region), "wp_body_open", "body_class",
		"assets/clip.webm", "https://example.com/body.mp4", "playsinline", "}, 10, 2 );")
	assertFragments("studiora-assets.css", "assets/paper.png", "linear-gradient(135deg", "data:image/svg+xml", "background-attachment")
}

func TestDepthReportsUnsupportedOrMissingVideo(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Tokens.Body = map[string]string{"backgroundVideo": "assets/missing.mp4"}
	page := &d.Pages[0]
	index := len(page.Nodes)
	page.Nodes = append(page.Nodes,
		design.Node{Type: design.NodeList, Props: map[string]string{"backgroundVideo": "https://example.com/list.mp4"}, Children: []design.Node{
			{Type: design.NodeListItem, Props: map[string]string{"text": "Only item"}},
		}},
		design.Node{Type: design.NodeGroup, Props: map[string]string{"backgroundVideo": "assets/clips/demo.mp4"}},
	)
	src := ports.Source{Kind: project.KindTheme, Slug: "example", Design: d}
	issues := (Target{}).Compatibility(src)
	for _, path := range []string{"tokens.body", fmt.Sprintf("page:%s/%d", page.ID, index), fmt.Sprintf("page:%s/%d", page.ID, index+1)} {
		hasIssue := false
		for _, issue := range issues {
			if issue.Path == path && strings.Contains(issue.Message, "backgroundVideo") {
				hasIssue = true
			}
		}
		if !hasIssue {
			t.Errorf("no backgroundVideo issue at %s in %v", path, issues)
		}
	}
}
