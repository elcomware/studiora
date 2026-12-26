//go:build live

// Package live boots a project's WordPress live preview for real (Playground
// on Node or in Docker), checks the compiled theme renders, saves a design
// change and checks the running site shows it after the rebuild.
//
//	go test -tags live -count=1 -v ./tests/live/
//
// Needs Node.js 24.18+ or Docker, and network on first run.
package live

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"image"
	"image/png"
	"io"
	"net"
	"net/http"
	"net/http/cookiejar"
	"net/url"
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
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/adapters/targets/wordpress/playground"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	embedded "studiora/starters"
)

type clock struct{}

func (clock) Now() time.Time { return time.Now() }

type ids struct{}

func (ids) New() string { return "p_live" }

var client = func() *http.Client {
	jar, _ := cookiejar.New(nil)
	return &http.Client{Jar: jar, Timeout: 30 * time.Second}
}()

func get(t *testing.T, url string) string {
	t.Helper()
	// Playground's --login answers the first request with a cookie and a
	// redirect to the same URL, like a browser session.
	resp, err := client.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return string(b)
}

type env struct {
	ps  *projects.Service
	ss  *studio.Service
	tmp string
}

// setup wires the real services with a real Playground runtime, or skips
// when neither Node.js nor Docker can run it.
func setup(t *testing.T) env {
	t.Helper()
	ctx := context.Background()
	tmp := t.TempDir()
	companionFS, err := wordpress.Companion()
	if err != nil {
		t.Fatal(err)
	}
	companion, err := pluginfs.Extract(companionFS, filepath.Join(tmp, "cache"))
	if err != nil {
		t.Fatal(err)
	}
	rt := &playground.Runtime{CompanionDir: companion, CacheDir: filepath.Join(tmp, "npm")}
	if err := rt.Check(ctx); err != nil {
		t.Skip(err)
	}
	t.Cleanup(func() { rt.StopAll(context.Background()) })
	reg := registry.New().Add(wordpress.Target{}, rt).Add(html.Target{}, nil)
	store := &fsstore.Store{}
	ps := &projects.Service{Store: store, Recents: &recents.File{Path: filepath.Join(tmp, "r.json")},
		Starters: starters.New(embedded.Designs, embedded.Plugins), Targets: reg, Clock: clock{}, IDs: ids{}}
	ss := &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}}
	return env{ps: ps, ss: ss, tmp: tmp}
}

func failWithLog(t *testing.T, dir, msg, page string) {
	t.Helper()
	logb, _ := os.ReadFile(project.Layout{Root: dir}.RuntimeLog("wordpress"))
	bp, _ := os.ReadFile(playground.BlueprintPath(project.Layout{Root: dir}))
	t.Fatalf("%s:\n%.600s\n--- blueprint:\n%s\n--- runtime log:\n%s", msg, page, bp, logb)
}

func TestLivePreview(t *testing.T) {
	ctx := context.Background()
	e := setup(t)
	ps, ss, tmp := e.ps, e.ss, e.tmp

	sum, err := ps.Create(ctx, projects.CreateRequest{Kind: project.KindTheme, Name: "Live Check", Target: "wordpress", StarterID: "simple", ParentDir: tmp})
	if err != nil {
		t.Fatal(err)
	}
	site, err := ss.StartLive(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	home := get(t, site.URL+"/")
	if !strings.Contains(home, "Live Check") || !strings.Contains(home, "wp-block-navigation") {
		failWithLog(t, sum.Dir, "front page does not show the compiled theme", home)
	}
	if strings.Contains(home, `id="wpadminbar"`) {
		t.Fatal("WordPress's toolbar covers the site in the live preview")
	}
	t.Logf("live site %s renders the compiled theme", site.URL)

	w, err := ss.Load(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	d.Parts[1].Nodes = append(d.Parts[1].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Edited in Studio"}})
	res, err := ss.SaveDesign(ctx, sum.Dir, d)
	if err != nil || res.LiveError != "" {
		t.Fatalf("save: %v %s", err, res.LiveError)
	}
	if !strings.Contains(get(t, site.URL+"/"), "Edited in Studio") {
		t.Fatal("saved change not visible on the running site")
	}
	t.Log("a saved design change shows on the running site")
	// All previews share WordPress's own files, so none may replace them.
	if updates := get(t, site.URL+"/wp-admin/update-core.php"); !strings.Contains(updates, "update-core.php") || strings.Contains(updates, "action=do-core-") {
		t.Fatalf("the preview offers to replace the shared WordPress:\n%.600s", updates)
	}
	if err := ss.StopLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}

	// The same browser still has the first start's cookies.
	if site, err = ss.StartLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
	if admin := get(t, site.AdminURL); !strings.Contains(admin, `id="adminmenu"`) {
		t.Fatalf("the dashboard asks for a password after a second start:\n%.600s", admin)
	}
	t.Log("the dashboard opens after a second start")
}

// A website's pages reach the live site: the front page shows the home
// page, menu links open real pages, and page edits and removals follow.
func TestLivePreviewSitePages(t *testing.T) {
	ctx := context.Background()
	e := setup(t)
	sum, err := e.ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Live Pages", Target: "wordpress", StarterID: "simple", ParentDir: e.tmp})
	if err != nil {
		t.Fatal(err)
	}
	site, err := e.ss.StartLive(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	if home := get(t, site.URL+"/"); !strings.Contains(home, "What we do") {
		failWithLog(t, sum.Dir, "front page does not show the home page", home)
	}
	if about := get(t, site.URL+"/about/"); !strings.Contains(about, "Tell your story") {
		failWithLog(t, sum.Dir, "/about/ does not show the About page", about)
	}
	t.Log("front page and /about/ show the design's pages")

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
	d.Pages = append(d.Pages, design.Page{ID: "hours", Slug: "hours", Title: "Opening hours", Status: design.PagePublished,
		Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Open at seven"}}}})
	saved := save(t, e.ss, sum.Dir, d)
	if about := get(t, site.URL+"/about/"); !strings.Contains(about, "Baking since 1990") {
		t.Fatal("page edit not visible on the running site")
	}
	if hours := get(t, site.URL+"/hours/"); !strings.Contains(hours, "Open at seven") {
		t.Fatal("added page not on the running site")
	}
	saved.Pages = saved.Pages[:len(saved.Pages)-1]
	save(t, e.ss, sum.Dir, saved)
	// A removed page must answer exactly like a page that never existed
	// (this WordPress may redirect unknown URLs), and its content is gone.
	direct := &http.Client{Jar: client.Jar, Timeout: client.Timeout,
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	probe := func(path string) (int, string) {
		resp, err := direct.Get(site.URL + path)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		return resp.StatusCode, resp.Header.Get("Location")
	}
	code, loc := probe("/hours/")
	ncode, nloc := probe("/never-existed/")
	t.Logf("removed page: %d %q; never-existing page: %d %q", code, loc, ncode, nloc)
	if code == http.StatusOK || code != ncode || loc != nloc {
		t.Fatalf("removed page answers %d %q, unlike a missing page (%d %q)", code, loc, ncode, nloc)
	}
	if strings.Contains(get(t, site.URL+"/hours/"), "Open at seven") {
		t.Fatal("removed page's content still served")
	}
	t.Log("a page edit and a new page show; a removed page is gone")
}

// notes is an add-on's plugin that writes the design's name on every page.
type notes struct{}

func (notes) Bundles(_ context.Context, _ string, src ports.Source, _ []export.Bundle) ([]export.Bundle, []design.Issue) {
	php := fmt.Sprintf("<?php\n/* Plugin Name: Site notes */\nadd_action( 'wp_footer', function () { echo 'Notes on %d nodes'; } );\n", len(src.Design.Pages[0].Nodes))
	return []export.Bundle{{Kind: export.KindPlugin, Root: "site-notes", Name: "site-notes", Version: "1.0.0",
		Activate: "site-notes/site-notes.php", Files: map[string][]byte{"site-notes/site-notes.php": []byte(php)}}}, nil
}

func (notes) Languages(context.Context, string, ports.Source) ([]export.Bundle, []design.Issue) {
	return nil, nil
}

// An add-on's plugin runs on the live site and follows the design, also when
// the add-on came after the first start.
func TestLivePreviewAddOn(t *testing.T) {
	ctx := context.Background()
	e := setup(t)
	sum, err := e.ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Live Notes", Target: "wordpress", StarterID: "simple", ParentDir: e.tmp})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.ss.StartLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
	if err := e.ss.StopLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
	e.ss.AddOns = notes{}
	site, err := e.ss.StartLive(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	w, err := e.ss.Load(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	note := func() string { return fmt.Sprintf("Notes on %d nodes", len(d.Pages[0].Nodes)) }
	if home := get(t, site.URL+"/"); !strings.Contains(home, note()) {
		failWithLog(t, sum.Dir, "the add-on's plugin does not run", home)
	}
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "One more"}})
	save(t, e.ss, sum.Dir, d)
	if home := get(t, site.URL+"/"); !strings.Contains(home, note()) {
		t.Fatal("the add-on's plugin does not follow the design")
	}
}

func save(t *testing.T, ss *studio.Service, dir string, d design.Document) design.Document {
	t.Helper()
	res, err := ss.SaveDesign(context.Background(), dir, d)
	if err != nil || res.LiveError != "" {
		t.Fatalf("save: %v %s", err, res.LiveError)
	}
	for deadline := time.Now().Add(20 * time.Second); time.Now().Before(deadline); time.Sleep(25 * time.Millisecond) {
		status, err := ss.LiveStatus(context.Background(), dir)
		if err != nil {
			t.Fatal(err)
		}
		if !status.Refreshing {
			if status.RefreshError != "" {
				t.Fatal(status.RefreshError)
			}
			return res.Design
		}
	}
	t.Fatal("live refresh did not finish")
	return res.Design
}

// A port clash must fail at once with a clear message, which Studio shows
// in its live-preview error panel.
func TestLivePreviewPortInUse(t *testing.T) {
	ctx := context.Background()
	tmp := t.TempDir()
	rt := &playground.Runtime{CacheDir: filepath.Join(tmp, "npm"), ReadyTimeout: 3 * time.Minute}
	if err := rt.Check(ctx); err != nil {
		t.Skip(err)
	}
	defer rt.StopAll(context.Background())
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	port := ln.Addr().(*net.TCPAddr).Port

	l := project.Layout{Root: filepath.Join(tmp, "p")}
	build := l.Build("wordpress")
	if err := os.MkdirAll(filepath.Join(build, "p"), 0o755); err != nil {
		t.Fatal(err)
	}
	start := time.Now()
	_, err = rt.Start(ctx, ports.SiteSpec{ProjectID: "p_port", Name: "Port", Slug: "p", Kind: project.KindPlugin,
		Layout: l, BuildDir: build, Pins: wordpress.DefaultPins, Port: port})
	if err == nil {
		t.Fatal("started on a port that is in use")
	}
	t.Logf("failed after %s: %.300s", time.Since(start).Round(time.Second), err)
	if !strings.Contains(err.Error(), "already in use") || time.Since(start) > 5*time.Second {
		t.Fatalf("error does not explain the port clash: %v", err)
	}
}

// The website's own pictures are in the preview's Media Library, and follow
// the design. What a person adds in WordPress stays.
func TestLivePreviewMedia(t *testing.T) {
	ctx := context.Background()
	e := setup(t)
	sum, err := e.ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Live Media", Target: "wordpress", StarterID: "business", ParentDir: e.tmp})
	if err != nil {
		t.Fatal(err)
	}
	site, err := e.ss.StartLive(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	get(t, site.URL+"/")
	get(t, site.AdminURL)
	type item struct {
		ID         int
		Filename   string
		URL        string
		Sizes      map[string]struct{ URL string }
		SizeInByte int `json:"filesizeInBytes"`
	}
	library := func() map[string]item {
		t.Helper()
		start := time.Now()
		resp, err := client.PostForm(site.URL+"/wp-admin/admin-ajax.php", url.Values{"action": {"query-attachments"}, "query[posts_per_page]": {"200"}})
		if err != nil {
			t.Fatal(err)
		}
		defer resp.Body.Close()
		var answer struct {
			Success bool
			Data    []item
		}
		if err := json.NewDecoder(resp.Body).Decode(&answer); err != nil || !answer.Success {
			t.Fatalf("the Media Library does not answer: %v", err)
		}
		t.Logf("%d media files in %s", len(answer.Data), time.Since(start).Round(time.Millisecond))
		found := map[string]item{}
		for _, i := range answer.Data {
			found[i.Filename] = i
		}
		return found
	}
	assets, err := e.ss.Assets(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	got, pictures := library(), 0
	for _, a := range assets {
		if strings.HasSuffix(a.Name, ".svg") || strings.HasSuffix(a.Name, ".woff2") {
			continue // WordPress takes neither
		}
		pictures++
		i, ok := got[a.Name]
		if !ok {
			t.Fatalf("%s is not in the Media Library: %v", a.Name, got)
		}
		if len(get(t, i.URL)) != i.SizeInByte {
			t.Errorf("%s does not open", i.URL)
		}
	}
	if pictures == 0 || len(got) != pictures {
		t.Fatalf("%d media files for %d pictures", len(got), pictures)
	}
	small := false
	for _, i := range got {
		small = small || i.Sizes["medium"].URL != ""
	}
	if !small {
		t.Error("the library shows only full size pictures")
	}

	// A new picture arrives, a second save adds nothing twice.
	var picture bytes.Buffer
	if err := png.Encode(&picture, image.NewRGBA(image.Rect(0, 0, 8, 8))); err != nil {
		t.Fatal(err)
	}
	added, err := e.ss.AddAsset(ctx, sum.Dir, "new-photo.png", picture.Bytes())
	if err != nil {
		t.Fatal(err)
	}
	w, err := e.ss.Load(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/" + added.Name, "alt": "New"}})
	save(t, e.ss, sum.Dir, d)
	get(t, site.URL+"/")
	after := library()
	if _, ok := after[added.Name]; !ok || len(after) != pictures+1 {
		t.Fatalf("after adding a picture: %v", after)
	}
	for name, i := range got {
		if after[name].ID != i.ID {
			t.Errorf("%s was added again", name)
		}
	}
}
