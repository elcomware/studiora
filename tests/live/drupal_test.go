//go:build live

package live

import (
	"context"
	"io"
	"net/http"
	"net/http/cookiejar"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/archive"
	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/pluginfs"
	"studiora/internal/adapters/recents"
	"studiora/internal/adapters/starters"
	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/adapters/targets/drupal/preview"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/wordpress/playground"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	embedded "studiora/starters"
)

// setupDrupal wires the real services with a real Drupal preview.
// STUDIORA_DRUPAL_PREVIEW_CACHE names a folder that keeps the download.
func setupDrupal(t *testing.T) env {
	t.Helper()
	tmp := t.TempDir()
	cache := os.Getenv("STUDIORA_DRUPAL_PREVIEW_CACHE")
	if cache == "" {
		cache = filepath.Join(tmp, "drupal")
	}
	source, err := preview.Site()
	if err != nil {
		t.Fatal(err)
	}
	site, err := pluginfs.Extract(source, filepath.Join(tmp, "cache"))
	if err != nil {
		t.Fatal(err)
	}
	rt := &playground.Runtime{CacheDir: filepath.Join(tmp, "npm"), Kit: &preview.Kit{CacheDir: cache, SiteDir: site}}
	if err := rt.Check(context.Background()); err != nil {
		t.Skip(err)
	}
	t.Cleanup(func() { rt.StopAll(context.Background()) })
	reg := registry.New().Add(drupal.Target{}, rt)
	store := &fsstore.Store{}
	ps := &projects.Service{Store: store, Recents: &recents.File{Path: filepath.Join(tmp, "r.json")},
		Starters: starters.New(embedded.Designs, embedded.Plugins), Targets: reg, Clock: clock{}, IDs: ids{}}
	ss := &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}}
	return env{ps: ps, ss: ss, tmp: tmp}
}

// visitor is a browser of its own.
func visitor(t *testing.T) func(url string) (int, string) {
	t.Helper()
	jar, err := cookiejar.New(nil)
	if err != nil {
		t.Fatal(err)
	}
	c := &http.Client{Jar: jar, Timeout: 2 * time.Minute}
	return func(url string) (int, string) {
		t.Helper()
		resp, err := c.Get(url)
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		body, err := io.ReadAll(resp.Body)
		if err != nil {
			t.Fatal(err)
		}
		return resp.StatusCode, string(body)
	}
}

// The website runs in a real Drupal: its pages, menus and shared areas show,
// saved changes follow, and the administration opens without a password.
func TestDrupalLivePreview(t *testing.T) {
	ctx := context.Background()
	e := setupDrupal(t)
	sum, err := e.ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Live Drupal", Target: "drupal", StarterID: "simple", ParentDir: e.tmp})
	if err != nil {
		t.Fatal(err)
	}
	fail := func(what, page string) {
		t.Helper()
		log, _ := os.ReadFile(project.Layout{Root: sum.Dir}.RuntimeLog("drupal"))
		t.Fatalf("%s:\n%.1500s\n--- runtime log:\n%.4000s", what, page, log)
	}
	began := time.Now()
	site, err := e.ss.StartLive(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("a new Drupal answered after %s", time.Since(began).Round(time.Second))

	see := visitor(t)
	if code, home := see(site.URL + "/"); code != http.StatusOK || !strings.Contains(home, "What we do") ||
		!strings.Contains(home, "Drupal 11") || strings.Contains(home, "/user/logout") {
		fail("the front page is not the design's home page as visitors see it", home)
	}
	if code, about := see(site.URL + "/about"); code != http.StatusOK || !strings.Contains(about, "Tell your story") {
		fail("/about does not show the About page", about)
	}

	w, err := e.ss.Load(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	for i := range d.Pages {
		if d.Pages[i].Slug == "about" {
			d.Pages[i].Nodes = append(d.Pages[i].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Baking since 1990"}})
		}
	}
	d.Meta.Name = "Renamed Bakery"
	d.Parts[1].Nodes = append(d.Parts[1].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Edited in Studio"}})
	d.Pages = append(d.Pages, design.Page{ID: "hours", Slug: "hours", Title: "Opening hours", Status: design.PagePublished,
		Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Open at seven"}}}})
	saved := save(t, e.ss, sum.Dir, d)
	began = time.Now()
	if _, about := see(site.URL + "/about"); !strings.Contains(about, "Baking since 1990") || !strings.Contains(about, "Edited in Studio") || !strings.Contains(about, "Renamed Bakery") {
		fail("saved changes do not show", about)
	}
	t.Logf("saved changes showed after %s", time.Since(began).Round(time.Millisecond))
	if _, hours := see(site.URL + "/hours"); !strings.Contains(hours, "Open at seven") {
		fail("the added page is missing", hours)
	}
	saved.Pages = saved.Pages[:len(saved.Pages)-1]
	saved = save(t, e.ss, sum.Dir, saved)
	if code, hours := see(site.URL + "/hours"); code != http.StatusNotFound || strings.Contains(hours, "Open at seven") {
		fail("the removed page is still there", hours)
	}

	// The site turns French and gets an English home page.
	saved.Site = &design.Site{Language: "fr", Locales: []design.ContentLocale{{Tag: "en", Label: "English", OnPage: true}}}
	for _, p := range saved.Pages {
		if p.Home {
			saved.Pages = append(saved.Pages, design.Page{ID: "home-en", Slug: "home-en", Title: "Hello", Status: design.PagePublished,
				TranslationOf: p.ID, Language: "en", Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Hello from here"}}}})
			break
		}
	}
	// The About page and the footer hold their English words themselves.
	english := func(key, words, from string) design.Translations {
		return design.Translations{"en": {Words: map[string]string{key: words}, From: map[string]string{key: from}}}
	}
	for i := range saved.Pages {
		if p := &saved.Pages[i]; p.Slug == "about" {
			p.Translations = english("title", "Who we are", p.Title)
			p.Nodes[len(p.Nodes)-1].Translations = english("text", "Bread for decades", "Baking since 1990")
		}
	}
	footer := saved.Parts[1].Nodes
	footer[len(footer)-1].Translations = english("text", "The English footer", "Edited in Studio")
	save(t, e.ss, sum.Dir, saved)
	if code, home := see(site.URL + "/"); code != http.StatusOK || !strings.Contains(home, `<html lang="fr"`) || !strings.Contains(home, "What we do") {
		fail("the home page did not turn French", home)
	}
	if code, home := see(site.URL + "/en"); code != http.StatusOK || !strings.Contains(home, `<html lang="en"`) || !strings.Contains(home, "Hello from here") {
		fail("the English home page is missing", home)
	}
	if code, about := see(site.URL + "/about"); code != http.StatusOK || !strings.Contains(about, `<html lang="fr"`) || !strings.Contains(about, "Baking since 1990") {
		fail("a page was lost when the language changed", about)
	}

	if code, about := see(site.URL + "/en/about"); code != http.StatusOK || !strings.Contains(about, `<html lang="en"`) || !strings.Contains(about, "Who we are") ||
		!strings.Contains(about, "Bread for decades") || strings.Contains(about, "Baking since 1990") || !strings.Contains(about, "The English footer") {
		fail("the About page does not speak English", about)
	}
	if _, about := see(site.URL + "/about"); strings.Contains(about, "Bread for decades") || !strings.Contains(about, "Edited in Studio") || strings.Contains(about, "The English footer") {
		fail("the French About page does not keep its own words", about)
	}

	admin := visitor(t)
	if code, content := admin(site.URL + "/admin/content"); code != http.StatusOK || !strings.Contains(content, "About") || !strings.Contains(content, "/user/logout") {
		fail("the administration did not open signed in", content)
	}
	if code, dashboard := admin(site.AdminURL); code != http.StatusOK || !strings.Contains(dashboard, "/user/logout") {
		fail("the dashboard button's address does not open the administration", dashboard)
	}
	for address, want := range map[string]string{
		"/admin/appearance":                                 "studiora_live_drupal/screenshot.jpg",
		"/admin/modules":                                    "By Studiora.",
		"/admin/help/studiora_live_drupal_content":          "It can be uninstalled, and everything stays.",
		"/themes/studiora_live_drupal/screenshot.jpg":       "\xff\xd8",
		"/admin/config/system/studiora-live-drupal-content": "Also replace what was changed in Drupal",
	} {
		if code, page := admin(site.URL + address); code != http.StatusOK || !strings.Contains(page, want) {
			fail(address+" lacks "+want, page)
		}
	}

	// A second start keeps the site and does not install again.
	if err := e.ss.StopLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
	began = time.Now()
	if site, err = e.ss.StartLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
	t.Logf("the same Drupal answered again after %s", time.Since(began).Round(time.Second))
	if _, about := visitor(t)(site.URL + "/about"); !strings.Contains(about, "Baking since 1990") {
		fail("the site did not survive a restart", about)
	}
	// The same browser still has the first start's cookies.
	if code, dashboard := admin(site.AdminURL); code != http.StatusOK || !strings.Contains(dashboard, "/user/logout") {
		fail("the dashboard asks for a password after a second start", dashboard)
	}
}

// A theme's pages are not in its export, but its preview shows them.
func TestDrupalLivePreviewOfATheme(t *testing.T) {
	ctx := context.Background()
	e := setupDrupal(t)
	sum, err := e.ps.Create(ctx, projects.CreateRequest{Kind: project.KindTheme, Name: "Live Look", Target: "drupal", StarterID: "simple", ParentDir: e.tmp})
	if err != nil {
		t.Fatal(err)
	}
	site, err := e.ss.StartLive(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	if code, home := visitor(t)(site.URL + "/"); code != http.StatusOK || !strings.Contains(home, "theme=studiora_live_look") || !strings.Contains(home, "What we do") {
		t.Fatalf("Drupal does not use the theme (%d):\n%.1500s", code, home)
	}
}
