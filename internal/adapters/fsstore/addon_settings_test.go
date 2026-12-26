package fsstore

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/project"
)

func TestAddOnSettingsStayInTheProject(t *testing.T) {
	ctx, s, l := context.Background(), &Store{}, project.Layout{Root: t.TempDir()}
	if got, err := s.AddOnSettings(ctx, l); err != nil || len(got) != 0 {
		t.Fatalf("%v, %v", got, err)
	}
	if err := s.SaveAddOnSettings(ctx, l, "notes", []byte(`{"a":1}`)); err != nil {
		t.Fatal(err)
	}
	if err := s.SaveAddOnSettings(ctx, l, "notes", []byte(`{"a":2}`)); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(l.AddOns(), "README.txt"), []byte("mine"), 0o600); err != nil {
		t.Fatal(err)
	}
	got, err := s.AddOnSettings(ctx, l)
	if err != nil || len(got) != 1 || !strings.Contains(string(got["notes"]), `"a": 2`) {
		t.Fatalf("%s, %v", got, err)
	}
	for _, bad := range []struct{ id, data string }{{"../notes", "{}"}, {"", "{}"}, {"a/b", "{}"}, {"notes", "[1]"}, {"notes", "null"}, {"notes", "{"},
		{"notes", `{"a":"` + strings.Repeat("x", maxAddOnSettings) + `"}`}} {
		if err := s.SaveAddOnSettings(ctx, l, bad.id, []byte(bad.data)); err == nil {
			t.Errorf("accepted %q for %q", bad.data[:min(9, len(bad.data))], bad.id)
		}
	}
	for range 2 {
		if err := s.SaveAddOnSettings(ctx, l, "notes", nil); err != nil {
			t.Fatal(err)
		}
	}
	if got, err := s.AddOnSettings(ctx, l); err != nil || len(got) != 0 {
		t.Errorf("%v, %v", got, err)
	}
	// Broken settings must not turn into an export without the add-on.
	if err := os.WriteFile(filepath.Join(l.AddOns(), "notes.json"), []byte("{"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.AddOnSettings(ctx, l); err == nil {
		t.Error("a broken file was passed over")
	}
}
