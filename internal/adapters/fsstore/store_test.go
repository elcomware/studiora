package fsstore

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"testing"
	"time"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

var ctx = context.Background()

func manifest(t *testing.T) project.Manifest {
	t.Helper()
	m, err := project.New(project.NewInput{
		ID: "p1", Name: "Acme", Kind: project.KindSite, Target: "wordpress",
		Pins:    map[string]string{"wordpress": "7.2"},
		Starter: project.Starter{Kind: project.StarterBlank, ID: "blank"},
		Now:     time.Unix(0, 0),
	})
	if err != nil {
		t.Fatal(err)
	}
	return m
}

func TestCreateThenLoadRoundTrips(t *testing.T) {
	l := project.Layout{Root: filepath.Join(t.TempDir(), "acme")}
	m := manifest(t)
	s := &Store{}
	if err := s.Create(ctx, l, m, map[string][]byte{"design/site.json": []byte("{}")}); err != nil {
		t.Fatal(err)
	}
	for _, d := range l.Dirs(m.Kind) {
		if fi, err := os.Stat(d); err != nil || !fi.IsDir() {
			t.Fatalf("missing dir %s", d)
		}
	}
	if b, err := os.ReadFile(l.Design()); err != nil || string(b) != "{}" {
		t.Fatalf("design not written: %v %q", err, b)
	}
	got, err := s.Load(ctx, l.Root)
	if err != nil {
		t.Fatal(err)
	}
	if !got.CreatedAt.Equal(m.CreatedAt) || got.Slug != m.Slug || got.Target != "wordpress" || got.Pins["wordpress"] != "7.2" {
		t.Fatalf("round trip mismatch: %+v vs %+v", got, m)
	}
	if _, err := os.Stat(filepath.Join(l.Root, ".gitignore")); err != nil {
		t.Fatal("gitignore missing")
	}
}

func TestCreateRefusesNonEmptyFolder(t *testing.T) {
	dir := t.TempDir()
	keep := filepath.Join(dir, "mine.txt")
	os.WriteFile(keep, []byte("x"), 0o644)
	err := (&Store{}).Create(ctx, project.Layout{Root: dir}, manifest(t), nil)
	if !errors.Is(err, ports.ErrFolderNotEmpty) {
		t.Fatalf("got %v", err)
	}
	if _, err := os.Stat(keep); err != nil {
		t.Fatal("user file touched")
	}
}

// A missing parent is refused, not created: a mistyped location must not
// leave a stray folder tree behind.
func TestCreateRefusesMissingParent(t *testing.T) {
	base := t.TempDir()
	root := filepath.Join(base, "typo", "acme")
	err := (&Store{}).Create(ctx, project.Layout{Root: root}, manifest(t), nil)
	if !errors.Is(err, ports.ErrParentMissing) {
		t.Fatalf("err = %v", err)
	}
	if _, err := os.Stat(filepath.Join(base, "typo")); !errors.Is(err, fs.ErrNotExist) {
		t.Fatal("a folder was created for a missing parent")
	}
	file := filepath.Join(base, "file")
	os.WriteFile(file, []byte("x"), 0o644)
	if err := (&Store{}).Create(ctx, project.Layout{Root: filepath.Join(file, "acme")}, manifest(t), nil); !errors.Is(err, ports.ErrParentMissing) {
		t.Fatalf("parent is a file: err = %v", err)
	}
}

func TestCreateRejectsUnsafePathsAndCleansUp(t *testing.T) {
	root := filepath.Join(t.TempDir(), "acme")
	err := (&Store{}).Create(ctx, project.Layout{Root: root}, manifest(t), map[string][]byte{"../escape": nil})
	if err == nil {
		t.Fatal("unsafe path accepted")
	}
	if _, err := os.Stat(root); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("folder created for a rejected project")
	}
	// A failure after creation removes what was made.
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := (&Store{}).Create(ctx, project.Layout{Root: root}, manifest(t), map[string][]byte{"a": nil}); err == nil {
		t.Fatal("cancelled create succeeded")
	}
	if _, err := os.Stat(root); !errors.Is(err, os.ErrNotExist) {
		t.Fatal("half project left behind")
	}
}

func TestLoadNotAProject(t *testing.T) {
	if _, err := (&Store{}).Load(ctx, t.TempDir()); !errors.Is(err, ports.ErrNotAProject) {
		t.Fatalf("got %v", err)
	}
}

func TestReadWriteTree(t *testing.T) {
	dir := filepath.Join(t.TempDir(), ".studiora", "build", "site")
	s := &Store{}
	if got, err := s.ReadTree(ctx, dir); err != nil || len(got) != 0 {
		t.Fatalf("missing folder: %v %v", got, err)
	}
	first := map[string][]byte{"a/style.css": []byte("1"), "a/parts/header.html": []byte("h"), "b/x": []byte("x")}
	if err := s.WriteTree(ctx, dir, first); err != nil {
		t.Fatal(err)
	}
	second := map[string][]byte{"a/style.css": []byte("2"), "a/templates/index.html": []byte("i")}
	if err := s.WriteTree(ctx, dir, second); err != nil {
		t.Fatal(err)
	}
	got, err := s.ReadTree(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || string(got["a/style.css"]) != "2" || string(got["a/templates/index.html"]) != "i" {
		t.Fatalf("tree = %v", got)
	}
	for _, gone := range []string{"a/parts", "b"} {
		if _, err := os.Stat(filepath.Join(dir, gone)); !errors.Is(err, os.ErrNotExist) {
			t.Errorf("%s not removed", gone)
		}
	}
	if fi, _ := os.Stat(filepath.Join(dir, "a/style.css")); fi.Mode().Perm() != 0o644 {
		t.Errorf("mode = %v", fi.Mode())
	}
	if err := s.WriteTree(ctx, dir, map[string][]byte{"../x": nil}); err == nil {
		t.Fatal("unsafe path accepted")
	}
}

func TestReadTreeSkipsSymlinks(t *testing.T) {
	dir := t.TempDir()
	secret := filepath.Join(t.TempDir(), "secret")
	os.WriteFile(secret, []byte("s"), 0o600)
	os.WriteFile(filepath.Join(dir, "ok"), []byte("o"), 0o644)
	if err := os.Symlink(secret, filepath.Join(dir, "link")); err != nil {
		t.Skip("symlinks unsupported")
	}
	got, _ := (&Store{}).ReadTree(ctx, dir)
	if _, ok := got["link"]; ok || len(got) != 1 {
		t.Fatalf("tree = %v", got)
	}
}

func TestSaveDesignRevisions(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	doc := design.Document{Meta: design.Meta{Name: "A"}}
	saved, err := s.SaveDesign(ctx, l, doc)
	if err != nil || saved.Revision != 1 || saved.Schema != design.SchemaVersion {
		t.Fatalf("first save: %+v %v", saved, err)
	}
	if _, err := s.SaveDesign(ctx, l, doc); !errors.Is(err, ports.ErrConflict) {
		t.Fatalf("stale save: %v", err)
	}
	saved.Meta.Name = "B"
	again, err := s.SaveDesign(ctx, l, saved)
	if err != nil || again.Revision != 2 {
		t.Fatalf("second save: %+v %v", again, err)
	}
	loaded, err := s.LoadDesign(ctx, l)
	if err != nil || loaded.Meta.Name != "B" || loaded.Revision != 2 {
		t.Fatalf("load: %+v %v", loaded, err)
	}
}

func TestLoadDesignRefusesNewerSchema(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	os.MkdirAll(filepath.Dir(l.Design()), 0o755)
	os.WriteFile(l.Design(), []byte(`{"schema": 99}`), 0o644)
	if _, err := (&Store{}).LoadDesign(ctx, l); err == nil {
		t.Fatal("newer schema accepted")
	}
}

func TestSaveDesignRefusesBothFuturePayloadAndFutureOnDisk(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	saved, err := s.SaveDesign(ctx, l, design.Document{})
	if err != nil {
		t.Fatal(err)
	}
	before, err := os.ReadFile(l.Design())
	if err != nil {
		t.Fatal(err)
	}
	future := saved
	future.Schema = design.MaxReadableSchemaVersion + 1
	if _, err := s.SaveDesign(ctx, l, future); err == nil {
		t.Fatal("future payload was normalized instead of refused")
	}
	if after, err := os.ReadFile(l.Design()); err != nil || string(after) != string(before) {
		t.Fatalf("refused payload changed the current bytes: %v", err)
	}
	raw := []byte(fmt.Sprintf(`{"schema":%d,"revision":%d,"futureOnly":"preserve"}`, future.Schema, saved.Revision))
	if err := os.WriteFile(l.Design(), raw, 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.SaveDesign(ctx, l, saved); err == nil {
		t.Fatal("compatible writer replaced a newer-format project")
	}
	if after, err := os.ReadFile(l.Design()); err != nil || string(after) != string(raw) {
		t.Fatalf("older write changed future on-disk bytes: %v", err)
	}
}

func TestSafeRel(t *testing.T) {
	for p, ok := range map[string]bool{"a": true, "a/b.css": true, "": false, "/a": false, "../a": false, "a/../b": false, `a\b`: false, "c:x": false, ".": false} {
		if SafeRel(p) != ok {
			t.Errorf("SafeRel(%q) = %v", p, !ok)
		}
	}
}

func TestLoadRejectsManifestAliases(t *testing.T) {
	dir := t.TempDir()
	if err := writeJSON(filepath.Join(dir, "other.json"), manifest(t)); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink("other.json", filepath.Join(dir, project.ManifestFile)); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
	if _, err := (&Store{}).Load(ctx, dir); err == nil {
		t.Fatal("a manifest must be a regular file, not an alias")
	}
}

func TestSaveDesignKeepsTraySchemaOnOlderUndoSnapshot(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	base, err := s.SaveDesign(ctx, l, design.Document{})
	if err != nil {
		t.Fatal(err)
	}
	activated := base
	activated.Schema = design.EditorTraySchemaVersion
	activated, err = s.SaveDesign(ctx, l, activated)
	if err != nil {
		t.Fatal(err)
	}
	base.Revision = activated.Revision
	undone, err := s.SaveDesign(ctx, l, base)
	if err != nil || undone.Schema != design.EditorTraySchemaVersion {
		t.Fatalf("undo downgraded a tray project: schema %d, err %v", undone.Schema, err)
	}
}

func TestSaveDesignKeepsGridSchemaOnLegacyUndoSnapshot(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	base, err := s.SaveDesign(ctx, l, design.Document{})
	if err != nil {
		t.Fatal(err)
	}
	activated := base
	activated.Schema = 3
	activated, err = s.SaveDesign(ctx, l, activated)
	if err != nil {
		t.Fatal(err)
	}
	base.Revision = activated.Revision
	undone, err := s.SaveDesign(ctx, l, base)
	if err != nil || undone.Schema != 3 {
		t.Fatalf("undo downgraded prepared grid geometry format: %d, %v", undone.Schema, err)
	}
}

func TestSharedDividerStyleHasStickySavedSchemaEvenAfterCatalogIsRemoved(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	first, err := s.SaveDesign(ctx, l, design.Document{Meta: design.Meta{Name: "Private layout"}, DividerStyles: []design.SharedDividerStyle{
		{ID: "studio-line", Name: "A reusable line", Style: "dashed", Thickness: "3px", FixedColor: "#2c3c76"},
	}})
	if err != nil || first.Schema != 19 {
		t.Fatalf("shared style save: schema %d, %v", first.Schema, err)
	}
	reopened, err := s.LoadDesign(ctx, l)
	if err != nil || len(reopened.DividerStyles) != 1 || reopened.DividerStyles[0].ID != "studio-line" {
		t.Fatalf("could not load actual stored metadata: %v", err)
	}
	reopened.DividerStyles = nil
	reopened.Schema = 1
	second, err := s.SaveDesign(ctx, l, reopened)
	if err != nil || second.Schema != 19 || second.PublishedDesign().Schema != design.SchemaVersion {
		t.Fatalf("storage rollback protection missing after removing the last style: %d, %v", second.Schema, err)
	}
}
