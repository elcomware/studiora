package studio

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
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
