package fsstore

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"studiora/internal/adapters/archive"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"testing"
	"time"
)

func downloadFixture(t *testing.T) (project.Layout, *Store, string) {
	t.Helper()
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	dir := filepath.Join(l.Root, "design", "downloads")
	for _, p := range []string{dir, l.Assets(), filepath.Join(dir, "nested")} {
		if err := os.MkdirAll(p, 0700); err != nil {
			t.Fatal(err)
		}
	}
	for p, v := range map[string]string{filepath.Join(dir, "map.png"): "download", filepath.Join(dir, "bad.pdf"): "invalid", filepath.Join(dir, "nested", "not-selected.png"): "not a catalog entry", filepath.Join(l.Assets(), "map.png"): "legacy image"} {
		if err := os.WriteFile(p, []byte(v), 0600); err != nil {
			t.Fatal(err)
		}
	}
	return l, s, filepath.Join(dir, "map.png")
}

func TestDownloadInventoryAndLegacyAssetsRemainSeparate(t *testing.T) {
	l, s, file := downloadFixture(t)
	if err := os.Symlink(file, filepath.Join(filepath.Dir(file), "alias.png")); err != nil {
		t.Skipf("symlinks unavailable: %v", err)
	}
	d, err := s.ListDownloadMedia(t.Context(), l)
	if err != nil || len(d) != 1 || d["map.png"].Size != 8 || d["map.png"].Modified.IsZero() {
		t.Fatalf("download inventory=%+v err=%v", d, err)
	}
	a, err := s.ListMedia(t.Context(), l)
	if err != nil || len(a) != 1 || a["map.png"].Size != 12 {
		t.Fatalf("ordinary assets=%+v err=%v", a, err)
	}
	for _, name := range []string{"bad.pdf", "alias.png", "nested/not-selected.png", "../assets/map.png", "missing.png"} {
		if f, err := s.OpenDownloadMedia(t.Context(), l, name, d["map.png"]); !errors.Is(err, fs.ErrNotExist) {
			if f != nil {
				f.Close()
			}
			t.Errorf("%s must not open: %v", name, err)
		}
	}
	f, err := s.OpenDownloadMedia(t.Context(), l, "map.png", d["map.png"])
	if err != nil {
		t.Fatal(err)
	}
	b, err := io.ReadAll(f)
	if err != nil || string(b) != "download" {
		t.Fatalf("%s: %v", b, err)
	}
	if err := f.Close(); err != nil {
		t.Fatal(err)
	}
}

func TestDownloadSnapshotRejectsSameSizeFileChangesBeforeAndDuringOpen(t *testing.T) {
	l, s, file := downloadFixture(t)
	list, err := s.ListDownloadMedia(t.Context(), l)
	if err != nil {
		t.Fatal(err)
	}
	stamp := list["map.png"].Modified.Add(time.Hour)
	if err := os.Chtimes(file, stamp, stamp); err != nil {
		t.Fatal(err)
	}
	if f, err := s.OpenDownloadMedia(t.Context(), l, "map.png", list["map.png"]); err == nil {
		f.Close()
		t.Fatal("snapshot silently used an outdated date")
	}
	list, err = s.ListDownloadMedia(t.Context(), l)
	if err != nil {
		t.Fatal(err)
	}
	f, err := s.OpenDownloadMedia(t.Context(), l, "map.png", list["map.png"])
	if err != nil {
		t.Fatal(err)
	}
	if _, err := io.ReadAll(f); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte("replaced"), 0600); err != nil {
		t.Fatal(err)
	}
	now := stamp.Add(time.Hour)
	if err := os.Chtimes(file, now, now); err != nil {
		t.Fatal(err)
	}
	if err := f.Close(); err == nil {
		t.Fatal("stream completion silently accepted changed metadata")
	}
}

func TestDownloadInventoryDoesNotCreateOrFollowStorageRoot(t *testing.T) {
	l := project.Layout{Root: t.TempDir()}
	s := &Store{}
	list, err := s.ListDownloadMedia(t.Context(), l)
	if err != nil || len(list) != 0 {
		t.Fatalf("missing inventory %+v: %v", list, err)
	}
	if _, err := os.Stat(filepath.Join(l.Root, "design")); !errors.Is(err, fs.ErrNotExist) {
		t.Fatalf("lookup wrote to legacy project: %v", err)
	}
	external := t.TempDir()
	if err := os.WriteFile(filepath.Join(external, "private.png"), []byte("private"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(l.Root, "design"), 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(external, filepath.Join(l.Root, "design", "downloads")); err != nil {
		t.Skipf("symlinks unavailable: %v", err)
	}
	list, err = s.ListDownloadMedia(t.Context(), l)
	if err != nil || len(list) != 0 {
		t.Fatalf("linked private inventory %+v: %v", list, err)
	}
}

func TestSelectedDownloadUsesStreamingArchiveWithoutPublishingOtherFiles(t *testing.T) {
	l, s, file := downloadFixture(t)
	unselected := filepath.Join(filepath.Dir(file), "internal.jpg")
	if err := os.WriteFile(unselected, []byte("internal"), 0600); err != nil {
		t.Fatal(err)
	}
	media, err := s.ListDownloadMedia(t.Context(), l)
	if err != nil || len(media) != 2 {
		t.Fatalf("expected stored selected and unselected metadata: %+v %v", media, err)
	}
	m := media["map.png"]
	b := export.Bundle{Kind: export.KindSite, Root: "site", Files: map[string][]byte{"site/index.html": []byte("page")},
		Media: map[string]export.MediaRef{"site/downloads/map.png": {Name: "map.png", Size: m.Size, Modified: m.Modified}},
		OpenMedia: func(ctx context.Context, name string) (io.ReadCloser, error) {
			if name != "map.png" {
				return nil, fs.ErrNotExist
			}
			return s.OpenDownloadMedia(ctx, l, name, m)
		},
	}
	p := filepath.Join(t.TempDir(), "site.zip")
	if _, err := (archive.Zip{}).Zip(t.Context(), b, p); err != nil {
		t.Fatal(err)
	}
	z, err := zip.OpenReader(p)
	if err != nil {
		t.Fatal(err)
	}
	if len(z.File) != 2 || z.File[0].Name != "site/downloads/map.png" || z.File[1].Name != "site/index.html" {
		t.Fatalf("unexpected publication: %v", b.Paths())
	}
	z.Close()
	before, err := os.ReadFile(p)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(file, []byte("replaced"), 0600); err != nil {
		t.Fatal(err)
	}
	stamp := m.Modified.Add(time.Hour)
	if err := os.Chtimes(file, stamp, stamp); err != nil {
		t.Fatal(err)
	}
	if _, err := (archive.Zip{}).Zip(t.Context(), b, p); !errors.Is(err, errDownloadChanged) {
		t.Fatalf("stale source error=%v", err)
	}
	after, err := os.ReadFile(p)
	if err != nil || !bytes.Equal(before, after) {
		t.Fatalf("previous artifact changed: %v", err)
	}
}
