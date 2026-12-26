package studio

import (
	"bytes"
	"encoding/json"
	"io/fs"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/woocommerce"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestSavedListStylesStayInPrivateProjectAndHistoryOnly(t *testing.T) {
	e := newEnv()
	e.studio.Targets = registry.New().Add(html.Target{}, nil).Add(wordpress.Target{}, e.rt).Add(woocommerce.Target{}, nil).Add(drupal.Target{}, nil)
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	const secret = "Private named appearance 75919"
	w.Design.ListStyles = []design.SavedListStyle{
		{ID: "notice", Name: secret, Levels: []design.ListStyleLevel{{Bullets: &design.ListStyleAppearance{Marker: "chevron", Color: "accent", Align: "optical"}}}},
	}
	saved, err := e.studio.SaveDesign(ctx, dir, *w.Design)
	if err != nil || saved.Design.Schema != design.ListStyleSchemaVersion {
		t.Fatalf("private save schema %d %v", saved.Design.Schema, err)
	}
	w, err = e.studio.Load(ctx, dir)
	if err != nil || len(w.Design.ListStyles) != 1 || w.Design.ListStyles[0].Name != secret {
		t.Fatalf("load did not restore style catalog: %v", err)
	}
	snapshot, err := e.studio.SaveVersion(ctx, dir, "Keep author settings")
	if err != nil {
		t.Fatal(err)
	}
	history, err := e.studio.ReadVersion(ctx, dir, snapshot.ID)
	if err != nil || len(history.ListStyles) != 1 || history.ListStyles[0].Name != secret {
		t.Fatalf("history lost catalog: %v", err)
	}
	active, err := e.studio.source(ctx, w.Manifest, dir, "wordpress", false, false)
	if err != nil || active.Design == nil || len(active.Design.ListStyles) != 0 || active.Design.Schema != design.SchemaVersion {
		t.Fatalf("target source leaked private metadata or horizon: %v", err)
	}
	rejectPrivate := func(label string, b []byte) {
		t.Helper()
		if bytes.Contains(b, []byte(secret)) || bytes.Contains(b, []byte("listStyles")) {
			t.Errorf("%s emitted the studio-only catalog", label)
		}
	}
	canvas, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, *w.Design, w.Design.Pages[0].ID, "", "")
	if err != nil {
		t.Fatal(err)
	}
	raw, err := json.Marshal(canvas)
	if err != nil {
		t.Fatal(err)
	}
	rejectPrivate("canvas", raw)
	checkFolder := func(label, path string) {
		t.Helper()
		n := 0
		err := filepath.WalkDir(path, func(p string, d fs.DirEntry, err error) error {
			if err != nil || d.IsDir() {
				return err
			}
			b, err := os.ReadFile(p)
			if err != nil {
				return err
			}
			n++
			rejectPrivate(label, b)
			return nil
		})
		if err != nil || n == 0 {
			t.Fatalf("empty or unreadable %s output: %v", label, err)
		}
	}
	for _, target := range []string{"html", "wordpress", "woocommerce", "drupal"} {
		out, err := e.studio.ExportTo(ctx, dir, target, ExportOptions{Folder: true, Dest: t.TempDir()})
		if err != nil || len(out.Artifacts) == 0 {
			t.Fatalf("export %s: %v", target, err)
		}
		for _, a := range out.Artifacts {
			checkFolder(target, a.Path)
		}
	}
	if _, err := e.studio.StartLive(ctx, dir); err != nil || len(e.rt.started) != 1 {
		t.Fatalf("start local fixture live build: %v", err)
	}
	checkFolder("live build", e.rt.started[0].BuildDir)
}
