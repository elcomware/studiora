package wordpress

import (
	"encoding/json"
	"fmt"
	"slices"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/consent"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestS6bThemeKeepsNativeBlocksAndShipsConsent(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{
		Type: design.NodeArea, Props: map[string]string{"name": "example-widget", "anchor": "widget-region"},
	})
	home := &d.Pages[0]
	home.Nodes = append(home.Nodes,
		design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "anchor": "hours", "animation": "rise", "animationDelay": "300"}, Children: []design.Node{
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Opening hours", "anchor": "opening", "rotate": "-5", "rotate@desktop": "0"}},
		}},
		design.Node{Type: design.NodeVideo, Props: map[string]string{"src": "assets/authored.webm", "anchor": "clip", "ratio": "4:3"}},
		design.Node{Type: design.NodeMap, Props: map[string]string{"lat": "51.51", "lng": "-0.13", "label": "Our bakery", "anchor": "find-us", "height": "321px"}},
		design.Node{Type: design.NodeEmbed, Props: map[string]string{"provider": "youtube", "video": "dQw4w9WgXcQ", "title": "Mixing dough", "start": "30"}},
		design.Node{Type: design.NodeEmbed, Props: map[string]string{"provider": "vimeo", "video": "76979871", "title": "Baking bread", "start": "45"}},
	)
	src := ports.Source{Kind: project.KindSite, Live: true, Slug: "example", Design: d,
		Assets: map[string][]byte{"authored.webm": []byte("video")}}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	var content liveContent
	if err := json.Unmarshal(bundles[1].Files["example-content/pages.json"], &content); err != nil {
		t.Fatal(err)
	}
	markup := content.Pages[0].Content
	checkBlocks(t, "site page", markup)
	for _, want := range []string{
		`"anchor":"hours"`, `<section class="wp-block-group`, ` id="hours"`, ` id="opening"`,
		"<!-- wp:html -->", ` class="studiora-consent"`, ` aria-label="Our bakery"`, ` id="find-us"`,
		`<button type="button" data-studiora-consent-button hidden`,
		`data-studiora-consent-url="https://www.openstreetmap.org/export/embed.html?`,
		`data-studiora-consent-url="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&amp;start=30"`,
		`data-studiora-consent-url="https://player.vimeo.com/video/76979871?autoplay=1&amp;dnt=1#t=45s"`,
	} {
		if !strings.Contains(markup, want) {
			t.Errorf("page content lacks %q", want)
		}
	}
	if strings.Contains(markup, "<iframe") || strings.Contains(markup, "<!-- wp:embed") {
		t.Error("page content contains eager embed markup")
	}
	files := bundles[0].Files
	var pattern string
	for name, data := range files {
		if strings.HasPrefix(name, "example/patterns/") && strings.Contains(string(data), "assets/authored.webm") {
			pattern = string(data)
		}
	}
	for _, want := range []string{`"anchor":"clip"`, ` id="clip"`, "studiora-ratio-4-3", `get_theme_file_uri( 'assets/authored.webm' )`, " controls"} {
		if !strings.Contains(pattern, want) {
			t.Errorf("local video pattern lacks %q", want)
		}
	}
	if got := string(files["example/"+consent.Script]); got != consent.JS {
		t.Fatal("theme must ship the shared consent script")
	}
	functions := string(files["example/functions.php"])
	for _, want := range []string{
		"wp_enqueue_script( 'example-consent'", "get_theme_file_uri( 'studiora-consent.js' )", "'strategy' => 'defer'",
		"add_filter( 'render_block'", "get_attribute( 'id' )", "set_attribute( 'id'", "}, 10, 2 );",
	} {
		if !strings.Contains(functions, want) {
			t.Errorf("functions.php lacks %q", want)
		}
	}
	css := string(files["example/theme.json"])
	for _, want := range []string{"rotate: -5deg", "rotate: 0deg", "animation-delay: 300ms", "@keyframes studiora-enter-rise", "aspect-ratio: 4 / 3"} {
		if !strings.Contains(css, want) {
			t.Errorf("theme.json lacks %q", want)
		}
	}
	part := string(files["example/parts/"+d.Parts[0].ID+".html"])
	if !strings.Contains(part, "studiora-anchor-widget-region") {
		t.Errorf("widget's dynamic block lacks an anchor marker: %s", part)
	}
}

func TestS6bCompatibilityIdentifiesAnchorAndMapOwners(t *testing.T) {
	d := loadStarter(t, "simple")
	home := &d.Pages[0]
	index := len(home.Nodes)
	home.Nodes = append(home.Nodes,
		design.Node{Type: design.NodeMap, Props: map[string]string{"lat": "NaN", "lng": "0", "label": "Invalid map"}},
		design.Node{Type: design.NodeTable, Children: []design.Node{{Type: design.NodeTableRow, Props: map[string]string{"anchor": "row-location"},
			Children: []design.Node{{Type: design.NodeTableCell, Props: map[string]string{"text": "Data", "anchor": "cell-location"}}},
		}}},
	)
	src := ports.Source{Kind: project.KindSite, Slug: "example", Design: d}
	issues := (Target{}).Compatibility(src)
	for owner, field := range map[string]string{
		fmt.Sprintf("page:%s/%d", home.ID, index):       "lat",
		fmt.Sprintf("page:%s/%d/0", home.ID, index+1):   "anchor",
		fmt.Sprintf("page:%s/%d/0/0", home.ID, index+1): "anchor",
	} {
		if !slices.ContainsFunc(issues, func(issue design.Issue) bool {
			return issue.Path == owner && strings.Contains(issue.Message, field)
		}) {
			t.Errorf("no %s Compatibility issue at %s in %v", field, owner, issues)
		}
	}
}

func TestS6bCompatibilityReportsCoRenderedAnchors(t *testing.T) {
	d := loadStarter(t, "simple")
	home := &d.Pages[0]
	shared := design.Node{Type: design.NodeGroup, Props: map[string]string{"anchor": "shared-location"}}
	first := fmt.Sprintf("part:%s/%d", d.Parts[0].ID, len(d.Parts[0].Nodes))
	second := fmt.Sprintf("page:%s/%d", home.ID, len(home.Nodes))
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, shared)
	home.Nodes = append(home.Nodes, shared)
	if err := d.Validate(); err != nil {
		t.Fatal(err)
	}
	issues := (Target{}).Compatibility(ports.Source{Kind: project.KindSite, Slug: "example", Design: d})
	if !slices.ContainsFunc(issues, func(issue design.Issue) bool {
		return issue.Path == second && strings.Contains(issue.Message, `anchor "shared-location"`) && strings.Contains(issue.Message, first)
	}) {
		t.Errorf("want duplicate anchor at %s mentioning %s, got %v", second, first, issues)
	}
}
