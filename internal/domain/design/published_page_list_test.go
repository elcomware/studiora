package design

import (
	"bytes"
	"encoding/json"
	"reflect"
	"strings"
	"testing"
)

func TestPublishedPageListSchemaAndScopedPersistence(t *testing.T) {
	n := Node{Type: NodeType("published-page-list"), Props: map[string]string{"pageListLimit": "6", "pageListEmpty": "Nothing here"}}
	d := load(t, "simple")
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
	if err := d.Validate(); err == nil || !strings.Contains(err.Error(), "published page list requires schema 16") {
		t.Fatalf("expected schema protection, got %v", err)
	}
	up := d.ForWrite()
	if up.Schema != 16 || up.Validate() != nil || up.CheckReadableSchema() != nil {
		t.Fatalf("saved schema %d: %v", up.Schema, up.Validate())
	}
	b, err := json.Marshal(up)
	if err != nil {
		t.Fatal(err)
	}
	var opened Document
	if err := json.Unmarshal(b, &opened); err != nil {
		t.Fatal(err)
	}
	if err := opened.Validate(); err != nil {
		t.Fatal(err)
	}
	again, _ := json.Marshal(opened.ForWrite())
	if !bytes.Equal(b, again) || opened.PublishedDesign().Schema != 16 {
		t.Fatal("round trip changed document or export lost public schema")
	}
	opened.Pages[0].Nodes = opened.Pages[0].Nodes[:len(opened.Pages[0].Nodes)-1]
	if opened.ForWrite().Schema != 16 || opened.PublishedDesign().Schema != 1 {
		t.Fatal("saved floor not sticky or empty public floor not trimmed")
	}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, n)
	if err := d.ForWrite().Validate(); err == nil || !strings.Contains(err.Error(), "only in page content") {
		t.Fatalf("shared part accepted: %v", err)
	}
	up.Schema = MaxReadableSchemaVersion + 1
	if up.CheckReadableSchema() == nil || up.ForWrite().Schema != up.Schema {
		t.Fatal("future document must be refused without downgrading")
	}
}

func TestPublishedPageListRejectsMalformedPropsAndManualItems(t *testing.T) {
	for _, c := range []struct {
		props    map[string]string
		children []Node
	}{
		{props: map[string]string{"pageListLimit": "25"}},
		{props: map[string]string{"pageListLimit": "06"}},
		{props: map[string]string{"pageListLimit": "0"}},
		{props: map[string]string{"pageListLimit": "3", "pageListBadgePosition": "before"}},
		{props: map[string]string{"pageListLimit": "3", "pageListBadge": " ", "pageListBadgePosition": "before"}},
		{props: map[string]string{"pageListLimit": "3", "pageListEmpty": "invalid\x00copy"}},
		{props: map[string]string{"pageListLimit": "3", "pageListEmpty": strings.Repeat("日", 161)}},
		{props: map[string]string{"pageListLimit": "3", "pageListOrder": "runtime"}},
		{props: map[string]string{"pageListLimit": "3", "pageListLanguage": "en"}},
		{props: map[string]string{"pageListLimit": "3"}, children: []Node{{Type: NodeListItem, Props: map[string]string{"text": "fake"}}}},
	} {
		d := load(t, "simple")
		n := Node{Type: NodeType("published-page-list"), Props: c.props, Children: c.children}
		d.Pages[0].Nodes = append(d.Pages[0].Nodes, n)
		if err := d.ForWrite().Validate(); err == nil || strings.Contains(err.Error(), "unknown node type") {
			t.Fatalf("invalid configuration %#v was not specifically rejected: %v", c, err)
		}
	}
}

func TestPublishedPageListOnlyUsesPublishedExactLocale(t *testing.T) {
	d := Document{Site: &Site{Language: "en", Locales: []ContentLocale{{Tag: "fr-CA", Label: "French"}}}, Pages: []Page{
		{ID: "home", Home: true, Title: "Home", Status: PagePublished},
		{ID: "accueil", TranslationOf: "home", Language: "fr-ca", Title: "Accueil", Status: PagePublished},
		{ID: "source", Language: "fr-CA", Title: "Main", Status: PageDraft},
		{ID: "hidden", Language: "fr-CA", Title: "AA DRAFT", Status: PageDraft},
		{ID: "english", Title: "AAA English", Status: PagePublished},
		{ID: "first", Language: "fr-CA", Title: "bêta", Status: PagePublished},
		{ID: "second", Language: "fr-CA", Title: "BÊTA", Status: PagePublished},
		{ID: "last", Language: "fr-CA", Title: "zèbre", Status: PagePublished},
	}}
	n := Node{Type: NodeType("published-page-list"), Props: map[string]string{"pageListLimit": "2", "pageListOrder": "title", "pageListBadge": " Ressource ", "pageListBadgePosition": "before", "pageListEmpty": " Rien. "}}
	got, err := ProjectPublishedPageList(d, "source", n)
	want := PublishedPageList{Items: []PublishedPageItem{{PageID: "first", Title: "bêta"}, {PageID: "second", Title: "BÊTA"}}, Badge: "Ressource", BadgeBefore: true}
	if err != nil || !reflect.DeepEqual(got, want) {
		t.Fatalf("localized order/limit: %#v %v", got, err)
	}
	d.Pages[5].Status = PageDraft
	d.Pages[6].Status = PageDraft
	d.Pages[7].Status = PageDraft
	got, err = ProjectPublishedPageList(d, "source", n)
	if err != nil || !reflect.DeepEqual(got, PublishedPageList{Empty: "Rien."}) {
		t.Fatalf("must show only authored empty result: %#v %v", got, err)
	}
	n.Props["pageListHome"] = "true"
	got, err = ProjectPublishedPageList(d, "source", n)
	if err != nil || len(got.Items) != 1 || got.Items[0].PageID != "accueil" {
		t.Fatalf("explicit home inclusion: %#v %v", got, err)
	}
	if _, err := ProjectPublishedPageList(d, "missing", n); err == nil {
		t.Fatal("unknown owning page accepted")
	}
}
