package studio

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"sync"
	"testing"

	"studiora/internal/domain/project"
)

func TestParallelUploadsKeepEachWritersBytes(t *testing.T) {
	const writers = 6
	for round := range 50 {
		e := newEnv()
		dir := e.create(t, project.KindSite, "simple")
		assets := (project.Layout{Root: dir}).Assets()
		data := [writers][]byte{}
		result := [writers]Asset{}
		errs := [writers]error{}
		start := make(chan struct{})
		var wg sync.WaitGroup
		for i := range writers {
			data[i] = append(pngBytes(t), byte(i))
			wg.Go(func() { <-start; result[i], errs[i] = e.studio.AddAsset(ctx, dir, "photo.png", data[i]) })
		}
		close(start)
		wg.Wait()
		seen := map[string]bool{}
		for i, a := range result {
			if errs[i] != nil {
				t.Fatalf("round %d writer %d: %v", round, i, errs[i])
			}
			if seen[a.Name] {
				t.Fatalf("round %d: two writers reported %q", round, a.Name)
			}
			seen[a.Name] = true
			got, err := os.ReadFile(filepath.Join(assets, a.Name))
			if err != nil || !bytes.Equal(got, data[i]) {
				t.Fatalf("round %d writer %d lost its bytes (%q): %v", round, i, a.Name, err)
			}
		}
	}
}

func TestMediaMutationsLeaveForeignEntriesAlone(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	assets := (project.Layout{Root: dir}).Assets()
	folder := filepath.Join(assets, "empty")
	foreign := filepath.Join(assets, "notes.txt")
	if err := os.Mkdir(folder, 0755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(foreign, []byte("keep"), 0644); err != nil {
		t.Fatal(err)
	}
	link := filepath.Join(assets, "my-link")
	if err := os.Symlink(foreign, link); err != nil {
		t.Logf("link check not supported by this host: %v", err)
		link = ""
	}
	a, err := e.studio.AddAsset(ctx, dir, "upload.png", pngBytes(t))
	if err != nil {
		t.Fatal(err)
	}
	if err := e.studio.RemoveAsset(ctx, dir, a.Name); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(assets, a.Name)); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("requested asset still exists: %v", err)
	}
	if info, err := os.Stat(folder); err != nil || !info.IsDir() {
		t.Fatalf("empty directory was removed: %v", err)
	}
	if b, err := os.ReadFile(foreign); err != nil || string(b) != "keep" {
		t.Fatalf("unrelated file changed: %v", err)
	}
	if link != "" {
		if to, err := os.Readlink(link); err != nil || to != foreign {
			t.Fatalf("unrelated link changed: %v", err)
		}
	}
}
