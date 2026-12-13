package regionprobe

import (
	"bytes"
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

func TestS5ProbeSavesThroughStudio(t *testing.T) {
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
	before := append([]design.Template(nil), doc.Templates...)
	probe, err := Add(ctx, ss, layout.Root, &doc)
	if err != nil {
		t.Fatal(err)
	}
	saved, err := ss.SaveDesign(ctx, layout.Root, doc)
	if err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(saved.Design.Templates[:len(before)], before) {
		t.Fatal("S5 changed the existing starter or S4 templates")
	}
	page, ok := saved.Design.Page("fidelity-s5")
	if !ok || page.Home || page.Slug != "fidelity-s5" || page.Status != design.PagePublished || page.Template != "fidelity-s5" {
		t.Fatalf("expected a separately routed published S5 page, got %+v", page)
	}
	tpl := saved.Design.TemplateFor(page)
	if tpl.Sidebar == nil || tpl.Sidebar.Height != "full" {
		t.Fatalf("expected a full-height sidebar on the S5 template, got %+v", tpl.Sidebar)
	}
	header, ok := saved.Design.Part(tpl.Nodes[0].Prop("ref"))
	if !ok || header.ID != "fidelity-s5-header" || !header.Overlay {
		t.Fatalf("expected a dedicated overlay header, got %+v", header)
	}
	if len(page.Nodes) != 1 || page.Nodes[0].Prop("backgroundVideo") != "assets/s5-background.webm" ||
		page.Nodes[0].Prop("backgroundImage") != "assets/s5-hero.svg" || saved.Design.Site.Icon != "assets/s5-icon.svg" {
		t.Fatalf("missing saved local S5 asset references: %+v %+v", page.Nodes, saved.Design.Site)
	}
	if probe.HeroPath != "page:fidelity-s5/0" || probe.VideoPath != probe.HeroPath {
		t.Fatalf("browser manifest does not identify the authored S5 hero: %+v", probe)
	}
	files, err := store.ReadTree(ctx, layout.Assets())
	if err != nil {
		t.Fatal(err)
	}
	video := VideoBytes()
	if len(files) != 3 || len(video) != 532 || !bytes.Equal(files["s5-background.webm"], video) {
		t.Fatal("the shared WebM and SVG assets must reach the Studio asset tree")
	}
	video[0] = 0
	if bytes.Equal(video, VideoBytes()) {
		t.Fatal("the shared media bytes must be independent of the caller")
	}
}
