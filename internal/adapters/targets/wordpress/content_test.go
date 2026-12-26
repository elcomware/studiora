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

// Live site builds and portable site exports have distinct content formats.
// Theme projects do not create either bundle.
func TestLiveContentOnlyForLiveSites(t *testing.T) {
	for _, c := range []struct {
		kind        project.Kind
		live        bool
		want        int
		contentFile string
	}{
		{project.KindSite, true, 2, ContentFile},
		{project.KindSite, false, 2, "content.xml"},
		{project.KindTheme, true, 1, ""},
		{project.KindTheme, false, 1, ""},
	} {
		bundles, err := Target{}.Compile(liveSource(t, c.kind, c.live))
		if err != nil {
			t.Fatal(err)
		}
		if len(bundles) != c.want {
			t.Fatalf("%s live=%v: %d bundles, want %d", c.kind, c.live, len(bundles), c.want)
		}
		if c.contentFile != "" && len(bundles[1].Files["acme-content/"+c.contentFile]) == 0 {
			t.Fatalf("%s live=%v did not produce %s", c.kind, c.live, c.contentFile)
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

// The Media Library gets the website's own files, those of the home page
// first, with their descriptions. Files WordPress refuses stay in the theme.
func TestLiveContentMedia(t *testing.T) {
	src := liveSource(t, project.KindSite, true)
	picture := func(name, alt string) design.Node {
		return design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/" + name, "alt": alt}}
	}
	src.Design.Pages = []design.Page{
		{ID: "about", Slug: "about", Title: "About", Status: design.PagePublished},
		{ID: "contact", Slug: "contact", Title: "Contact", Status: design.PagePublished, Nodes: []design.Node{picture("team.webp", "The team"), picture("bread.webp", "Bread")}},
		{ID: "home", Slug: "home", Title: "Home", Home: true, Status: design.PagePublished, Nodes: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"backgroundImage": "assets/bread.webp"}, Children: []design.Node{picture("logo.svg", "Logo")}}}},
	}
	src.Assets = map[string][]byte{"a-spare.png": []byte("spare"), "bread.webp": []byte("bread"), "team.webp": []byte("team"), "logo.svg": []byte("<svg/>"), "font.woff2": []byte("font")}
	media := func() []LiveMedia {
		t.Helper()
		bundles, err := Target{}.Compile(src)
		if err != nil {
			t.Fatal(err)
		}
		var got liveContent
		if err := json.Unmarshal(bundles[1].Files["acme-content/"+ContentFile], &got); err != nil {
			t.Fatal(err)
		}
		return got.Media
	}
	got := media()
	want := []LiveMedia{
		{File: "themes/acme/assets/bread.webp", Title: "bread", Alt: "Bread"},
		{File: "themes/acme/assets/team.webp", Title: "team", Alt: "The team"},
		{File: "themes/acme/assets/a-spare.png", Title: "a-spare"},
	}
	if len(got) != len(want) {
		t.Fatalf("media = %+v", got)
	}
	for i, m := range got {
		if m.Stamp == "" {
			t.Errorf("%s has no stamp", m.File)
		}
		m.Stamp = ""
		if m != want[i] {
			t.Errorf("media %d = %+v, want %+v", i, m, want[i])
		}
	}
	src.Assets["bread.webp"] = []byte("fresh bread")
	if again := media(); again[0].Stamp == got[0].Stamp || again[1].Stamp != got[1].Stamp {
		t.Error("only a changed file gets another stamp")
	}
}
