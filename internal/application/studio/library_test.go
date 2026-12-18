package studio

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestLibraryCarriesSectionsAndTheirFilesBetweenProjects(t *testing.T) {
	e := newEnv()
	e.studio.Library = t.TempDir()
	a := e.create(t, project.KindSite, "simple")
	b := e.create(t, project.KindSite, "simple")
	logo := pngBytes(t)
	if _, err := e.studio.AddAsset(ctx, a, "logo.png", logo); err != nil {
		t.Fatal(err)
	}
	other := append(pngBytes(t), 0) // another file under the same name
	if _, err := e.studio.AddAsset(ctx, b, "logo.png", other); err != nil {
		t.Fatal(err)
	}
	section := design.Node{Type: design.NodeGroup, Children: []design.Node{
		{Type: design.NodeImage, Props: map[string]string{"src": "assets/logo.png", "alt": "Logo"}},
		{Type: design.NodeImage, Props: map[string]string{"src": "assets/gone.png", "alt": "Missing"}},
	}}
	item, err := e.studio.SaveToLibrary(ctx, a, "  Logo band ", section)
	if err != nil || item.Name != "Logo band" || item.Type != "group" || len(item.Assets) != 1 || item.Assets[0] != "logo.png" {
		t.Fatalf("save = %+v, %v", item, err)
	}
	if items, err := e.studio.LibraryItems(ctx); err != nil || len(items) != 1 || items[0].ID != item.ID {
		t.Fatalf("items = %+v, %v", items, err)
	}

	// Into another project with its own logo.png: the file comes along under
	// a new name and the node follows it.
	n, err := e.studio.InsertFromLibrary(ctx, b, item.ID)
	if err != nil {
		t.Fatal(err)
	}
	src := n.Children[0].Props["src"]
	if src == "assets/logo.png" || n.Children[1].Props["src"] != "assets/gone.png" {
		t.Fatalf("inserted node = %+v", n)
	}
	got, _ := os.ReadFile(filepath.Join(project.Layout{Root: b}.Assets(), src[len("assets/"):]))
	if string(got) != string(logo) {
		t.Fatalf("%s was not the saved logo", src)
	}
	if kept, _ := os.ReadFile(filepath.Join(project.Layout{Root: b}.Assets(), "logo.png")); string(kept) != string(other) {
		t.Fatal("inserting replaced the project's own logo.png")
	}

	// Back into the first project: the same file is shared, not copied.
	n, err = e.studio.InsertFromLibrary(ctx, a, item.ID)
	if err != nil || n.Children[0].Props["src"] != "assets/logo.png" {
		t.Fatalf("insert into source = %+v, %v", n, err)
	}
	if list, _ := e.studio.Assets(ctx, a); len(list) != 1 {
		t.Fatalf("source assets = %+v", list)
	}

	// The library folder is outside the project: its files are checked as
	// uploads are.
	os.WriteFile(filepath.Join(e.studio.Library, "assets", item.ID, "logo.png"), []byte("<html>"), 0o644)
	if _, err := e.studio.InsertFromLibrary(ctx, b, item.ID); !errors.Is(err, ErrAssetType) {
		t.Fatalf("tampered file: %v", err)
	}

	if err := e.studio.RemoveFromLibrary(ctx, item.ID); err != nil {
		t.Fatal(err)
	}
	if items, _ := e.studio.LibraryItems(ctx); len(items) != 0 {
		t.Fatalf("after remove: %+v", items)
	}
	for _, id := range []string{item.ID, "../items/x", ""} {
		if _, err := e.studio.InsertFromLibrary(ctx, a, id); !errors.Is(err, ErrLibraryItem) {
			t.Errorf("insert %q: %v", id, err)
		}
		if err := e.studio.RemoveFromLibrary(ctx, id); !errors.Is(err, ErrLibraryItem) {
			t.Errorf("remove %q: %v", id, err)
		}
	}
}

func TestLibraryRefusals(t *testing.T) {
	e := newEnv()
	a := e.create(t, project.KindSite, "simple")
	if _, err := e.studio.LibraryItems(ctx); !errors.Is(err, ErrNoLibrary) {
		t.Fatalf("no library: %v", err)
	}
	e.studio.Library = t.TempDir()
	if _, err := e.studio.SaveToLibrary(ctx, a, "x", design.Node{Type: "marquee"}); err == nil {
		t.Fatal("unknown type saved")
	}
	big := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": string(make([]byte, MaxLibraryNode))}}
	if _, err := e.studio.SaveToLibrary(ctx, a, "big", big); err == nil {
		t.Fatal("oversized section saved")
	}
	os.MkdirAll(filepath.Join(e.studio.Library, "items"), 0o755)
	os.WriteFile(filepath.Join(e.studio.Library, "items", "broken.json"), []byte("{"), 0o644)
	if items, err := e.studio.LibraryItems(ctx); err != nil || len(items) != 0 {
		t.Fatalf("damaged file listed: %+v %v", items, err)
	}
	plugin := e.create(t, project.KindPlugin, "wp-block-plugin")
	if _, err := e.studio.SaveToLibrary(ctx, plugin, "x", design.Node{Type: design.NodeParagraph}); !errors.Is(err, ErrNoDesign) {
		t.Fatalf("plugin project: %v", err)
	}
}

func TestRemoveLibraryPreservesUnlistedLocalFiles(t *testing.T) {
	e := newEnv()
	e.studio.Library = t.TempDir()
	dir := e.create(t, project.KindSite, "simple")
	if _, err := e.studio.AddAsset(ctx, dir, "photo.png", pngBytes(t)); err != nil {
		t.Fatal(err)
	}
	item, err := e.studio.SaveToLibrary(ctx, dir, "Section", design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/photo.png", "alt": "Photo"}})
	if err != nil {
		t.Fatal(err)
	}
	folder := filepath.Join(e.studio.Library, "assets", item.ID)
	foreign := filepath.Join(folder, "my notes.txt")
	if err := os.WriteFile(foreign, []byte("keep"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := e.studio.RemoveFromLibrary(ctx, item.ID); err != nil {
		t.Fatal(err)
	}
	if b, err := os.ReadFile(foreign); err != nil || string(b) != "keep" {
		t.Fatalf("unlisted file was modified: %v", err)
	}
	if _, err := os.Stat(filepath.Join(folder, "photo.png")); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("saved asset still present: %v", err)
	}
}

func TestLibraryCopiesSharedDividerAppearanceWithoutCrossProjectReference(t *testing.T) {
	e := newEnv()
	e.studio.Library = t.TempDir()
	a, b := e.create(t, project.KindSite, "simple"), e.create(t, project.KindSite, "simple")
	n := design.Node{Type: design.NodeGroup, Children: []design.Node{{Type: design.NodeSeparator, Props: map[string]string{
		"dividerKind": "line", "dividerStyleRef": "origin-catalog", "dividerStyle": "dashed", "borderWidth": "7px", "color": "accent", "anchor": "still-here",
	}}}}
	info, err := e.studio.SaveToLibrary(ctx, a, "Rule", n)
	if err != nil {
		t.Fatal(err)
	}
	copied, err := e.studio.InsertFromLibrary(ctx, b, info.ID)
	if err != nil {
		t.Fatal(err)
	}
	r := copied.Children[0]
	if r.Prop("dividerStyleRef") != "" || r.Prop("color") != "" || r.Prop("dividerFixedColor") != "#3858e9" || r.Prop("borderWidth") != "7px" || r.Prop("anchor") != "still-here" {
		t.Fatalf("copy should carry the appearance and placement, not its project link: %+v", r.Props)
	}
	if n.Children[0].Prop("dividerStyleRef") != "origin-catalog" {
		t.Fatal("copy mutated the original")
	}
}
