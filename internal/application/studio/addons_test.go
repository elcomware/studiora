package studio

import (
	"context"
	"os"
	"path/filepath"
	"slices"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

type fakeAddOns struct {
	own    int
	live   []bool
	issues []design.Issue
}

func (f *fakeAddOns) Bundles(_ context.Context, target string, src ports.Source, own []export.Bundle) ([]export.Bundle, []design.Issue) {
	f.own, f.live = len(own), append(f.live, src.Live)
	if f.issues != nil {
		return nil, f.issues
	}
	return []export.Bundle{{Kind: export.KindPlugin, Root: "site-notes", Name: "site-notes", Version: "1.0.0", Activate: "site-notes/site-notes.php",
		Files: map[string][]byte{"site-notes/site-notes.php": []byte("<?php // " + target + " " + src.Slug)}}}, nil
}

func TestAddOnsExtendAnExportAndNeverStopIt(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	plain, err := e.studio.ExportAs(ctx, dir, "wordpress")
	if err != nil {
		t.Fatal(err)
	}

	add := &fakeAddOns{}
	e.studio.AddOns = add
	more, err := e.studio.ExportAs(ctx, dir, "wordpress")
	if err != nil {
		t.Fatal(err)
	}
	if add.own != len(plain.Artifacts) || len(more.Artifacts) != len(plain.Artifacts)+1 {
		t.Fatalf("%d and %d artifacts, the add-on saw %d", len(plain.Artifacts), len(more.Artifacts), add.own)
	}
	for i, a := range plain.Artifacts {
		if more.Artifacts[i] != a {
			t.Errorf("the add-on changed artifact %d: %+v, was %+v", i, more.Artifacts[i], a)
		}
	}
	last := more.Artifacts[len(more.Artifacts)-1]
	if last.Kind != export.KindPlugin || !filepath.IsAbs(last.Path) || !matches(t, "*-wordpress-site-notes-1.0.0.zip", filepath.Base(last.Path)) {
		t.Errorf("unexpected %+v", last)
	}

	add.issues = []design.Issue{{Path: "add-on/site-notes", Message: "left out"}}
	failed, err := e.studio.ExportAs(ctx, dir, "wordpress")
	if err != nil || len(failed.Artifacts) != len(plain.Artifacts) || len(failed.Issues) != len(plain.Issues)+1 {
		t.Errorf("a failing add-on changed the export: %d artifacts, %v, %v", len(failed.Artifacts), failed.Issues, err)
	}
}

func TestLivePreviewRunsThePluginsOfAddOns(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	add := &fakeAddOns{}
	e.studio.AddOns = add
	if _, err := e.studio.StartLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
	spec := e.rt.started[0]
	if len(spec.Plugins) != 1 || spec.Plugins[0] != (ports.LivePlugin{Root: "site-notes", Activate: "site-notes/site-notes.php"}) {
		t.Fatalf("%+v", spec.Plugins)
	}
	file := filepath.Join(spec.BuildDir, "site-notes", "site-notes.php")
	if _, err := os.Stat(file); err != nil {
		t.Fatal(err)
	}
	// Its folder is in use by the site, so a failure later leaves it there.
	add.issues = []design.Issue{{Message: "left out"}}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
			t.Fatal(err)
		}
		waitRefresh(t, e.studio, dir)
		if w, err = e.studio.Load(ctx, dir); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := os.Stat(file); err != nil || len(add.live) != 3 || slices.Contains(add.live, false) {
		t.Fatalf("%v, asked %v", err, add.live)
	}
}

func matches(t *testing.T, pattern, name string) bool {
	t.Helper()
	ok, err := filepath.Match(pattern, name)
	if err != nil {
		t.Fatal(err)
	}
	return ok
}
