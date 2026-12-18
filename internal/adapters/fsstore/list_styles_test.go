package fsstore

import (
	"bytes"
	"encoding/json"
	"os"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestStoreKeepsListStyleCatalogAndProtectsOlderUndo(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	base, err := s.SaveDesign(ctx, l, design.Document{})
	if err != nil {
		t.Fatal(err)
	}
	draft := base
	if err := json.Unmarshal([]byte(`{"listStyles":[{"id":"notice","name":"Private Notice","levels":[{"numbers":{"numberStyle":"lower-roman"}}]}]}`), &draft); err != nil {
		t.Fatal(err)
	}
	saved, err := s.SaveDesign(ctx, l, draft)
	if err != nil || saved.Schema != 14 {
		t.Fatalf("catalog not protected: %d %v", saved.Schema, err)
	}
	reopened, err := s.LoadDesign(ctx, l)
	if err != nil || reopened.Schema != 14 || reopened.Revision != saved.Revision {
		t.Fatalf("reopen mismatch: %d %v", reopened.Schema, err)
	}
	raw, err := os.ReadFile(l.Design())
	if err != nil || !bytes.Contains(raw, []byte("Private Notice")) {
		t.Fatalf("catalog missing on disk: %v", err)
	}
	base.Revision = saved.Revision
	undone, err := s.SaveDesign(ctx, l, base)
	if err != nil || undone.Schema != 14 {
		t.Fatalf("undo erased fallback guard: %d %v", undone.Schema, err)
	}
	redo := reopened
	redo.Revision = undone.Revision
	redone, err := s.SaveDesign(ctx, l, redo)
	if err != nil || redone.Schema != 14 || redone.Revision != undone.Revision+1 {
		t.Fatalf("cannot restore style in new revision: %d %v", redone.Revision, err)
	}
}
