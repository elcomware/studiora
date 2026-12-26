package studio

import (
	"bytes"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"studiora/internal/domain/project"
)

func TestLiveBuildReadsOnlyNewAndChangedMedia(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	asset := pngBytes(t)
	if _, err := e.studio.AddAsset(ctx, dir, "photo.png", asset); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	spy := &countedCanvasStore{ProjectStore: e.studio.Store}
	e.studio.Store = spy
	layout := project.Layout{Root: dir}
	source := filepath.Join(layout.Assets(), "photo.png")
	output := filepath.Join(layout.Build("wordpress"), w.Manifest.Slug, "assets", "photo.png")
	build := func() {
		t.Helper()
		if _, err := e.studio.build(ctx, w.Manifest, dir, false, nil); err != nil {
			t.Fatal(err)
		}
	}
	build()
	got, err := os.ReadFile(output)
	if err != nil || !bytes.Equal(got, asset) {
		t.Fatalf("first live build did not publish the asset: %v", err)
	}
	before, err := os.Stat(output)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	d.Pages[0].Title = "A text-only edit"
	if _, err := e.studio.SaveDesign(ctx, dir, d); err != nil {
		t.Fatal(err)
	}
	build()
	after, err := os.Stat(output)
	if err != nil || !os.SameFile(before, after) {
		t.Fatalf("text-only build replaced unchanged live media: %v", err)
	}
	if spy.reads != 0 || spy.opens != 1 {
		t.Fatalf("initial live build and text-only rebuild: read %d trees and opened %d media; want 0 trees and one asset open",
			spy.reads, spy.opens)
	}
	changed := append(append([]byte(nil), asset...), 42)
	if err := os.WriteFile(source, changed, 0o600); err != nil {
		t.Fatal(err)
	}
	build()
	got, err = os.ReadFile(output)
	if err != nil || !bytes.Equal(got, changed) || spy.reads != 0 || spy.opens != 2 {
		t.Fatalf("changed live asset was not copied exactly once: %v (trees %d; opens %d)", err, spy.reads, spy.opens)
	}
	changedOutput, err := os.Stat(output)
	if err != nil {
		t.Fatal(err)
	}
	stamp := time.Now().Add(-2 * time.Hour)
	if err := os.Chtimes(source, stamp, stamp); err != nil {
		t.Fatal(err)
	}
	build()
	touchedOutput, err := os.Stat(output)
	if err != nil || !os.SameFile(changedOutput, touchedOutput) || spy.opens != 3 || spy.reads != 0 {
		t.Fatalf("same bytes with a changed timestamp should be rechecked but not republished: %v (trees %d; opens %d)",
			err, spy.reads, spy.opens)
	}
	if err := os.Remove(source); err != nil {
		t.Fatal(err)
	}
	build()
	if _, err := os.Stat(output); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("the removed asset was left in the managed live output: %v", err)
	}
}
