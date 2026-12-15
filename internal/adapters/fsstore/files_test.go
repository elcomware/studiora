package fsstore

import (
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"
)

func TestSingleFileWriteNeverClobbersAndRemoveIsNotRecursive(t *testing.T) {
	root := t.TempDir()
	s := &Store{}
	path := "items/entry.json"
	if err := s.WriteFile(ctx, root, path, []byte("original")); err != nil {
		t.Fatal(err)
	}
	if err := s.WriteFile(ctx, root, path, []byte("replacement")); !errors.Is(err, fs.ErrExist) {
		t.Fatalf("second write = %v", err)
	}
	if b, err := os.ReadFile(filepath.Join(root, "items", "entry.json")); err != nil || string(b) != "original" {
		t.Fatalf("original = %q, %v", b, err)
	}
	if err := s.RemoveFile(ctx, root, "items"); err == nil {
		t.Fatal("list directory accepted for single-file removal")
	}
	if err := s.RemoveFile(ctx, root, path); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(root, "items", "entry.json")); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("requested file exists: %v", err)
	}
	if info, err := os.Stat(filepath.Join(root, "items")); err != nil || !info.IsDir() {
		t.Fatalf("parent folder was not retained: %v", err)
	}
}

func TestSingleFileOperationsLeaveLinkedEntriesAlone(t *testing.T) {
	root, out := t.TempDir(), t.TempDir()
	outFile := filepath.Join(out, "note")
	if err := os.WriteFile(outFile, []byte("keep"), 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(outFile, filepath.Join(root, "linked")); err != nil {
		t.Skipf("symlink unavailable: %v", err)
	}
	if err := os.Symlink(out, filepath.Join(root, "folder")); err != nil {
		t.Skipf("directory symlink unavailable: %v", err)
	}
	s := &Store{}
	if err := s.RemoveFile(ctx, root, "linked"); err == nil {
		t.Fatal("link removed")
	}
	if err := s.WriteFile(ctx, root, "folder/note", []byte("wrong")); err == nil {
		t.Fatal("linked folder accepted")
	}
	if b, err := os.ReadFile(outFile); err != nil || string(b) != "keep" {
		t.Fatalf("unrelated file = %q, %v", b, err)
	}
	if _, err := os.Readlink(filepath.Join(root, "linked")); err != nil {
		t.Fatal(err)
	}
}
