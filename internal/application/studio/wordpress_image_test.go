package studio

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestWordPressReservesThemeImageRatioWithoutChangingSavedBlock(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindTheme, "simple")
	if _, err := e.studio.AddAsset(ctx, dir, "header-photo.png", pngBytes(t)); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	for i := range w.Design.Parts {
		if w.Design.Parts[i].Area == design.AreaHeader {
			w.Design.Parts[i].Nodes = append(w.Design.Parts[i].Nodes, design.Node{Type: design.NodeImage,
				Props: map[string]string{"src": "assets/header-photo.png", "alt": "Native responsive photo"}})
		}
	}
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	result, err := e.studio.ExportTo(ctx, dir, "wordpress", ExportOptions{Folder: true})
	if err != nil || len(result.Artifacts) != 1 {
		t.Fatalf("WordPress theme: %+v, %v", result, err)
	}
	root := result.Artifacts[0].Path
	functions, err := os.ReadFile(filepath.Join(root, "functions.php"))
	if err != nil || !strings.Contains(string(functions), "render_block_core/image") ||
		!strings.Contains(string(functions), "'header-photo.png' => array( 2, 2 )") {
		t.Fatalf("theme-render hook did not include the image's measured dimensions: %v", err)
	}
	patterns, err := os.ReadDir(filepath.Join(root, "patterns"))
	if err != nil {
		t.Fatal(err)
	}
	found := false
	for _, pattern := range patterns {
		data, err := os.ReadFile(filepath.Join(root, "patterns", pattern.Name()))
		if err != nil {
			t.Fatal(err)
		}
		if strings.Contains(string(data), "Native responsive photo") {
			found = true
			if strings.Contains(string(data), `width="2"`) || strings.Contains(string(data), `height="2"`) {
				t.Fatal("regenerating width and height attributes must not invalidate the editable block")
			}
		}
	}
	if !found {
		t.Fatal("missing stock core/image theme pattern")
	}
}
