package wordpress

import (
	"encoding/xml"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestListMarkerAppearanceInEditableWordPressContentAndTheme(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{
		Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "7", "markerColor": "accent", "markerScale": "large", "markerGap": "wide"},
		Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Keep my native list text"}}},
	})
	src := ports.Source{Kind: project.KindSite, Name: "Styled markers", Slug: "marker-site", Design: d}
	bundles, err := (Target{}).Compile(src)
	if err != nil || len(bundles) != 2 {
		t.Fatalf("expected theme plus portable content: %v", err)
	}
	css := string(bundles[0].Files["marker-site/theme.json"])
	for _, want := range []string{".studiora-marker-color-accent", "var(--wp--preset--color--accent)", ".studiora-marker-size-large", ".studiora-marker-gap-wide", "padding-inline-start: 0.5em"} {
		if !strings.Contains(css, want) {
			t.Errorf("theme JSON lost scoped marker rule %q", want)
		}
	}
	var feed struct {
		Items []struct {
			Content string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
		} `xml:"channel>item"`
	}
	if err := xml.Unmarshal(bundles[1].Files["marker-site-content/content.xml"], &feed); err != nil {
		t.Fatal(err)
	}
	markup := ""
	for _, item := range feed.Items {
		if strings.Contains(item.Content, "Keep my native list text") {
			markup = item.Content
		}
	}
	checkBlocks(t, "editable marker list", markup)
	for _, want := range []string{
		`"className":"studiora-marker-color-accent studiora-marker-size-large studiora-marker-gap-wide"`,
		"<!-- wp:list-item", `<ol start="7" class="wp-block-list studiora-marker-color-accent studiora-marker-size-large studiora-marker-gap-wide">`,
	} {
		if !strings.Contains(markup, want) {
			t.Errorf("editable native export lost %q", want)
		}
	}
}
