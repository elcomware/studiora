package studio

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

type writerFixtureStore map[string]map[string]design.WriterCheckpoint

func (f writerFixtureStore) Put(key, session string, r design.WriterCheckpoint) error {
	if f[key] == nil {
		f[key] = map[string]design.WriterCheckpoint{}
	}
	if f[key][session].Generation >= r.Generation {
		return ErrWriterSession
	}
	f[key][session] = r
	return nil
}
func (f writerFixtureStore) Read(key, session string) (design.WriterCheckpoint, error) {
	r, ok := f[key][session]
	if !ok {
		return r, fs.ErrNotExist
	}
	return r, nil
}
func (f writerFixtureStore) List(key string) ([]design.WriterCopy, error) {
	out := []design.WriterCopy{}
	for s, r := range f[key] {
		out = append(out, design.WriterCopy{Session: s, Generation: r.Generation})
	}
	return out, nil
}
func (f writerFixtureStore) Clear(key, session string, expected uint64) error {
	r, err := f.Read(key, session)
	if err != nil {
		return err
	}
	if r.Generation != expected {
		return ErrWriterSession
	}
	delete(f[key], session)
	return nil
}

func seedWriter(t *testing.T) (*WriterCheckpoints, string, string, string) {
	t.Helper()
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	d.Pages[0].Nodes = append([]design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Original text"}}}, d.Pages[0].Nodes...)
	if _, err = e.studio.SaveDesign(ctx, dir, d); err != nil {
		t.Fatal(err)
	}
	return &WriterCheckpoints{Studio: e.studio, Storage: writerFixtureStore{}}, dir, w.Manifest.ID, "page:" + d.Pages[0].ID + "/0"
}
func startCheckpoint(t *testing.T, w *WriterCheckpoints, id, path string) string {
	t.Helper()
	dir, _ := w.Studio.Dir(id)
	d, err := w.Studio.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		t.Fatal(err)
	}
	session, err := w.Begin(ctx, id, path, d.Revision, d.Pages[0].Nodes[0])
	if err != nil || session == "" {
		t.Fatalf("begin: %q %v", session, err)
	}
	if err = w.Capture(session, 1, "Private words", "<strong>Private</strong> words"); err != nil {
		t.Fatal(err)
	}
	return session
}
func TestWriterCheckpointServiceReviewsWithoutWritingAndClearsOnlyAfterSave(t *testing.T) {
	w, dir, id, path := seedWriter(t)
	session := startCheckpoint(t, w, id, path)
	primary := filepath.Join(dir, project.DesignFile)
	before, err := os.ReadFile(primary)
	if err != nil {
		t.Fatal(err)
	}
	other := newEnv()
	if _, err = other.studio.Load(ctx, dir); err != nil {
		t.Fatal(err)
	}
	reopened := &WriterCheckpoints{Studio: other.studio, Storage: w.Storage}
	list, err := reopened.List(ctx, id)
	if err != nil || len(list) != 1 || list[0].Session != session {
		t.Fatalf("discovery after reopening: %+v %v", list, err)
	}
	if err = reopened.FinishApplied(ctx, id, session, 1); !errors.Is(err, ErrWriterNotApplied) {
		t.Fatalf("cleared before disk ack: %v", err)
	}
	review, err := reopened.Review(ctx, id, session, 1)
	if err != nil || review.Design == nil || review.Design.Pages[0].Nodes[0].Prop("rich") != "<strong>Private</strong> words" {
		t.Fatalf("preview: %+v %v", review, err)
	}
	if raw, err := os.ReadFile(primary); err != nil || string(raw) != string(before) {
		t.Fatal("recovery review wrote primary")
	}
	if _, err = other.studio.SaveDesign(ctx, dir, *review.Design); err != nil {
		t.Fatal(err)
	}
	if err = reopened.FinishApplied(ctx, id, session, 1); err != nil {
		t.Fatalf("after confirmed save: %v", err)
	}
	if list, err = reopened.List(ctx, id); err != nil || len(list) != 0 {
		t.Fatalf("applied checkpoint not removed: %+v %v", list, err)
	}
}
func TestWriterCheckpointServiceIsolatesCopiedProjectAndRejectsLateInput(t *testing.T) {
	w, dir, id, path := seedWriter(t)
	session := startCheckpoint(t, w, id, path)
	if err := w.Capture(session, 2, "Updated words", ""); err != nil {
		t.Fatal(err)
	}
	copyDir := filepath.Join(t.TempDir(), "copied")
	if err := os.CopyFS(copyDir, os.DirFS(dir)); err != nil {
		t.Fatal(err)
	}
	copied := newEnv()
	if _, err := copied.studio.Load(ctx, copyDir); err != nil {
		t.Fatal(err)
	}
	isolated := &WriterCheckpoints{Studio: copied.studio, Storage: w.Storage}
	if found, err := isolated.List(ctx, id); err != nil || len(found) != 0 {
		t.Fatalf("copy reused private journal: %+v %v", found, err)
	}
	if _, err := isolated.Review(ctx, id, session, 2); err == nil {
		t.Fatal("copy could read original journal")
	}
	if err := w.Discard(ctx, id, session, 1); err == nil {
		t.Fatal("stale generation was allowed to discard newer words")
	}
	if err := w.Discard(ctx, id, session, 2); err != nil {
		t.Fatal(err)
	}
	if err := w.Capture(session, 3, "late input", ""); !errors.Is(err, ErrWriterSession) {
		t.Fatalf("discarded session accepted late input: %v", err)
	}
}
func TestWriterCheckpointServiceRefusesUnknownWorkspaceAndKeepsStaleTextCopyOnly(t *testing.T) {
	w, dir, id, path := seedWriter(t)
	if _, err := w.Begin(ctx, "not-open", path, 0, design.Node{}); err == nil {
		t.Fatal("unopened workspace accepted")
	}
	session := startCheckpoint(t, w, id, path)
	active, err := w.Studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	active.Design.Pages[0].Nodes[0].Props["text"] = "Another editor"
	if _, err = w.Studio.SaveDesign(ctx, dir, *active.Design); err != nil {
		t.Fatal(err)
	}
	review, err := w.Review(ctx, id, session, 1)
	if err != nil || review.Design != nil || review.Plain != "Private words" {
		t.Fatalf("stale target was not copy-only: %+v %v", review, err)
	}
	if err = w.FinishApplied(ctx, id, session, 1); !errors.Is(err, ErrWriterNotApplied) {
		t.Fatalf("foreign save cleared checkpoint: %v", err)
	}
}

func TestWriterCheckpointServiceDoesNotAnchorToUnsavedOrStaleWriter(t *testing.T) {
	w, dir, id, path := seedWriter(t)
	d, err := w.Studio.Designs.LoadDesign(ctx, project.Layout{Root: dir})
	if err != nil {
		t.Fatal(err)
	}
	original := d.Pages[0].Nodes[0]
	if _, err := w.Begin(ctx, id, path, d.Revision+1, original); !errors.Is(err, ErrWriterSession) {
		t.Fatalf("opened on unsaved revision: %v", err)
	}
	original.Props = map[string]string{"text": "Different unsaved paragraph"}
	if _, err := w.Begin(ctx, id, path, d.Revision, original); !errors.Is(err, ErrWriterSession) {
		t.Fatalf("opened on a different node: %v", err)
	}
}

func TestWriterCheckpointListHidesCopyAlreadySavedThroughAnotherRecoveryFlow(t *testing.T) {
	w, dir, id, path := seedWriter(t)
	session := startCheckpoint(t, w, id, path)
	review, err := w.Review(ctx, id, session, 1)
	if err != nil || review.Design == nil {
		t.Fatalf("review: %v", err)
	}
	if _, err = w.Studio.SaveDesign(ctx, dir, *review.Design); err != nil {
		t.Fatal(err)
	}
	list, err := w.List(ctx, id)
	if err != nil || len(list) != 0 {
		t.Fatalf("already-saved duplicate was offered again: %+v %v", list, err)
	}
	// Listing was read-only. Only explicit cleanup removes the exact copy.
	if err = w.FinishApplied(ctx, id, session, 1); err != nil {
		t.Fatalf("list removed the record instead of hiding it: %v", err)
	}
}

func TestWriterCheckpointServiceRoundTripsExactColourPrivately(t *testing.T) {
	w, dir, id, path := seedWriter(t)
	session := startCheckpoint(t, w, id, path)
	sink, ok := any(w).(interface {
		CaptureColours(string, uint64, string, string, []design.Color) error
	})
	if !ok {
		t.Fatal("exact colour has no checkpoint transport")
	}
	ink := design.Color{Slug: "custom-285179", Name: "#285179", Value: "#285179"}
	if err := sink.CaptureColours(session, 2, "Private words", `<span data-color="custom-285179">Private</span> words`, []design.Color{ink}); err != nil {
		t.Fatal(err)
	}
	other := newEnv()
	if _, err := other.studio.Load(ctx, dir); err != nil {
		t.Fatal(err)
	}
	reopened := &WriterCheckpoints{Studio: other.studio, Storage: w.Storage}
	if err := reopened.FinishApplied(ctx, id, session, 2); !errors.Is(err, ErrWriterNotApplied) {
		t.Fatalf("cleared before disk ack: %v", err)
	}
	review, err := reopened.Review(ctx, id, session, 2)
	if err != nil || review.Design == nil {
		t.Fatalf("review after reopening: %+v %v", review, err)
	}
	if got, ok := review.Design.Tokens.Color(ink.Slug); !ok || got != ink {
		t.Fatalf("review lost the exact colour: %+v", got)
	}
	if _, err := other.studio.SaveDesign(ctx, dir, *review.Design); err != nil {
		t.Fatal(err)
	}
	if err := reopened.FinishApplied(ctx, id, session, 2); err != nil {
		t.Fatal(err)
	}
}
