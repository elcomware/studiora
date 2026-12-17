package design

import (
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func visitorListFixture() Node {
	return Node{Type: NodeList, Props: map[string]string{
		"anchor": "campus-events", "ordered": "true", "start": "9", "reversed": "true",
		"visitorSearch": "true", "visitorCategories": "true", "visitorInitials": "true", "visitorBatch": "2",
	}, Children: []Node{
		{Type: NodeListItem, Props: map[string]string{"text": "ألبومات المكتبة", "visitorCategoryKey": "events", "visitorCategoryLabel": "فعاليات"}},
		{Type: NodeListItem, Props: map[string]string{"text": "École et formation", "rich": `<a href="#courses">École et formation</a>`, "visitorCategoryKey": "courses", "visitorCategoryLabel": "Formations"}},
		{Type: NodeListItem, Props: map[string]string{"text": "Reference"}},
	}}
}

func visitorListDesign(t *testing.T, nodes ...Node) Document {
	t.Helper()
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, nodes...)
	return d
}

func TestVisitorListWritesOnlyIntentAndRoundTrips(t *testing.T) {
	old := load(t, "simple")
	if !reflect.DeepEqual(old, old.ForWrite()) || old.CheckReadableSchema() != nil {
		t.Fatal("opening an ordinary project changed the format")
	}
	list := visitorListFixture()
	d := visitorListDesign(t, list)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "visitor list requires schema 12") {
		t.Fatalf("the old format accepted an opt-in or gave the wrong error: %v", err)
	}
	ready := d.ForWrite()
	if ready.Schema != 12 || ready.CheckReadableSchema() != nil || ready.Validate() != nil {
		t.Fatalf("valid authored visitor list did not upgrade: v%d, %v", ready.Schema, ready.Validate())
	}
	raw, err := json.Marshal(ready)
	if err != nil {
		t.Fatal(err)
	}
	var reopened Document
	if err := json.Unmarshal(raw, &reopened); err != nil {
		t.Fatal(err)
	}
	if reopened.CheckReadableSchema() != nil || reopened.Validate() != nil ||
		!reflect.DeepEqual(reopened.Pages[0].Nodes[len(reopened.Pages[0].Nodes)-1], list) {
		t.Fatalf("reopened design did not keep author intent and native list: %v", reopened.Validate())
	}
	reopened.Pages[0].Nodes = reopened.Pages[0].Nodes[:len(reopened.Pages[0].Nodes)-1]
	if reopened.ForWrite().Schema != 12 {
		t.Fatal("removing the visitor options downgraded the saved design")
	}
}

func TestVisitorListRequiresStableBoundedOptions(t *testing.T) {
	for _, tc := range []struct {
		name string
		edit func(*Node)
		want string
	}{
		{"anchor required", func(n *Node) { delete(n.Props, "anchor") }, "visitor list needs an anchor"},
		{"existing anchor syntax", func(n *Node) { n.Props["anchor"] = "not valid" }, "anchor must be a slug"},
		{"wrong boolean", func(n *Node) { n.Props["visitorSearch"] = "yes" }, "valid visitorSearch"},
		{"batch zero", func(n *Node) { n.Props["visitorBatch"] = "0" }, "visitorBatch must be a whole number from 1 to 50"},
		{"batch over limit", func(n *Node) { n.Props["visitorBatch"] = "51" }, "visitorBatch must be a whole number from 1 to 50"},
		{"batch leading zero", func(n *Node) { n.Props["visitorBatch"] = "02" }, "visitorBatch must be a whole number from 1 to 50"},
		{"breakpoint cannot differ", func(n *Node) { n.Props["visitorSearch@mobile"] = "true" }, "cannot differ per device"},
		{"category pair required", func(n *Node) { delete(n.Children[0].Props, "visitorCategoryLabel") }, "category key and label"},
		{"category key bounds", func(n *Node) { n.Children[0].Props["visitorCategoryKey"] = "a" + strings.Repeat("x", 32) }, "category key must be a slug"},
		{"category label bounds", func(n *Node) { n.Children[0].Props["visitorCategoryLabel"] = strings.Repeat("é", 61) }, "category label must be plain text"},
		{"category label no controls", func(n *Node) { n.Children[0].Props["visitorCategoryLabel"] = "Unsafe\nlabel" }, "category label must be plain text"},
		{"category label consistent", func(n *Node) { n.Children[1].Props["visitorCategoryKey"] = "events" }, "one label"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			list := visitorListFixture()
			tc.edit(&list)
			if err := visitorListDesign(t, list).ForWrite().Validate(); err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("wanted %q, got %v", tc.want, err)
			}
		})
	}
	duplicate := visitorListDesign(t, visitorListFixture(), visitorListFixture()).ForWrite()
	if err := duplicate.Validate(); err == nil || !strings.Contains(err.Error(), `anchor "campus-events" is already used`) {
		t.Fatalf("two same-scope lists cannot share their visitor control anchor: %v", err)
	}
}

func TestVisitorCategoriesCanBeDormant(t *testing.T) {
	list := visitorListFixture()
	list.Props = map[string]string{"ordered": "true"}
	d := visitorListDesign(t, list).ForWrite()
	if d.Schema != 12 || d.Validate() != nil {
		t.Fatalf("turning off controls should keep valid authored labels without requiring an anchor: v%d, %v", d.Schema, d.Validate())
	}
}
