package design

import (
	"reflect"
	"testing"
)

func TestDiff(t *testing.T) {
	a := load(t, "simple")
	if got := Diff(a, a); len(got) != 0 {
		t.Fatalf("a design differs from itself: %+v", got)
	}
	b := load(t, "simple")
	b.Revision += 5
	if got := Diff(a, b); len(got) != 0 {
		t.Fatalf("the revision counted as a change: %+v", got)
	}
	b.Pages[0].Title = "Welcome"
	b.Pages = append(b.Pages, Page{ID: "news", Slug: "news", Title: "News", Status: "publish"})
	removed := b.Pages[1]
	b.Pages = append(b.Pages[:1], b.Pages[2:]...)
	b.Parts[0].Nodes = append(b.Parts[0].Nodes, Node{Type: NodeSpacer})
	b.Tokens.Colors[0].Value = "#123456"
	b.Site = &Site{Language: "fr"}
	got := Diff(a, b)
	want := []Change{
		{Kind: "changed", Area: "page", Name: "Welcome", Where: "page:" + a.Pages[0].ID, Note: `renamed from "` + a.Pages[0].Title + `"`},
		{Kind: "added", Area: "page", Name: "News", Where: "page:news"},
		{Kind: "removed", Area: "page", Name: removed.Title},
		{Kind: "changed", Area: "part", Name: a.Parts[0].Name, Where: "part:" + a.Parts[0].ID},
		{Kind: "changed", Area: "styles", Name: "Colours"},
		{Kind: "changed", Area: "site", Name: "Website settings"},
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Diff =\n%+v\nwant\n%+v", got, want)
	}
}
