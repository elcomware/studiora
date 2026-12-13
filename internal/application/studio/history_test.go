package studio

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/project"
)

func TestDesignHistorySaveRestoreDelete(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	if vs, err := e.studio.Versions(ctx, dir); err != nil || len(vs) != 0 {
		t.Fatalf("new project versions = %v, %v", vs, err)
	}
	first, err := e.studio.SaveVersion(ctx, dir, "  Before the redesign  ")
	if err != nil || first.Name != "Before the redesign" {
		t.Fatalf("save = %+v, %v", first, err)
	}

	// Change the design, then restore the version.
	l := project.Layout{Root: dir}
	doc, _ := e.studio.Designs.LoadDesign(ctx, l)
	original := doc.Meta.Name
	doc.Meta.Name = "Renamed"
	if _, err := e.studio.SaveDesign(ctx, dir, doc); err != nil {
		t.Fatal(err)
	}
	changes, err := e.studio.CompareVersion(ctx, dir, first.ID)
	if err != nil || len(changes) != 1 || changes[0].Name != "Name and tagline" {
		t.Fatalf("compare = %+v, %v", changes, err)
	}
	if _, err := e.studio.CompareVersion(ctx, dir, "../x"); err == nil {
		t.Fatal("compare accepted a bad id")
	}
	res, err := e.studio.RestoreVersion(ctx, dir, first.ID)
	if err != nil {
		t.Fatal(err)
	}
	if res.Design.Meta.Name != original || res.Design.Revision != doc.Revision+2 {
		t.Fatalf("restored %q at revision %d (was %d)", res.Design.Meta.Name, res.Design.Revision, doc.Revision)
	}

	// The design before the restore was kept, so the restore can be undone.
	vs, _ := e.studio.Versions(ctx, dir)
	if len(vs) != 2 || !strings.HasPrefix(vs[0].Name, "Before restoring") || vs[1].ID != first.ID {
		t.Fatalf("versions = %+v", vs)
	}
	if _, err := e.studio.RestoreVersion(ctx, dir, vs[0].ID); err != nil {
		t.Fatal(err)
	}
	if cur, _ := e.studio.Designs.LoadDesign(ctx, l); cur.Meta.Name != "Renamed" {
		t.Fatalf("undoing the restore gave %q", cur.Meta.Name)
	}

	if err := e.studio.DeleteVersion(ctx, dir, first.ID); err != nil {
		t.Fatal(err)
	}
	if vs, _ := e.studio.Versions(ctx, dir); len(vs) != 2 {
		t.Fatalf("after delete: %+v", vs)
	}
	for _, bad := range []string{"../studiora", "missing", first.ID} {
		if _, err := e.studio.RestoreVersion(ctx, dir, bad); err == nil {
			t.Errorf("restore %q accepted", bad)
		}
		if err := e.studio.DeleteVersion(ctx, dir, bad); err == nil {
			t.Errorf("delete %q accepted", bad)
		}
	}
}

func TestDesignHistorySkipsDamagedFilesAndPlugins(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	h := project.Layout{Root: dir}.History()
	os.MkdirAll(h, 0o755)
	os.WriteFile(filepath.Join(h, "broken.json"), []byte("{"), 0o644)
	os.WriteFile(filepath.Join(h, "notes.txt"), []byte("mine"), 0o644)
	v, err := e.studio.SaveVersion(ctx, dir, strings.Repeat("x", 200))
	if err != nil || len([]rune(v.Name)) != MaxVersionName {
		t.Fatalf("long name: %+v %v", v, err)
	}
	if vs, err := e.studio.Versions(ctx, dir); err != nil || len(vs) != 1 {
		t.Fatalf("versions = %+v, %v", vs, err)
	}
	if b, _ := os.ReadFile(filepath.Join(h, "notes.txt")); string(b) != "mine" {
		t.Fatal("history write removed a file it did not own")
	}
	plugin := e.create(t, project.KindPlugin, "wp-block-plugin")
	if _, err := e.studio.Versions(ctx, plugin); !errors.Is(err, ErrNoDesign) {
		t.Fatalf("plugin project: %v", err)
	}
}
