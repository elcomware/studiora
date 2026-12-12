package wordpress

import (
	"encoding/json"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func liveSource(t *testing.T, kind project.Kind, live bool) ports.Source {
	d := loadStarter(t, "simple")
	return ports.Source{Kind: kind, Name: "Acme", Slug: "acme", Version: "0.1.0", Design: d, Live: live}
}

// A live build of a website carries its pages; exports and theme projects
// never do (content export is milestone M3).
func TestLiveContentOnlyForLiveSites(t *testing.T) {
	for _, c := range []struct {
		kind project.Kind
		live bool
		want int
	}{
		{project.KindSite, true, 2},
		{project.KindSite, false, 1},
		{project.KindTheme, true, 1},
	} {
		bundles, err := Target{}.Compile(liveSource(t, c.kind, c.live))
		if err != nil {
			t.Fatal(err)
		}
		if len(bundles) != c.want {
			t.Fatalf("%s live=%v: %d bundles, want %d", c.kind, c.live, len(bundles), c.want)
		}
	}
}

func TestLiveContentPages(t *testing.T) {
	src := liveSource(t, project.KindSite, true)
	src.Design.Pages[1].Status = design.PageDraft
	bundles, err := Target{}.Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	b := bundles[1]
	if b.Kind != export.KindContent || b.Root != ContentRoot("acme") {
		t.Fatalf("bundle = %s %s", b.Kind, b.Root)
	}
	raw, ok := b.Files["acme-content/"+ContentFile]
	if !ok {
		t.Fatalf("files = %v", b.Files)
	}
	var got liveContent
	if err := json.Unmarshal(raw, &got); err != nil {
		t.Fatal(err)
	}
	if got.Version != ContentVersion || len(got.Pages) != len(src.Design.Pages) {
		t.Fatalf("content = %+v", got)
	}
	fronts := 0
	for i, p := range got.Pages {
		want := src.Design.Pages[i]
		if p.ID != want.ID || p.Slug != want.Slug || p.Title != want.Title {
			t.Fatalf("page %d = %+v", i, p)
		}
		if p.Front {
			fronts++
		}
		checkBlocks(t, p.Slug, p.Content)
	}
	if fronts != 1 {
		t.Fatalf("%d front pages, want 1", fronts)
	}
	if got.Pages[1].Status != "draft" || got.Pages[0].Status != "publish" {
		t.Fatalf("statuses = %s, %s", got.Pages[0].Status, got.Pages[1].Status)
	}
	if got.Pages[0].Content == "" {
		t.Fatal("home page has no content")
	}
}
