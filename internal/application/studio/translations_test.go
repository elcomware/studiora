package studio

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestOnePageInTwoLanguagesReachesCanvasAndExports(t *testing.T) {
	e := newEnv()
	e.studio.Targets = registry.New().Add(html.Target{}, nil).Add(wordpress.Target{}, e.rt).Add(drupal.Target{}, nil)
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	d.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français", OnPage: true}}}
	home := &d.Pages[0]
	home.Translations = design.Translations{"fr": {Words: map[string]string{"title": "Accueil"}}}
	home.Nodes = append(home.Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Fresh bread"},
		Translations: design.Translations{"fr": {Words: map[string]string{"text": "Du pain frais"}, From: map[string]string{"text": "Fresh bread"}}}},
		design.Node{Type: design.NodeImage})
	last := len(home.Nodes) - 1
	marker := `data-studiora="page:home/` + string(rune('0'+last-1)) + `"`
	if _, err := e.studio.SaveDesign(ctx, dir, d); err != nil {
		t.Fatal(err)
	}

	english, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, "home", "", "")
	if err != nil {
		t.Fatal(err)
	}
	french, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, d, "home", "", "fr")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(english.Body, "Fresh bread") || strings.Contains(english.Body, "Du pain frais") {
		t.Error("the original canvas does not hold the original words")
	}
	if !strings.Contains(french.Body, "Du pain frais") || strings.Contains(french.Body, "Fresh bread") || french.Language != "fr" {
		t.Errorf("the French canvas does not hold the French words (language %q)", french.Language)
	}
	if !strings.Contains(french.Body, marker) || strings.Contains(french.Body, "page:home-fr") {
		t.Errorf("the French canvas does not name the author's own elements: %s", french.Body)
	}

	for _, target := range []string{html.ID, wordpress.ID, drupal.ID} {
		issues, err := e.studio.Compatibility(ctx, dir, target)
		if err != nil {
			t.Fatal(err)
		}
		unfinished := 0
		for _, issue := range issues {
			if strings.Contains(issue.Path, "home-fr") {
				t.Errorf("%s names a page the author does not have: %s", target, issue.Path)
			}
			if issue.Code == "missing-picture" {
				unfinished++
			}
		}
		if unfinished != 1 {
			t.Errorf("%s reports one unfinished picture %d times", target, unfinished)
		}
		if !slices.ContainsFunc(issues, func(i design.Issue) bool { return strings.Contains(i.Message, "Français") }) {
			t.Errorf("%s does not say what is untranslated: %+v", target, issues)
		}
	}

	w, err = e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d = *w.Design
	d.Pages[0].Nodes = d.Pages[0].Nodes[:last]
	if _, err := e.studio.SaveDesign(ctx, dir, d); err != nil {
		t.Fatal(err)
	}
	read := func(target string, holds func(string) bool) string {
		out, err := e.studio.ExportTo(ctx, dir, target, ExportOptions{Folder: true, Dest: t.TempDir()})
		if err != nil {
			t.Fatal(err)
		}
		all := ""
		if err := filepath.WalkDir(out.Folder, func(path string, entry os.DirEntry, err error) error {
			if err == nil && !entry.IsDir() && holds(filepath.ToSlash(path)) {
				raw, _ := os.ReadFile(path)
				all += string(raw)
			}
			return err
		}); err != nil {
			t.Fatal(err)
		}
		return all
	}
	page := read(html.ID, func(path string) bool { return strings.HasSuffix(path, "/fr/index.html") })
	for _, want := range []string{"Du pain frais", `<html lang="fr"`, "Accueil"} {
		if !strings.Contains(page, want) {
			t.Errorf("the exported French page lacks %s", want)
		}
	}
	content := read(wordpress.ID, func(path string) bool { return strings.HasSuffix(path, "content.xml") })
	if !strings.Contains(content, "Du pain frais") || !strings.Contains(content, "Fresh bread") || !strings.Contains(content, "<![CDATA[home-fr]]>") {
		t.Error("the WordPress content does not hold both languages")
	}
	content = read(drupal.ID, func(path string) bool { return strings.HasSuffix(path, "/content/site.json") })
	for _, want := range []string{"Du pain frais", "Fresh bread", `"title": "Accueil"`, `"translationOf": "home"`} {
		if !strings.Contains(content, want) {
			t.Errorf("the Drupal content lacks %s", want)
		}
	}
}
