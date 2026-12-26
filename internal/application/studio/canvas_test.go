package studio

import (
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestCanvasRendersUnsavedDesignWithoutWritingIt(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	title := "<b>Only in the draft canvas</b>"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes,
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": title}})
	frame, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, d.Pages[0].ID, "", "")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(frame.Body, "&lt;b&gt;Only in the draft canvas&lt;/b&gt;") ||
		strings.Contains(frame.Body, title) || !strings.Contains(frame.Body, "data-studiora=") ||
		!strings.Contains(frame.CSS, "--content-width:") {
		t.Fatalf("unexpected canvas body or style")
	}
	if _, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, "missing", "", ""); !IsNotFound(err) {
		t.Fatalf("missing page: %v", err)
	}
	if _, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, d.Pages[0].ID, "single", ""); err != nil {
		t.Fatalf("sample post preview: %v", err)
	}
	persisted, err := e.studio.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil || persisted.Revision != d.Revision || len(persisted.Pages[0].Nodes) == len(d.Pages[0].Nodes) {
		t.Fatalf("canvas changed persisted design: revision %d, error %v", persisted.Revision, err)
	}
}

type countedCanvasStore struct {
	ports.ProjectStore
	reads int
	opens int
}

func (s *countedCanvasStore) ReadTree(ctx context.Context, dir string) (map[string][]byte, error) {
	s.reads++
	return s.ProjectStore.ReadTree(ctx, dir)
}

func (s *countedCanvasStore) OpenMedia(ctx context.Context, l project.Layout, name string) (io.ReadSeekCloser, error) {
	s.opens++
	return s.ProjectStore.OpenMedia(ctx, l, name)
}

func TestAssetListingAndCanvasDoNotReadMediaContents(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	const size = 32 << 20
	clip, err := os.Create(filepath.Join((project.Layout{Root: dir}).Assets(), "long-clip.mp4"))
	if err != nil {
		t.Fatal(err)
	}
	err = clip.Truncate(size)
	closeErr := clip.Close()
	if err != nil || closeErr != nil {
		t.Fatalf("prepare sparse media: %v, %v", err, closeErr)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	store := &countedCanvasStore{ProjectStore: e.studio.Store}
	e.studio.Store = store
	list, err := e.studio.Assets(ctx, dir)
	if err != nil || len(list) != 1 || list[0].Name != "long-clip.mp4" || list[0].Size != size || list[0].Kind != "video" {
		t.Fatalf("media inventory = %+v, %v", list, err)
	}
	doc := *w.Design
	doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, design.Node{
		Type: design.NodeVideo, Props: map[string]string{"src": "assets/long-clip.mp4"},
	})
	frame, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, doc, doc.Pages[0].ID, "", "")
	if err != nil || !strings.Contains(frame.Body, "assets/long-clip.mp4") {
		t.Fatalf("canvas did not render the project's media reference: %v", err)
	}
	if store.reads != 0 || store.opens != 0 {
		t.Fatalf("listing and draft canvas performed %d bulk reads and %d media opens; want neither", store.reads, store.opens)
	}
}

func TestCanvasProjectsFirstGridSpanBeforeAutosave(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	doc := *w.Design
	page := &doc.Pages[0]
	page.Nodes = append(page.Nodes, design.Node{Type: design.NodeGroup,
		Props: map[string]string{"layout": "grid", "gridColumns": "2", "gridRows": "1"},
		Children: []design.Node{
			{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true", "gridColumnSpan": "2"}},
			{Type: design.NodeGroup, Props: map[string]string{"gridCell": "true"}},
		},
	})
	frame, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, doc, page.ID, "", "")
	if err != nil || !strings.Contains(frame.Body, "data-grid-placement") || !strings.Contains(frame.CSS, "--studiora-column-span") {
		t.Fatalf("draft span cannot render before its first save: %v", err)
	}
	current, err := e.studio.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil || current.Schema != design.SchemaVersion || current.Revision != doc.Revision || len(current.Pages[0].Nodes) >= len(page.Nodes) {
		t.Fatalf("draft render changed the primary bytes: %v", err)
	}
}

func TestCanvasShowsTheSectionsOfItsLanguage(t *testing.T) {
	e := newEnv()
	w, err := e.studio.Load(ctx, e.create(t, project.KindSite, "simple"))
	if err != nil {
		t.Fatal(err)
	}
	doc := *w.Design
	doc.Schema = design.SectionLanguagesSchemaVersion
	doc.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français", OnPage: true}}}
	section := func(text string, languages ...string) design.Node {
		return design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": text}, Languages: languages}
	}
	doc.Pages[0].Nodes = []design.Node{section("Bonjour", "fr"), section("Hello", design.InOriginal)}
	for language, want := range map[string][2]string{"": {"Hello", "/1"}, "fr": {"Bonjour", "/0"}} {
		frame, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, doc, doc.Pages[0].ID, "", language)
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(frame.Body, "Bonjour") == strings.Contains(frame.Body, "Hello") || !strings.Contains(frame.Body, want[0]) ||
			!strings.Contains(frame.Body, `data-studiora="page:`+doc.Pages[0].ID+want[1]+`"`) {
			t.Errorf("%q does not show just %s, at its own place", language, want[0])
		}
	}
}
