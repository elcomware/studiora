package studio

import (
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestCoverShowsTheSavedHomePageWithoutWriting(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	before := treeState(t, dir)
	cover, err := e.studio.Cover(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	if cover.Kind != project.KindSite || cover.ProjectID == "" || cover.Frame == nil ||
		!strings.Contains(cover.Frame.Body, "Say what you do in one line") || !strings.Contains(cover.Frame.CSS, "--content-width:") {
		t.Fatalf("cover is not the styled home page: %+v", cover)
	}
	if got, ok := e.studio.Dir(cover.ProjectID); !ok || got != dir {
		t.Fatalf("cover images cannot be served: %q %v", got, ok)
	}
	if after := treeState(t, dir); after != before {
		t.Fatalf("cover changed the project:\n%s\n%s", before, after)
	}

	// The next cover shows what was saved in between.
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(w.Design)
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal([]byte(strings.ReplaceAll(string(raw), "Say what you do in one line", "Fresh bread daily")), &doc); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.SaveDesign(ctx, dir, doc); err != nil {
		t.Fatal(err)
	}
	cover, err = e.studio.Cover(ctx, dir)
	if err != nil || cover.Frame == nil || !strings.Contains(cover.Frame.Body, "Fresh bread daily") {
		t.Fatalf("cover is out of date: %v", err)
	}
}

func TestCoverOfAPluginHasNoPicture(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindPlugin, "wp-block-plugin")
	cover, err := e.studio.Cover(ctx, dir)
	if err != nil || cover.Kind != project.KindPlugin || cover.Frame != nil {
		t.Fatalf("plugin cover: %+v, %v", cover, err)
	}
	if _, err := e.studio.Cover(ctx, filepath.Join(t.TempDir(), "gone")); err == nil {
		t.Fatal("a missing project has a cover")
	}
}

func TestCoverOfACopyLeavesTheOpenProjectAlone(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	copied := filepath.Join(t.TempDir(), "copy")
	if err := os.CopyFS(copied, os.DirFS(dir)); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	cover, err := e.studio.Cover(ctx, copied)
	if err != nil || cover.Frame != nil {
		t.Fatalf("a copy drew another folder's images: %+v, %v", cover, err)
	}
	if got, _ := e.studio.Dir(w.Manifest.ID); got != dir {
		t.Fatalf("the open project now reads %q", got)
	}
	// Once the original is gone, its ID belongs to the copy.
	if err := os.Rename(dir, dir+"-moved"); err != nil {
		t.Fatal(err)
	}
	if cover, err = e.studio.Cover(ctx, copied); err != nil || cover.Frame == nil {
		t.Fatalf("copy has no cover after the original moved: %v", err)
	}
}

func treeState(t *testing.T, dir string) string {
	t.Helper()
	var out strings.Builder
	err := filepath.Walk(dir, func(path string, info os.FileInfo, err error) error {
		if err == nil {
			out.WriteString(path + info.ModTime().String() + info.Mode().String() + "\n")
		}
		return err
	})
	if err != nil {
		t.Fatal(err)
	}
	return out.String()
}
