package design

import (
	"strings"
	"testing"
)

func someRichListItem() Node {
	return Node{
		Type: NodeListItem,
		Props: map[string]string{
			"text": "Existing title", "rich": "<strong>Existing</strong> <a href=\"#title\">title</a>",
			"richItemSummary": "Bring water. أهلاً", "richItemBadge": "New",
			"richItemImage": "assets/guide.png", "richItemAlt": "Campus map",
			"richItemAction": "Ask a question", "richItemURL": "#questions",
		},
		Children: []Node{{Type: NodeList, Children: []Node{{Type: NodeListItem, Props: map[string]string{"text": "Nested point"}}}}},
	}
}

func appendRichListForTest(t *testing.T, item Node) Document {
	t.Helper()
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeList, Props: map[string]string{"ordered": "true", "start": "4", "reversed": "true"}, Children: []Node{
		item, {Type: NodeListItem, Props: map[string]string{"text": "Unchanged peer"}},
	}})
	return d
}

func TestRichListItemProtectsTypedContent(t *testing.T) {
	n := someRichListItem()
	d := appendRichListForTest(t, n)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "requires schema 11") {
		t.Errorf("rich list item must be protected from older readers: %v", err)
	}
	writable := d.ForWrite()
	if writable.Schema != 11 || writable.CheckReadableSchema() != nil || writable.Validate() != nil {
		t.Fatalf("invalid upgraded design: version %d, issues %v", writable.Schema, writable.Validate())
	}
	if got := writable.AssetUses("guide.png"); got != 1 {
		t.Fatalf("local image should count as owned by this item, got %d", got)
	}
	after := writable.Pages[0].Nodes[len(writable.Pages[0].Nodes)-1]
	if after.Prop("start") != "4" || after.Prop("reversed") != "true" || after.Children[0].Children[0].Children[0].Prop("text") != "Nested point" || after.Children[1].Prop("text") != "Unchanged peer" || after.Children[0].Prop("rich") != n.Prop("rich") {
		t.Fatalf("original list content changed: %#v", after)
	}
	after.Children[0].Props = map[string]string{"text": "Existing title"}
	if writable.ForWrite().Schema != 11 {
		t.Fatal("schema was downgraded after removing rich detail")
	}
}

func TestRichListItemRejectsInvalidOptionalFields(t *testing.T) {
	for _, tc := range []struct{ name, key, value, problem string }{
		{"remote image", "richItemImage", "https://example.test/photo.png", "local raster"},
		{"path traversal", "richItemImage", "assets/../photo.png", "local raster"},
		{"image without alt", "richItemAlt", "", "alt text"},
		{"alt without image", "richItemImage", "", "alt text"},
		{"action without label", "richItemAction", "", "action label and destination"},
		{"label without destination", "richItemURL", "", "action label and destination"},
		{"unsupported scheme", "richItemURL", "unknown:reference", "safe action destination"},
		{"ambiguous path", "richItemURL", `/\elsewhere.test`, "safe action destination"},
		{"long badge", "richItemBadge", strings.Repeat("é", 49), "badge"},
		{"control in plain heading", "richItemAction", "Ask\x00", "action label"},
		{"device-specific", "richItemBadge@mobile", "New", "cannot differ"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			n := someRichListItem()
			n.Props[tc.key] = tc.value
			err := appendRichListForTest(t, n).ForWrite().Validate()
			if err == nil || !strings.Contains(err.Error(), tc.problem) {
				t.Fatalf("wanted %q, got %v", tc.problem, err)
			}
		})
	}
	t.Run("foreign node", func(t *testing.T) {
		d := load(t, "simple")
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, Node{Type: NodeParagraph, Props: map[string]string{"text": "A paragraph", "richItemBadge": "New"}})
		if e := d.ForWrite().Validate(); e == nil || !strings.Contains(e.Error(), "has no property") {
			t.Fatalf("foreign property accepted: %v", e)
		}
	})
}

func TestRichListItemMakesInlinePresentationDormantWithoutErasingIt(t *testing.T) {
	item := someRichListItem()
	item.Children = nil
	list := Node{Type: NodeList, Props: map[string]string{"listInlineSeparator": "dot"}, Children: []Node{item}}
	if got := list.ListInlineSeparator(); got != "" {
		t.Fatalf("card should not inline as %q", got)
	}
	list.Children[0].Props = map[string]string{"text": "Plain item"}
	if got := list.ListInlineSeparator(); got != "dot" {
		t.Fatalf("authored inline choice did not return, got %q", got)
	}
}
