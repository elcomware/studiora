package fsstore

import (
	"os"
	"path/filepath"
	"testing"
)

func TestWriteTreeRefusesUnmanagedFolderWithoutChangingFiles(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "assets")
	if err := os.Mkdir(dir, 0755); err != nil {
		t.Fatal(err)
	}
	note := filepath.Join(dir, "notes.txt")
	if err := os.WriteFile(note, []byte("mine"), 0644); err != nil {
		t.Fatal(err)
	}
	s := &Store{}
	if err := s.WriteTree(ctx, dir, map[string][]byte{}); err == nil {
		t.Error("unmanaged tree replacement accepted")
	}
	if got, err := os.ReadFile(note); err != nil || string(got) != "mine" {
		t.Fatalf("unowned file was modified: %v", err)
	}
}
