package html

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

func TestRichListItemKeepsNativeOrderPreviewAndExport(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{
		Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "4", "reversed": "true"},
		Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{
			"text": "Existing title", "rich": "Existing <a href=\"#title\">title</a>",
			"richItemSummary": "Bring water & a map", "richItemBadge": "New",
			"richItemImage": "assets/campus.png", "richItemAlt": "Campus map",
			"richItemAction": "Ask a question", "richItemURL": "#questions",
		}, Children: []design.Node{{Type: design.NodeList, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Nested point"}}}}}}, {Type: design.NodeListItem, Props: map[string]string{"text": "Peer item"}}},
	})
	protected := d.ForWrite()
	for _, preview := range []bool{false, true} {
		p := string(compile(t, ports.Source{Design: &protected, Preview: preview, Assets: map[string][]byte{"campus.png": {1}}}).Files["site/index.html"])
		p = withoutWritable(p)
		at := -1
		for _, want := range []string{
			`<ol class="list" reversed start="4"`,
			`Existing <a href="#title">title</a>`,
			`<div class="studiora-rich-list-item">`, `Bring water &amp; a map`,
			`<strong>New</strong>`, `src="assets/campus.png" alt="Campus map"`,
			`href="#questions">Ask a question</a>`, `Nested point`, `Peer item`,
		} {
			next := strings.Index(p, want)
			if next <= at {
				t.Fatalf("preview %v: absent/out-of-order %q", preview, want)
			}
			at = next
		}
		if strings.Contains(p, `data-studiora-list-copy>Existing <a href="#title">title</a><div`) {
			t.Fatal("extra details must not be captured by inline editing")
		}
	}
}

func TestRichListStylesDoNotChangePlainExport(t *testing.T) {
	d := loadStarter(t, "simple")
	plain := compile(t, ports.Source{Design: d})
	if strings.Contains(string(plain.Files["site/"+Stylesheet]), "studiora-rich-list-item") {
		t.Fatal("plain export gained styles for unused rich details")
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeList, Children: []design.Node{
		{Type: design.NodeListItem, Props: map[string]string{"text": "Read this", "richItemSummary": "First visit"}},
	}})
	protected := d.ForWrite()
	with := compile(t, ports.Source{Design: &protected})
	css := string(with.Files["site/"+Stylesheet])
	for _, part := range []string{".studiora-rich-list-item", "border-inline-start", "white-space: pre-line", ".studiora-rich-list-badge"} {
		if !strings.Contains(css, part) {
			t.Errorf("missing scoped rich item rule %s", part)
		}
	}
}
