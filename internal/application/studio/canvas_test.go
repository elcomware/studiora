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
	frame, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, d.Pages[0].ID, "")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(frame.Body, "&lt;b&gt;Only in the draft canvas&lt;/b&gt;") ||
		strings.Contains(frame.Body, title) || !strings.Contains(frame.Body, "data-studiora=") ||
		!strings.Contains(frame.CSS, "--content-width:") {
		t.Fatalf("unexpected canvas body or style")
	}
	if _, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, "missing", ""); !IsNotFound(err) {
		t.Fatalf("missing page: %v", err)
	}
	if _, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, d.Pages[0].ID, "single"); err != nil {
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
	frame, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, doc, doc.Pages[0].ID, "")
	if err != nil || !strings.Contains(frame.Body, "assets/long-clip.mp4") {
		t.Fatalf("canvas did not render the project's media reference: %v", err)
	}
	if store.reads != 0 || store.opens != 0 {
		t.Fatalf("listing and draft canvas performed %d bulk reads and %d media opens; want neither", store.reads, store.opens)
	}
}
