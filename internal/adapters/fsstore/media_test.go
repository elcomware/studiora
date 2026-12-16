package fsstore

import (
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/domain/project"
)

func TestMediaInventoryAndOpenOnlyRegularProjectFiles(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	if err := os.MkdirAll(filepath.Join(l.Assets(), "nested"), 0o755); err != nil {
		t.Fatal(err)
	}
	f := filepath.Join(l.Assets(), "nested", "photo.jpg")
	if err := os.WriteFile(f, []byte("fixture"), 0o600); err != nil {
		t.Fatal(err)
	}
	check := func() {
		t.Helper()
		files, err := s.ListMedia(ctx, l)
		if err != nil || len(files) != 1 || files["nested/photo.jpg"].Size != 7 {
			t.Fatalf("inventory = %+v, %v", files, err)
		}
		open, err := s.OpenMedia(ctx, l, "nested/photo.jpg")
		if err != nil {
			t.Fatal(err)
		}
		defer open.Close()
		data, err := io.ReadAll(open)
		if err != nil || string(data) != "fixture" {
			t.Fatalf("nested file = %q, %v", data, err)
		}
	}
	check()
	for _, link := range []struct{ dest, name string }{
		{f, "linked.jpg"},
		{filepath.Dir(f), "linked-directory"},
	} {
		if err := os.Symlink(link.dest, filepath.Join(l.Assets(), link.name)); err != nil {
			t.Skipf("symlinks not supported: %v", err)
		}
	}
	check()
	for _, name := range []string{"linked.jpg", "linked-directory/photo.jpg", "nested", "missing.jpg"} {
		if f, err := s.OpenMedia(ctx, l, name); !errors.Is(err, fs.ErrNotExist) {
			if f != nil {
				_ = f.Close()
			}
			t.Errorf("%s opened or returned an unexpected error: %v", name, err)
		}
	}
}
