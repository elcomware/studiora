//go:build fidelity

// Package fidelity compares the Studio canvas and real WordPress in Chromium.
// Run with go test -tags fidelity -count=1 -timeout=24m -v ./tests/fidelity/.
// STUDIORA_FIDELITY_CACHE can point at a reusable Playground npm cache.
// STUDIORA_FIDELITY_OUTPUT can choose the parent for persistent run artifacts.
// STUDIORA_FIDELITY_PLAYGROUND_DOCKER can select a Docker executable or wrapper
// for Playground if its automatically chosen worker count needs adjustment.
// STUDIORA_FIDELITY_PLAYWRIGHT_MODULES can point at pinned Playwright packages
// already installed in a node_modules directory to avoid a new npm install.
package fidelity

import (
	"context"
	"crypto/rand"
	_ "embed"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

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
	"studiora/internal/presentation/desktop"
	embedded "studiora/starters"
	"studiora/tests/fidelity/fixtures/layoutprobe"
	"studiora/tests/fidelity/fixtures/regionprobe"
	"studiora/tests/fidelity/fixtures/s6bprobe"
	"studiora/tests/fidelity/fixtures/s7probe"
)

// Match the browser version pinned by the existing browser checks.
const playwrightVersion = "1.66.0"

//go:embed compare.cjs
var compareScript []byte

type clock struct{}

func (clock) Now() time.Time { return time.Now() }

type ids struct{}

func (ids) New() string { return "p_fidelity_" + rand.Text() }

type pagePair struct {
	Name        string             `json:"name"`
	Canvas      string             `json:"canvas"`
	WordPress   string             `json:"wordpress"`
	Probe       bool               `json:"probe"`
	StyleProbe  string             `json:"styleProbe,omitempty"`
	LayoutProbe *layoutprobe.Probe `json:"layoutProbe,omitempty"`
	RegionProbe *regionprobe.Probe `json:"regionProbe,omitempty"`
	S6bProbe    *s6bprobe.Probe    `json:"s6bProbe,omitempty"`
	S7Probe     *s7probe.Probe     `json:"s7Probe,omitempty"`
}

func TestCanvasMatchesWordPress(t *testing.T) {
	ctx := t.Context()
	tmp := t.TempDir()
	output := screenshotFolder(t)
	companionFS, err := wordpress.Companion()
	if err != nil {
		t.Fatal(err)
	}
	companion, err := pluginfs.Extract(companionFS, filepath.Join(tmp, "cache"))
	if err != nil {
		t.Fatal(err)
	}
	cacheDir := filepath.Join(tmp, "npm")
	if cache := os.Getenv("STUDIORA_FIDELITY_CACHE"); cache != "" {
		cacheDir, err = filepath.Abs(cache)
		if err != nil {
			t.Fatal(err)
		}
	}
	runtime := &playground.Runtime{
		CompanionDir: companion,
		CacheDir:     cacheDir,
		Docker:       os.Getenv("STUDIORA_FIDELITY_PLAYGROUND_DOCKER"),
		// A cold install can spend most of the normal app deadline before
		// Playground starts serving. Keep both readiness gates in place.
		ReadyTimeout: 6 * time.Minute,
	}
	if err := runtime.Check(ctx); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { runtime.StopAll(context.Background()) })
	targets := registry.New().Add(wordpress.Target{}, runtime).Add(html.Target{}, nil)
	store := &fsstore.Store{}
	ps := &projects.Service{Store: store, Recents: &recents.File{Path: filepath.Join(tmp, "recents.json")},
		Starters: starters.New(embedded.Designs, embedded.Plugins), Targets: targets, Clock: clock{}, IDs: ids{}}
	ss := &studio.Service{Store: store, Designs: store, Targets: targets, Clock: clock{}}
	mux := http.NewServeMux()
	mux.Handle(desktop.PreviewPrefix, desktop.PreviewHandler{Studio: ss})
	canvas := httptest.NewServer(mux)
	t.Cleanup(canvas.Close)

	// Derive the cases from the shipped catalogue, including every published
	// page. The same saved document feeds normal canvas and live compilation.
	catalog, err := embedded.Designs.ReadDir("designs")
	if err != nil {
		t.Fatal(err)
	}
	for _, entry := range catalog {
		if entry.IsDir() || filepath.Ext(entry.Name()) != ".json" {
			continue
		}
		id := strings.TrimSuffix(entry.Name(), ".json")
		t.Run(id, func(t *testing.T) {
			verifyStarter(t, ps, ss, canvas.URL, tmp, output, id)
		})
	}
}

func verifyStarter(t *testing.T, ps *projects.Service, ss *studio.Service, canvas, tmp, output, id string) {
	t.Helper()
	ctx := t.Context()
	sum, err := ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Fidelity " + id,
		Target: wordpress.ID, StarterID: id, ParentDir: tmp})
	if err != nil {
		t.Fatal(err)
	}
	workspace, err := ss.Load(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	doc := *workspace.Design
	probe := addProbePage(&doc)
	var styleProbe string
	var layouts map[string]*layoutprobe.Probe
	var regions *regionprobe.Probe
	var s6b *s6bprobe.Probe
	if id == starters.BlankID {
		styleProbe = addStyleProbe(&doc.Tokens, probe)
		layouts = layoutprobe.Add(&doc)
		regions, err = regionprobe.Add(ctx, ss, sum.Dir, &doc)
		if err != nil {
			t.Fatal(err)
		}
		s6b = s6bprobe.Add(&doc)
		s7probe.Add(&doc)
	}
	if _, err := ss.SaveDesign(ctx, sum.Dir, doc); err != nil {
		t.Fatal(err)
	}
	site, err := ss.StartLive(ctx, sum.Dir)
	if err != nil {
		log, _ := os.ReadFile(project.Layout{Root: sum.Dir}.RuntimeLog(wordpress.ID))
		t.Fatalf("start live preview: %v\n%s", err, log)
	}
	t.Cleanup(func() {
		if err := ss.StopLive(context.Background(), sum.Dir); err != nil {
			t.Errorf("stop live preview: %v", err)
		}
	})
	var pairs []pagePair
	for _, page := range doc.Pages {
		if page.Status != design.PagePublished {
			continue
		}
		path := page.Slug + "/"
		if page.Home {
			path = ""
		}
		pair := pagePair{Name: id + "-" + page.Slug,
			Canvas: canvas + desktop.PreviewURL(workspace.Manifest.ID, path), WordPress: site.URL + "/" + path,
			Probe: page.ID == probe.ID, LayoutProbe: layouts[page.ID]}
		if pair.Probe {
			pair.StyleProbe = styleProbe
		}
		if page.ID == regionprobe.PageID {
			pair.RegionProbe = regions
		}
		if page.ID == s6bprobe.PageID {
			pair.S6bProbe = s6b
		}
		pairs = append(pairs, pair)
	}
	if len(pairs) < 2 {
		t.Fatalf("expected the probe and at least one published starter page, got %d pages", len(pairs))
	}
	if id == starters.BlankID {
		seed, err := s7probe.Seed(ctx, site.URL)
		if err != nil {
			t.Fatalf("seed S7 posts in the disposable WordPress fixture: %v", err)
		}
		if len(seed.Posts) != len(design.SamplePosts) || len(seed.Posts) == 0 {
			t.Fatalf("missing seeded S7 posts: %+v", seed.Posts)
		}
		t.Logf("seeded %d S7 posts in WordPress archive %s", len(seed.Posts), seed.Archive)
		canvasHome := canvas + desktop.PreviewURL(workspace.Manifest.ID, "")
		archiveCanvas := canvas + desktop.PreviewURL(workspace.Manifest.ID, design.PreviewPosts+"/")
		first := seed.Posts[0]
		archiveProbe := &s7probe.Probe{
			Kind: "archive", CanvasHome: canvasHome, CanvasArchive: archiveCanvas,
			WordPressHome: site.URL + "/", Posts: seed.Posts,
		}
		singleProbe := *archiveProbe
		singleProbe.Kind = "single"
		pairs = append(pairs,
			pagePair{Name: s7probe.ArchiveName, Canvas: archiveCanvas, WordPress: seed.Archive, S7Probe: archiveProbe},
			pagePair{Name: s7probe.SingleName, Canvas: archiveCanvas + first.Slug + "/", WordPress: first.WordPress, S7Probe: &singleProbe},
		)
	}
	runBrowser(t, output, pairs)
}

// The test-only page supplies every required node even when a starter omits
// one (Blank has no navigation or buttons, for example). Shipped pages and
// tokens are left intact. The probe uses the same default page template.
func addProbePage(doc *design.Document) *design.Page {
	node := func(kind design.NodeType, props map[string]string) design.Node {
		return design.Node{Type: kind, Props: props}
	}
	spaced := func(layout, gap, name string) design.Node {
		return design.Node{
			Type: design.NodeGroup, Props: map[string]string{"layout": layout, "gap": gap},
			Children: []design.Node{
				node(design.NodeParagraph, map[string]string{"text": "Fidelity " + name + " first"}),
				node(design.NodeParagraph, map[string]string{"text": "Fidelity " + name + " second"}),
			},
		}
	}
	home, _ := doc.Home()
	doc.Menus = append(doc.Menus, design.Menu{ID: "fidelity-probe", Name: "Fidelity navigation",
		Items: []design.MenuItem{{Label: "Fidelity home link", Page: home.ID}}})
	doc.Pages = append(doc.Pages, design.Page{ID: "fidelity-probe", Slug: "fidelity-probe", Title: "Fidelity sample",
		Status: design.PagePublished, Nodes: []design.Node{
			node(design.NodeHeading, map[string]string{"level": "1", "text": "Fidelity heading one"}),
			node(design.NodeHeading, map[string]string{"level": "2", "text": "Fidelity heading two"}),
			node(design.NodeHeading, map[string]string{"level": "3", "text": "Fidelity heading three"}),
			node(design.NodeParagraph, map[string]string{"text": "Fidelity paragraph"}),
			node(design.NodeButton, map[string]string{"style": "fill", "text": "Fidelity fill", "page": home.ID}),
			node(design.NodeButton, map[string]string{"style": "outline", "page": home.ID,
				"text": "Fidelity outline action with a label long enough to wrap on phones"}),
			node(design.NodeMenu, map[string]string{"menu": "fidelity-probe"}),
			spaced("", "1rem", "flow"),
			spaced("constrained", "2rem", "constrained"),
			{Type: design.NodeGroup, Props: map[string]string{"layout": "stack", "justify": "end", "gap": "1rem"},
				Children: []design.Node{node(design.NodeParagraph, map[string]string{"text": "Fidelity stack child"})}},
		}})
	return &doc.Pages[len(doc.Pages)-1]
}

// Add the S1 styles to the existing probe on Blank. The h4 default is
// exercised by a heading with no local styles.
func addStyleProbe(tokens *design.Tokens, page *design.Page) string {
	tokens.Spacing = append(tokens.Spacing, design.Size{Slug: "fidelity-space", Name: "Fidelity spacing", Value: "17px"})
	if tokens.Elements == nil {
		tokens.Elements = make(map[string]map[string]string)
	}
	tokens.Elements["h4"] = map[string]string{"color": "accent", "fontSize": "23px", "fontWeight": "700"}
	path := fmt.Sprintf("page:%s/%d", page.ID, len(page.Nodes))
	page.Nodes = append(page.Nodes, design.Node{
		Type: design.NodeGroup,
		Props: map[string]string{
			"padding": "fidelity-space 9px", "padding@tablet": "25px 9px", "padding@desktop": "37px 15px",
			"margin": "11px 0 13px", "margin@tablet": "19px 0 13px",
			"borderWidth": "3px", "borderStyle": "solid", "borderColor": "accent", "shadow": "medium",
		},
		Children: []design.Node{
			{Type: design.NodeHeading, Props: map[string]string{"level": "4", "text": "Fidelity S1 element default"}},
			{Type: design.NodeParagraph, Props: map[string]string{"hidden@desktop": "true", "text": "Fidelity S1 desktop-hidden paragraph"}},
		},
	})
	return path
}

func screenshotFolder(t *testing.T) string {
	t.Helper()
	parent := os.Getenv("STUDIORA_FIDELITY_OUTPUT")
	if parent != "" {
		abs, err := filepath.Abs(parent)
		if err != nil {
			t.Fatal(err)
		}
		if err := os.MkdirAll(abs, 0o755); err != nil {
			t.Fatal(err)
		}
		parent = abs
	}
	// Keep evidence from both successful and failed tests after cleanup.
	output, err := os.MkdirTemp(parent, "studiora-fidelity-")
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("side-by-side screenshots and computed styles: %s", output)
	return output
}

func runBrowser(t *testing.T, output string, pairs []pagePair) {
	t.Helper()
	dir := t.TempDir()
	manifest, err := json.Marshal(pairs)
	if err != nil {
		t.Fatal(err)
	}
	for name, contents := range map[string][]byte{
		"compare.cjs": compareScript, "pages.json": manifest, "layoutprobe.cjs": layoutprobe.Browser,
		"regionprobe.cjs": regionprobe.Browser, "s6bprobe.cjs": s6bprobe.Browser, "s7probe.cjs": s7probe.Browser,
	} {
		if err := os.WriteFile(filepath.Join(dir, name), contents, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	container := "studiora-fidelity-browser-" + rand.Text()
	args := []string{"run", "--rm", "--name", container, "--network", "host", "--ipc", "host",
		"--user", fmt.Sprintf("%d:%d", os.Getuid(), os.Getgid()), "-e", "HOME=/tmp",
		"-e", "PLAYWRIGHT_VERSION=" + playwrightVersion, "-e", "NODE_PATH=/tmp/pw/node_modules",
		"-v", dir + ":/check:ro", "-v", output + ":/out"}
	script := `npm install --prefix /tmp/pw --no-package-lock --no-save "playwright@$PLAYWRIGHT_VERSION" && node /check/compare.cjs`
	if modules := os.Getenv("STUDIORA_FIDELITY_PLAYWRIGHT_MODULES"); modules != "" {
		abs, err := filepath.Abs(modules)
		if err != nil {
			t.Fatal(err)
		}
		for _, name := range []string{"playwright", "playwright-core"} {
			dir := filepath.Join(abs, name)
			if _, err := os.Stat(filepath.Join(dir, "package.json")); err != nil {
				t.Fatal(err)
			}
			args = append(args, "-v", dir+":/tmp/pw/node_modules/"+name+":ro")
		}
		script = "node /check/compare.cjs"
	}
	args = append(args, "mcr.microsoft.com/playwright:v"+playwrightVersion+"-noble", "sh", "-ec", script)
	budget := 4 * time.Minute
	for _, pair := range pairs {
		if pair.S7Probe != nil {
			// The Blank run adds six post-route captures and their browser checks.
			budget = 8 * time.Minute
			break
		}
	}
	ctx, cancel := context.WithTimeout(t.Context(), budget)
	defer cancel()
	cmd := exec.CommandContext(ctx, "docker", args...)
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		// A timed-out Docker client might leave the container running.
		if ctx.Err() != nil {
			stop, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			defer cancel()
			_ = exec.CommandContext(stop, "docker", "stop", "--timeout", "3", container).Run()
			err = fmt.Errorf("%w (browser budget %s)", ctx.Err(), budget)
		}
		t.Fatalf("compare rendered pages: %v (screenshots and styles: %s)", err, output)
	}
}
