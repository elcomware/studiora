//go:build static

// Package static verifies final ExportAs archives on nginx in Chromium.
package static

import (
	"archive/zip"
	"context"
	"crypto/rand"
	_ "embed"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/archive"
	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/recents"
	"studiora/internal/adapters/starters"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	embedded "studiora/starters"
	"studiora/tests/fidelity/fixtures/layoutprobe"
	"studiora/tests/fidelity/fixtures/regionprobe"
	"studiora/tests/fidelity/fixtures/s6bprobe"
)

const (
	// Match frontend/bun.lock and the Chromium image used by verify:e2e.
	playwrightVersion = "1.66.0"
	axeVersion        = "4.11.1" // https://github.com/dequelabs/axe-core/releases/tag/v4.11.1
	playwrightImage   = "mcr.microsoft.com/playwright:v" + playwrightVersion + "-noble"
	probePage         = "asset-check"
	probeImage        = "fixtures/sample.svg"
)

//go:embed crawl.cjs
var crawlScript []byte

type clock struct{}

func (clock) Now() time.Time { return time.Now() }

type ids struct{}

func (ids) New() string { return "p_static_" + rand.Text() }

func containerName(role string) string {
	return "studiora-static-" + role + "-" + strings.ToLower(rand.Text())
}

type pageCase struct {
	Path        string             `json:"path"`
	ImagePath   string             `json:"imagePath,omitempty"`
	StyleProbe  bool               `json:"styleProbe,omitempty"`
	LayoutProbe *layoutprobe.Probe `json:"layoutProbe,omitempty"`
	SiteProbe   *regionprobe.Probe `json:"siteProbe,omitempty"`
	RegionProbe bool               `json:"regionProbe,omitempty"`
	S6bProbe    *s6bprobe.Probe    `json:"s6bProbe,omitempty"`
}

func TestStaticExportOnNginx(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Fatal(err)
	}
	output, err := os.MkdirTemp(os.Getenv("STUDIORA_STATIC_OUTPUT"), "studiora-static-")
	if err != nil {
		t.Fatal(err)
	}
	output, err = filepath.Abs(output)
	if err != nil {
		t.Fatal(err)
	}
	t.Logf("browser and axe results: %s", output)

	tmp := t.TempDir()
	deps := t.TempDir()
	user := fmt.Sprintf("%d:%d", os.Getuid(), os.Getgid())
	docker(t, "run", "--rm", "--name", containerName("dependencies"), "--user", user,
		"-e", "HOME=/tmp", "-v", deps+":/deps", playwrightImage,
		"npm", "install", "--prefix", "/deps", "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock", "--no-save",
		"playwright@"+playwrightVersion, "axe-core@"+axeVersion)

	store := &fsstore.Store{}
	targets := registry.New().Add(html.Target{}, nil)
	catalog := starters.New(embedded.Designs, embedded.Plugins)
	ps := &projects.Service{Store: store, Recents: &recents.File{Path: filepath.Join(tmp, "recents.json")},
		Starters: catalog, Targets: targets, Clock: clock{}, IDs: ids{}}
	ss := &studio.Service{Store: store, Designs: store, Targets: targets, Archiver: archive.Zip{}, Clock: clock{}}

	count := 0
	for _, starter := range catalog.List() {
		if !starter.Serves(project.KindSite, html.ID) {
			continue
		}
		count++
		t.Run(starter.ID, func(t *testing.T) {
			verifyStarter(t, ps, ss, tmp, deps, output, user, starter.ID)
		})
	}
	if count == 0 {
		t.Fatal("no static site starters in the catalogue")
	}
}

func verifyStarter(t *testing.T, ps *projects.Service, ss *studio.Service, tmp, deps, output, user, starter string) {
	t.Helper()
	ctx := t.Context()
	sum, err := ps.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Static " + starter,
		Target: html.ID, StarterID: starter, ParentDir: tmp})
	if err != nil {
		t.Fatal(err)
	}
	workspace, err := ss.Load(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	doc := *workspace.Design
	var layouts map[string]*layoutprobe.Probe
	var regions *regionprobe.Probe
	var s6b *s6bprobe.Probe
	if starter == starters.BlankID {
		// Exercise local image delivery and S1 styles on an extra page
		// in the test project, leaving the shipped pages as-is.
		addProbePage(t, sum.Dir, &doc)
		layouts = layoutprobe.Add(&doc)
		regions, err = regionprobe.Add(ctx, ss, sum.Dir, &doc)
		if err != nil {
			t.Fatal(err)
		}
		s6b = s6bprobe.Add(&doc)
		if _, err := ss.SaveDesign(ctx, sum.Dir, doc); err != nil {
			t.Fatal(err)
		}
	}
	res, err := ss.ExportAs(ctx, sum.Dir, html.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Artifacts) != 1 || res.Artifacts[0].Kind != export.KindSite || res.Artifacts[0].Target != html.ID {
		t.Fatalf("expected one HTML site archive, got %+v", res.Artifacts)
	}
	pages := publishedPages(doc, layouts, regions, s6b)
	if len(pages) == 0 {
		t.Fatal("expected published pages")
	}
	for _, page := range pages {
		if page.Path == "sub/" {
			t.Fatal("the static harness reserves /sub/ for the nested installation")
		}
	}
	web := t.TempDir()
	for _, mount := range []string{web, filepath.Join(web, "sub")} {
		unpack(t, res.Artifacts[0].Path, sum.Manifest.Slug, mount, pages)
	}
	// Use the explicit name: on a cold runner the combined Docker output
	// also contains image-pull progress, not just the container ID.
	nginx := containerName("nginx")
	docker(t, "run", "--rm", "--detach", "--name", nginx,
		"--network", "none", "-v", web+":/usr/share/nginx/html:ro", "nginx:alpine")
	t.Cleanup(func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		if t.Failed() {
			logs, _ := exec.CommandContext(ctx, "docker", "logs", "--tail", "30", nginx).CombinedOutput()
			t.Logf("nginx logs:\n%s", logs)
		}
		if out, err := exec.CommandContext(ctx, "docker", "stop", "--timeout", "1", nginx).CombinedOutput(); err != nil {
			t.Errorf("stop test nginx: %v\n%s", err, out)
		}
	})
	runBrowser(t, nginx, user, deps, output, starter, pages)
}

func addProbePage(t *testing.T, dir string, doc *design.Document) {
	t.Helper()
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="navy"/></svg>`
	asset := filepath.Join(project.Layout{Root: dir}.Assets(), filepath.FromSlash(probeImage))
	if err := os.MkdirAll(filepath.Dir(asset), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(asset, []byte(svg), 0o644); err != nil {
		t.Fatal(err)
	}
	home, ok := doc.Home()
	if !ok {
		t.Fatal("starter has no home page")
	}
	doc.Tokens.Spacing = append(doc.Tokens.Spacing, design.Size{Slug: "probe-space", Name: "Probe spacing", Value: "8px"})
	if doc.Tokens.Elements == nil {
		doc.Tokens.Elements = make(map[string]map[string]string)
	}
	doc.Tokens.Elements["h2"] = map[string]string{"fontSize": "28px"}
	doc.Pages = append(doc.Pages, design.Page{ID: probePage, Slug: probePage, Title: "Asset check", Status: design.PagePublished,
		Nodes: []design.Node{
			{Type: design.NodeImage, Props: map[string]string{"src": "assets/" + probeImage, "alt": "Navy square"}},
			{Type: design.NodeGroup, Props: map[string]string{
				"tag": "section", "padding": "probe-space 16px",
				"padding@tablet": "20px 16px", "padding@desktop": "28px 24px",
				"margin": "12px 18px", "borderWidth": "2px", "borderStyle": "solid",
				"borderColor": "accent", "shadow": "medium",
			}, Children: []design.Node{
				{Type: design.NodeHeading, Props: map[string]string{"level": "2", "text": "Responsive styles"}},
				{Type: design.NodeParagraph, Props: map[string]string{"text": "Only visible below desktop", "hidden@desktop": "true"}},
			}},
			{Type: design.NodeButton, Props: map[string]string{"page": home.ID, "text": "Return home"}},
		}})
}

func publishedPages(doc design.Document, layouts map[string]*layoutprobe.Probe, regions *regionprobe.Probe, s6b *s6bprobe.Probe) []pageCase {
	var pages []pageCase
	for _, page := range doc.Pages {
		if page.Status != design.PagePublished {
			continue
		}
		c := pageCase{LayoutProbe: layouts[page.ID], SiteProbe: regions, RegionProbe: page.ID == regionprobe.PageID}
		if !page.Home {
			c.Path = page.Slug + "/"
		}
		if page.ID == probePage {
			c.ImagePath = "assets/" + probeImage
			c.StyleProbe = true
		}
		if page.ID == s6bprobe.PageID {
			c.S6bProbe = s6b
		}
		pages = append(pages, c)
	}
	return pages
}

func unpack(t *testing.T, archivePath, slug, dest string, pages []pageCase) {
	t.Helper()
	z, err := zip.OpenReader(archivePath)
	if err != nil {
		t.Fatal(err)
	}
	defer z.Close()
	var found []string
	for _, f := range z.File {
		name, ok := strings.CutPrefix(f.Name, slug+"/")
		if !ok || !fsstore.SafeRel(name) || !f.Mode().IsRegular() {
			t.Fatalf("unexpected ZIP entry %q (%v), expected a file under %s/", f.Name, f.Mode(), slug)
		}
		if path.Ext(name) == ".html" {
			found = append(found, name)
		}
		r, err := f.Open()
		if err != nil {
			t.Fatal(err)
		}
		data, err := io.ReadAll(r)
		r.Close()
		if err != nil {
			t.Fatal(err)
		}
		file := filepath.Join(dest, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(file), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(file, data, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	expected := make([]string, 0, len(pages))
	for _, page := range pages {
		expected = append(expected, page.Path+"index.html")
	}
	slices.Sort(expected)
	slices.Sort(found)
	if !slices.Equal(found, expected) {
		t.Fatalf("ZIP pages = %v, want %v", found, expected)
	}
}

func runBrowser(t *testing.T, nginx, user, deps, output, starter string, pages []pageCase) {
	t.Helper()
	check := t.TempDir()
	manifest, err := json.Marshal(pages)
	if err != nil {
		t.Fatal(err)
	}
	for name, data := range map[string][]byte{
		"crawl.cjs": crawlScript, "pages.json": manifest, "layoutprobe.cjs": layoutprobe.Browser,
		"regionprobe.cjs": regionprobe.Browser, "s6bprobe.cjs": s6bprobe.Browser,
	} {
		if err := os.WriteFile(filepath.Join(check, name), data, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	// The browser shares only nginx's isolated loopback. Package installation
	// happened separately, so the browser itself has no route to the internet.
	log := docker(t, "run", "--rm", "--name", containerName("browser"),
		"--network", "container:"+nginx, "--user", user, "-e", "HOME=/tmp",
		"-e", "NODE_PATH=/deps/node_modules", "-v", deps+":/deps:ro", "-v", check+":/check:ro", "-v", output+":/out",
		playwrightImage, "node", "/check/crawl.cjs", starter)
	t.Logf("%s", log)
}

func docker(t *testing.T, args ...string) string {
	t.Helper()
	out, err := exec.CommandContext(t.Context(), "docker", args...).CombinedOutput()
	if err != nil {
		t.Fatalf("docker %v: %v\n%s", args, err, out)
	}
	return strings.TrimSpace(string(out))
}
