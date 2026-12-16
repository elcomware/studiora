package studio

import (
	"bytes"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"

	"studiora/internal/domain/design"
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

func TestHistorySurvivesCacheReset(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	l := project.Layout{Root: dir}
	before, err := os.ReadFile(l.Design())
	if err != nil {
		t.Fatal(err)
	}
	kept, err := e.studio.SaveVersion(ctx, dir, "Keep me")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.RemoveAll(l.Internal()); err != nil {
		t.Fatal(err)
	}
	vs, err := e.studio.Versions(ctx, dir)
	if err != nil || len(vs) != 1 || vs[0].ID != kept.ID {
		t.Fatalf("history after cache reset = %+v, %v", vs, err)
	}
	after, err := os.ReadFile(l.Design())
	if err != nil || string(after) != string(before) {
		t.Fatalf("site design changed: %v", err)
	}
}

func TestConcurrentDesignHistory(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	var wg sync.WaitGroup
	for range 6 {
		wg.Go(func() {
			if _, err := e.studio.SaveVersion(ctx, dir, "Keep me"); err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	vs, err := e.studio.Versions(ctx, dir)
	if err != nil || len(vs) != 6 {
		t.Fatalf("concurrent history = %+v, %v", vs, err)
	}
}

func TestHistoryImportsLegacyAndNeverResurrects(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	l := project.Layout{Root: dir}
	kept, err := e.studio.SaveVersion(ctx, dir, "Legacy")
	if err != nil {
		t.Fatal(err)
	}
	file := kept.ID + ".json"
	durable := filepath.Join(l.History(), file)
	legacy := filepath.Join(l.LegacyHistory(), file)
	marker := filepath.Join(l.History(), historyMigrated)
	data, err := os.ReadFile(durable)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.MkdirAll(l.LegacyHistory(), 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(durable, legacy); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(marker, []byte("not a valid marker"), 0644); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.Versions(ctx, dir); err == nil {
		t.Fatal("accepted invalid marker")
	}
	if err := os.Remove(marker); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(durable, data, 0644); err != nil {
		t.Fatal(err)
	}
	vs, err := e.studio.Versions(ctx, dir)
	if err != nil || len(vs) != 1 || vs[0].ID != kept.ID {
		t.Fatalf("migrated history = %+v, %v", vs, err)
	}
	if err := e.studio.DeleteVersion(ctx, dir, kept.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(durable); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("removed snapshot is still on disk: %v", err)
	}
	if b, err := os.ReadFile(legacy); err != nil || string(b) != string(data) {
		t.Fatalf("original history changed: %v", err)
	}
	// Simulate a stale importer writing its copy after the deletion.
	if err := os.WriteFile(durable, data, 0644); err != nil {
		t.Fatal(err)
	}
	if vs, err := e.studio.Versions(ctx, dir); err != nil || len(vs) != 0 {
		t.Fatalf("deleted version made visible by stale writer: %+v, %v", vs, err)
	}
	if _, err := e.studio.RestoreVersion(ctx, dir, kept.ID); err == nil {
		t.Fatal("restored tombstoned version")
	}
}

func TestHistoryImportsVersionKeptAfterRollback(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	l := project.Layout{Root: dir}
	if err := os.MkdirAll(l.LegacyHistory(), 0755); err != nil {
		t.Fatal(err)
	}
	keepInLegacy := func(name string) Version {
		t.Helper()
		v, err := e.studio.SaveVersion(ctx, dir, name)
		if err != nil {
			t.Fatal(err)
		}
		f := v.ID + ".json"
		if err := os.Rename(filepath.Join(l.History(), f), filepath.Join(l.LegacyHistory(), f)); err != nil {
			t.Fatal(err)
		}
		return v
	}
	first := keepInLegacy("Before update")
	if vs, err := e.studio.Versions(ctx, dir); err != nil || len(vs) != 1 || vs[0].ID != first.ID {
		t.Fatalf("first import: %+v, %v", vs, err)
	}
	late := keepInLegacy("After rollback")
	vs, err := e.studio.Versions(ctx, dir)
	if err != nil || len(vs) != 2 || vs[0].ID != late.ID {
		t.Fatalf("second import: %+v, %v; want both versions", vs, err)
	}
	if _, err := os.Stat(filepath.Join(l.LegacyHistory(), late.ID+".json")); err != nil {
		t.Fatal(err)
	}
	if err := os.RemoveAll(filepath.Join(dir, ".studiora")); err != nil {
		t.Fatal(err)
	}
	if vs, err := e.studio.Versions(ctx, dir); err != nil || len(vs) != 2 {
		t.Fatalf("after cache reset: %+v, %v", vs, err)
	}
}

func TestKeepDraftDoesNotReplaceTheSavedDesign(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	layout := project.Layout{Root: dir}
	saved, err := e.studio.Designs.LoadDesign(ctx, layout)
	if err != nil {
		t.Fatal(err)
	}
	draft := saved
	draft.Pages = nil // An unfinished document must remain recoverable.
	version, err := e.studio.KeepDraft(ctx, dir, "Recovered local draft", draft)
	if err != nil || !version.Draft {
		t.Fatalf("keep draft: %+v, %v", version, err)
	}
	reopened, err := e.studio.ReadVersion(ctx, dir, version.ID)
	if err != nil || len(reopened.Pages) != 0 || reopened.Revision != saved.Revision {
		t.Fatalf("read draft: pages=%d revision=%d, %v", len(reopened.Pages), reopened.Revision, err)
	}
	stillSaved, err := e.studio.Designs.LoadDesign(ctx, layout)
	if err != nil || len(stillSaved.Pages) != len(saved.Pages) || stillSaved.Revision != saved.Revision {
		t.Fatalf("durable design was modified: pages=%d revision=%d, %v", len(stillSaved.Pages), stillSaved.Revision, err)
	}
}

func TestLatestInterruptedDraftIsExplicitReadOnlyAndIgnoresAlreadySavedCopy(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	layout := project.Layout{Root: dir}
	saved, err := e.studio.Designs.LoadDesign(ctx, layout)
	if err != nil {
		t.Fatal(err)
	}
	older := saved
	older.Meta.Name = "An older interrupted edit"
	first, err := e.studio.KeepInterruptedDraft(ctx, dir, "First private copy", older)
	if err != nil || !first.Draft || !first.Interrupted {
		t.Fatalf("first interrupted copy = %+v, %v", first, err)
	}
	draft := saved
	draft.Meta.Name = "Print workshop after unexpected shutdown"
	v, err := e.studio.KeepInterruptedDraft(ctx, dir, "Most recent private copy", draft)
	if err != nil || !v.Draft || !v.Interrupted {
		t.Fatalf("most recent interrupted copy = %+v, %v", v, err)
	}
	if _, err := e.studio.KeepDraft(ctx, dir, "A normal kept draft", saved); err != nil {
		t.Fatal(err)
	}
	found, err := e.studio.LatestInterruptedDraft(ctx, dir)
	if err != nil || found == nil || found.ID != v.ID {
		t.Fatalf("reopen found %+v, want %q, %v", found, v.ID, err)
	}
	stillSaved, err := e.studio.Designs.LoadDesign(ctx, layout)
	if err != nil || stillSaved.Revision != saved.Revision || stillSaved.Meta.Name != saved.Meta.Name {
		t.Fatalf("discovery changed the project: %+v, %v", stillSaved.Meta, err)
	}
	olderSaved := saved
	olderSaved.Meta.Name = "An independent newer saved edit"
	out, err := e.studio.SaveDesign(ctx, dir, olderSaved)
	if err != nil || out.Design.Revision <= saved.Revision {
		t.Fatalf("could not write independent saved edit: %+v, %v", out, err)
	}
	found, err = e.studio.LatestInterruptedDraft(ctx, dir)
	if err != nil || found == nil || found.ID != v.ID || found.Revision >= out.Design.Revision {
		t.Fatalf("an independent newer save hid recoverable text: %+v, %v", found, err)
	}
	draft.Revision = out.Design.Revision
	if restored, err := e.studio.SaveDesign(ctx, dir, draft); err != nil || restored.Design.Meta.Name != draft.Meta.Name {
		t.Fatalf("explicitly saving the recovered contents: %+v, %v", restored, err)
	}
	if found, err := e.studio.LatestInterruptedDraft(ctx, dir); err != nil || found != nil {
		t.Fatalf("already saved newest copy offered an older recovery: %+v, %v", found, err)
	}
	if copy, err := e.studio.ReadVersion(ctx, dir, first.ID); err != nil || copy.Meta.Name != older.Meta.Name {
		t.Fatalf("older copy was not left in history: %+v, %v", copy.Meta, err)
	}
}

func TestOrdinaryDraftDoesNotBecomeAnInterruptedRecovery(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	draft, err := e.studio.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		t.Fatal(err)
	}
	draft.Meta.Name = "Ordinary history edit"
	if _, err := e.studio.KeepDraft(ctx, dir, "Private draft kept by author", draft); err != nil {
		t.Fatal(err)
	}
	if found, err := e.studio.LatestInterruptedDraft(ctx, dir); found != nil || err != nil {
		t.Fatalf("ordinary draft announced as a native shutdown: %+v, %v", found, err)
	}
}

func TestFutureHistoryIsNotOpenedRestoredOrDeleted(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	layout := project.Layout{Root: dir}
	before, err := os.ReadFile(layout.Design())
	if err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	older := *w.Design
	older.Meta.Name = "Older compatible draft"
	if _, err := e.studio.KeepInterruptedDraft(ctx, dir, "Older compatible draft", older); err != nil {
		t.Fatal(err)
	}
	current, err := e.studio.KeepInterruptedDraft(ctx, dir, "Draft kept by a future build", *w.Design)
	if err != nil {
		t.Fatal(err)
	}
	filename := filepath.Join(layout.History(), current.ID+".json")
	// A typed older client would silently discard this unknown future field.
	var future struct {
		Version
		Design struct {
			design.Document
			FuturePayload string `json:"futurePayload"`
		}
	}
	future.Version = current
	future.Design.Document = *w.Design
	future.Design.Schema = design.MaxReadableSchemaVersion + 1
	future.Design.FuturePayload = "These exact bytes must survive an older editor"
	raw, err := json.Marshal(future)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filename, raw, 0o600); err != nil {
		t.Fatal(err)
	}

	expectNewer := func(op string, err error) {
		t.Helper()
		if err == nil || !strings.Contains(err.Error(), "newer Studiora") {
			t.Errorf("%s: wanted newer-build error, got %v", op, err)
		}
	}
	_, err = e.studio.LatestInterruptedDraft(ctx, dir)
	expectNewer("discover newest interrupted copy", err)
	_, err = e.studio.ReadVersion(ctx, dir, current.ID)
	expectNewer("read version", err)
	_, err = e.studio.CompareVersion(ctx, dir, current.ID)
	expectNewer("compare version", err)
	_, err = e.studio.RestoreVersion(ctx, dir, current.ID)
	expectNewer("restore version", err)
	expectNewer("delete version", e.studio.DeleteVersion(ctx, dir, current.ID))

	if after, err := os.ReadFile(layout.Design()); err != nil || !bytes.Equal(after, before) {
		t.Fatalf("primary design changed: %v", err)
	}
	if after, err := os.ReadFile(filename); err != nil || !bytes.Equal(after, raw) {
		t.Fatalf("future history changed: %v", err)
	}
	kept, err := e.studio.Versions(ctx, dir)
	if err != nil || len(kept) != 2 || kept[0].ID != current.ID {
		t.Fatalf("future version is not visible: %+v, %v", kept, err)
	}
}

func TestFutureSavePayloadIsNotRewrittenAtTheCurrentSchema(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	layout := project.Layout{Root: dir}
	before, err := os.ReadFile(layout.Design())
	if err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	future := *w.Design
	future.Schema = design.MaxReadableSchemaVersion + 1
	future.Meta.Name = "Unknown future format"
	_, err = e.studio.KeepDraft(ctx, dir, "Future", future)
	if err == nil || !strings.Contains(err.Error(), "newer Studiora") {
		t.Errorf("keep draft accepted future payload: %v", err)
	}
	_, err = e.studio.KeepInterruptedDraft(ctx, dir, "Future interruption", future)
	if err == nil || !strings.Contains(err.Error(), "newer Studiora") {
		t.Errorf("keep interrupted accepted future payload: %v", err)
	}
	_, err = e.studio.SaveDesign(ctx, dir, future)
	if err == nil || !strings.Contains(err.Error(), "newer Studiora") {
		t.Errorf("save accepted future payload: %v", err)
	}
	if after, err := os.ReadFile(layout.Design()); err != nil || !bytes.Equal(after, before) {
		t.Errorf("primary design changed: %v", err)
	}
	if kept, err := e.studio.Versions(ctx, dir); err != nil || len(kept) != 0 {
		t.Errorf("future payload was saved into history: %+v, %v", kept, err)
	}
}
