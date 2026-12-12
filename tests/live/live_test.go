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
	"context"
	"io"
	"net"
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
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/adapters/targets/wordpress/playground"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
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

func TestLivePreview(t *testing.T) {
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
	defer rt.StopAll(context.Background())
	reg := registry.New().Add(wordpress.Target{}, rt).Add(html.Target{}, nil)
	store := &fsstore.Store{}
	ps := &projects.Service{Store: store, Recents: &recents.File{Path: filepath.Join(tmp, "r.json")},
		Starters: starters.New(embedded.Designs, embedded.Plugins), Targets: reg, Clock: clock{}, IDs: ids{}}
	ss := &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}}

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
		logb, _ := os.ReadFile(project.Layout{Root: sum.Dir}.RuntimeLog("wordpress"))
		bp, _ := os.ReadFile(playground.BlueprintPath(project.Layout{Root: sum.Dir}))
		t.Fatalf("front page does not show the compiled theme:\n%.600s\n--- blueprint:\n%s\n--- runtime log:\n%s", home, bp, logb)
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
	if err := ss.StopLive(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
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
