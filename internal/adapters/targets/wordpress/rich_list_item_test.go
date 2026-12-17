package wordpress

import (
	"strings"
	"testing"

	"studiora/internal/ports"

	"studiora/internal/domain/design"
)

func TestRichListItemProducesNativePortableBlocks(t *testing.T) {
	d := loadStarter(t, "simple")
	list := design.Node{Type: design.NodeList, Props: map[string]string{"ordered": "true", "start": "4", "reversed": "true"}, Children: []design.Node{
		{Type: design.NodeListItem, Props: map[string]string{
			"text": "Existing title", "rich": "Existing <a href=\"#title\">title</a>",
			"richItemSummary": "Bring water & a map", "richItemBadge": "New",
			"richItemImage": "assets/campus.png", "richItemAlt": "Campus map",
			"richItemAction": "Ask a question", "richItemURL": "#questions",
		}, Children: []design.Node{{Type: design.NodeList, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Nested point"}}}}}},
		{Type: design.NodeListItem, Props: map[string]string{"text": "Peer item"}},
	}}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, list)
	protected := d.ForWrite()
	if err := protected.Validate(); err != nil {
		t.Fatal(err)
	}
	w := &blockWriter{doc: &protected, slug: "sample", patterns: map[string][]byte{}, assetURL: func(name string) string { return "https://sample.test/wp-content/uploads/" + name }}
	w.list(list)
	got := w.b.String()
	at := -1
	for _, want := range []string{`<ol reversed start="4" class="wp-block-list">`, `Existing <a href="#title">title</a>`, `<!-- wp:group`, `Bring water &amp; a map`, `<strong>New</strong>`, `<!-- wp:image`, `src="https://sample.test/wp-content/uploads/campus.png" alt="Campus map"`, `<!-- wp:buttons`, `href="#questions">Ask a question</a>`, `<!-- /wp:group -->`, `Nested point`, `Peer item`} {
		next := strings.Index(got, want)
		if next <= at {
			t.Fatalf("absent/out-of-order %q in %s", want, got)
		}
		at = next
	}
	if len(w.patterns) != 0 || strings.Contains(got, `<!-- wp:html`) {
		t.Fatalf("portable content should have only native editable blocks: %s", got)
	}
	checkBlocks(t, "rich-native-list", got)
}

func TestRichListCompatibilityExplainsNativeInsertionLimit(t *testing.T) {
	d := loadStarter(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeList, Children: []design.Node{
		{Type: design.NodeListItem, Props: map[string]string{"text": "Old title", "richItemSummary": "New detail"}},
	}})
	protected := d.ForWrite()
	if css := layoutCSS(&protected); !strings.Contains(css, ".studiora-rich-list-item") {
		t.Error("theme lost scoped rich-list appearance")
	}
	for _, issue := range (Target{}).Compatibility(ports.Source{Design: &protected}) {
		if issue.Code == "rich-list-native-content" && issue.Disposition == "fallback" && strings.Contains(issue.Message, "cannot add") {
			return
		}
	}
	t.Error("missing exact WordPress explanation")
}
