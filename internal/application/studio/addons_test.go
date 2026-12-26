package studio

import (
	"context"
	"encoding/json"
	"os"
	"path/filepath"
	"slices"
	"strings"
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

	settings map[string]json.RawMessage

	languages bool
	whole     []int // the pages it was asked about, each time
}

func (f *fakeAddOns) Bundles(_ context.Context, target string, src ports.Source, own []export.Bundle) ([]export.Bundle, []design.Issue) {
	f.own, f.live = len(own), append(f.live, src.Live)
	if f.issues != nil {
		return nil, f.issues
	}
	return []export.Bundle{{Kind: export.KindPlugin, Root: "site-notes", Name: "site-notes", Version: "1.0.0", Activate: "site-notes/site-notes.php",
		Files: map[string][]byte{"site-notes/site-notes.php": []byte("<?php // " + target + " " + src.Slug)}}}, nil
}

func (f *fakeAddOns) Files(_ context.Context, _ string, _ ports.Source, own []export.Bundle, settings map[string]json.RawMessage) ([]export.Bundle, []design.Issue) {
	f.settings = settings
	own[0].Files = map[string][]byte{own[0].Root + "/style.css": []byte("changed")}
	own[0].Media = nil
	return own, []design.Issue{{Path: "add-on/notes", Message: "said"}}
}

func (f *fakeAddOns) Languages(_ context.Context, _ string, src ports.Source) ([]export.Bundle, []design.Issue) {
	f.whole = append(f.whole, len(src.Design.Pages))
	if !f.languages {
		return nil, nil
	}
	return []export.Bundle{{Kind: export.KindPlugin, Root: "translator", Name: "translator", Version: "1.0.0", Activate: "translator/translator.php",
		Files: map[string][]byte{"translator/translator.php": []byte("<?php")}}}, nil
}

// With a plugin that shows the languages, pages stay whole. Without one, each
// language becomes a page, as in the free app.
func TestAnAddOnCanKeepThePagesOfALanguageTogether(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	pages := len(w.Design.Pages)
	w.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français", OnPage: true}}}
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	add := &fakeAddOns{}
	e.studio.AddOns = add
	for _, inside := range []bool{false, true} {
		add.languages = inside
		m, _, src, err := e.studio.prepare(ctx, dir, "wordpress")
		if err != nil || m.Name == "" {
			t.Fatal(err)
		}
		want := pages
		if !inside {
			want = 2 * pages
		}
		if len(src.Design.Pages) != want || src.LanguagesInside != inside || len(src.languages) != map[bool]int{true: 1}[inside] {
			t.Errorf("inside %v: %d pages, want %d", inside, len(src.Design.Pages), want)
		}
		if inside && src.Design.HoldsLanguages(true) {
			t.Error("the target still meets the languages")
		}
	}
	if !slices.Equal(add.whole, []int{pages, pages}) {
		t.Errorf("the add-on saw %v pages, want %d", add.whole, pages)
	}
	res, err := e.studio.ExportAs(ctx, dir, "wordpress")
	if err != nil || !slices.ContainsFunc(res.Artifacts, func(a export.Artifact) bool { return matches(t, "*translator*", filepath.Base(a.Path)) }) {
		t.Errorf("the plugin is not in the export: %+v, %v", res.Artifacts, err)
	}
	// The add-on is gone: the author hears it before and at the next export,
	// and not after that one.
	says := func(issues []design.Issue, message string) bool {
		return slices.ContainsFunc(issues, func(i design.Issue) bool { return i.Message == message })
	}
	add.languages = false
	issues, err := e.studio.Compatibility(ctx, dir, "wordpress")
	if err != nil || !says(issues, onePageMessage) {
		t.Errorf("nothing says that pages will split: %+v, %v", issues, err)
	}
	if issues, err = e.studio.Compatibility(ctx, dir, "html"); err != nil || says(issues, onePageMessage) {
		t.Errorf("another target says it too: %v", err)
	}
	if res, err = e.studio.ExportAs(ctx, dir, "wordpress"); err != nil || !says(res.Issues, onePageMessage) {
		t.Errorf("the export does not say it: %v", err)
	}
	if issues, err = e.studio.Compatibility(ctx, dir, "wordpress"); err != nil || says(issues, onePageMessage) {
		t.Errorf("it is still said after an export without the add-on: %v", err)
	}
	if w, _ = e.studio.Load(ctx, dir); len(w.Design.Site.Locales) != 1 {
		t.Error("the export changed the project")
	}
}

func TestSeparatePageVersionsKeepLanguagesApart(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	version := w.Design.Pages[0]
	version.ID, version.Slug, version.Home, version.Language, version.TranslationOf = "accueil", "accueil", false, "fr", version.ID
	w.Design.Pages = append(w.Design.Pages, version)
	w.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français", OnPage: true}}}
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	e.studio.AddOns = &fakeAddOns{languages: true}
	_, _, src, err := e.studio.prepare(ctx, dir, "wordpress")
	if err != nil || src.LanguagesInside || len(src.languages) != 0 || len(src.issues) != 1 || src.issues[0].Message != pageVersionsMessage {
		t.Errorf("languages inside %v, bundles %d, issues %+v, %v", src.LanguagesInside, len(src.languages), src.issues, err)
	}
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

// WordPress switches a plugin on when it starts. A language that comes later
// shows as pages of its own until the next start.
func TestLivePreviewKeepsLanguagesTogetherFromItsStart(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	e.studio.AddOns = &fakeAddOns{languages: true}
	if _, err := e.studio.StartLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	build := e.rt.started[0].BuildDir
	french := func() (plugin, page bool) {
		t.Helper()
		_, err := os.Stat(filepath.Join(build, "translator"))
		raw, readErr := os.ReadFile(filepath.Join(build, w.Manifest.Slug+"-content", "pages.json"))
		if readErr != nil {
			t.Fatal(readErr)
		}
		return err == nil, strings.Contains(string(raw), "home-fr")
	}
	w.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français", OnPage: true, Hidden: true}}}
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	waitRefresh(t, e.studio, dir)
	if plugin, page := french(); plugin || !page {
		t.Fatalf("running: plugin %v, a French page %v", plugin, page)
	}
	if err := e.studio.StopLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.StartLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
	if plugin, page := french(); !plugin || page {
		t.Fatalf("started again: plugin %v, a French page %v", plugin, page)
	}
	if spec := e.rt.started[1]; !slices.Contains(spec.Plugins, ports.LivePlugin{Root: "translator", Activate: "translator/translator.php"}) {
		t.Fatalf("the plugin is not switched on: %+v", spec.Plugins)
	}
}

// What an add-on keeps in a project reaches it at the next export only, and a
// project without any is not asked about.
func TestSettingsLetAnAddOnChangeTheExportedTheme(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindTheme, "simple")
	add := &fakeAddOns{}
	e.studio.AddOns = add
	if _, err := e.studio.ExportAs(ctx, dir, "wordpress"); err != nil || add.settings != nil {
		t.Fatalf("asked without settings: %s, %v", add.settings, err)
	}
	if err := e.studio.SaveAddOnSettings(ctx, dir, "notes", []byte(`{"say":"hello"}`)); err != nil {
		t.Fatal(err)
	}
	if got, err := e.studio.AddOnSettings(ctx, dir, "notes"); err != nil || !strings.Contains(string(got), "hello") {
		t.Errorf("%s, %v", got, err)
	}
	if _, err := e.studio.StartLive(ctx, dir); err != nil || add.settings != nil {
		t.Fatalf("the live preview asked: %v", err)
	}
	res, err := e.studio.ExportAs(ctx, dir, "wordpress")
	if err != nil || len(add.settings) != 1 || !slices.ContainsFunc(res.Issues, func(i design.Issue) bool { return i.Message == "said" }) {
		t.Fatalf("%s, %+v, %v", add.settings, res.Issues, err)
	}
	if theme := res.Artifacts[0]; theme.Kind != export.KindTheme || theme.Bytes > 400 {
		t.Errorf("the change is not in the export: %+v", theme)
	}
	add.settings = nil
	if err := e.studio.SaveAddOnSettings(ctx, dir, "notes", nil); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.ExportAs(ctx, dir, "wordpress"); err != nil || add.settings != nil {
		t.Errorf("asked after the settings were removed: %v", err)
	}
	if err := e.studio.SaveAddOnSettings(ctx, t.TempDir(), "notes", []byte(`{}`)); err == nil {
		t.Error("wrote outside a project")
	}
}
