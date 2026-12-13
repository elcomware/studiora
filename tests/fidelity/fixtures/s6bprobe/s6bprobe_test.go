package s6bprobe

import (
	"path/filepath"
	"reflect"
	"testing"
	"time"

	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	embedded "studiora/starters"
	"studiora/tests/fidelity/fixtures/layoutprobe"
)

func TestS6bFixtureSavesThroughStudio(t *testing.T) {
	ctx := t.Context()
	raw, err := embedded.Designs.ReadFile("designs/blank.json")
	if err != nil {
		t.Fatal(err)
	}
	layout := project.Layout{Root: filepath.Join(t.TempDir(), "fidelity-blank")}
	manifest, err := project.New(project.NewInput{
		ID: "p1", Name: "Fidelity Blank", Kind: project.KindSite, Target: html.ID,
		Starter: project.Starter{Kind: project.StarterBlank, ID: "blank"}, Now: time.Unix(0, 0),
	})
	if err != nil {
		t.Fatal(err)
	}
	store := &fsstore.Store{}
	if err := store.Create(ctx, layout, manifest, map[string][]byte{"design/site.json": raw}); err != nil {
		t.Fatal(err)
	}
	ss := &studio.Service{Store: store, Designs: store, Targets: registry.New().Add(html.Target{}, nil)}
	workspace, err := ss.Load(ctx, layout.Root)
	if err != nil {
		t.Fatal(err)
	}
	doc := *workspace.Design
	layoutprobe.Add(&doc)
	before := append([]design.Page(nil), doc.Pages...)
	fixture := Add(&doc)
	saved, err := ss.SaveDesign(ctx, layout.Root, doc)
	if err != nil {
		t.Fatal(err)
	}
	if len(saved.Design.Pages) != len(before)+1 || !reflect.DeepEqual(saved.Design.Pages[:len(before)], before) {
		t.Fatal("S6b must add exactly one page without replacing any existing page")
	}
	page := saved.Design.Pages[len(before)]
	if page.ID != "fidelity-s6b" || page.Slug != "fidelity-s6b" || page.Home || page.Status != design.PagePublished {
		t.Fatalf("missing separately published S6b page: %+v", page)
	}
	if got := saved.Design.Tokens.Elements["quote"]["fontSize"]; got != "28px" {
		t.Errorf("expected the nested-quote font regression fixture, got %q", got)
	}
	want := []struct {
		id string
		ty design.NodeType
	}{{"s6b-map", design.NodeMap}, {"s6b-youtube", design.NodeEmbed}, {"s6b-vimeo", design.NodeEmbed}}
	if len(fixture.Consent) != len(want) {
		t.Fatalf("got %d consent placeholders, want %d", len(fixture.Consent), len(want))
	}
	for i, item := range want {
		got := page.Nodes[9+i]
		if got.Type != item.ty || got.Prop("anchor") != item.id || fixture.Consent[i].ID != item.id {
			t.Errorf("consent %d lost its expected authored node and anchor: %+v", i, got)
		}
	}
}
