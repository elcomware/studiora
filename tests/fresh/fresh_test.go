//go:build fresh

// Package fresh proves the promise end to end for every project kind: what
// Studiora exports for WordPress (a theme compiled from the neutral design,
// or a plugin) installs and works on a stock WordPress that has never run
// Studiora or Playground.
//
//	go test -tags fresh -count=1 -v ./tests/fresh/
//
// Requires Docker. Uses the application services and real adapters; the
// live runtime is not involved because the target is a different WordPress.
package fresh

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/base64"
	"io"
	"maps"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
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
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	embedded "studiora/starters"
	"studiora/tests/fidelity/fixtures/regionprobe"
)

type clock struct{}

func (clock) Now() time.Time { return time.Now() }

type ids struct{}

func (ids) New() string { return "p_fresh" }

func repoRoot() string {
	_, file, _, _ := runtime.Caller(0)
	return filepath.Join(filepath.Dir(file), "..", "..")
}

func TestExportsWorkOnFreshWordPress(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("docker not installed")
	}
	root := repoRoot()
	companion := filepath.Join(root, "internal", "adapters", "targets", "wordpress", "companion", "studiora")

	cases := []struct {
		kind    project.Kind
		starter string
		install string // what verify.sh installs
		expect  string // must appear on the front page
		// style, if set, adds S1 styles to the design and returns more
		// strings the front page must contain.
		style func(d *design.Document) []string
		// assets are uploaded into the project before style runs.
		assets map[string][]byte
		// label names the subtest after kind/starter.
		label string
	}{
		{project.KindSite, "blank", "theme", "wp-block-site-title", nil, nil, ""},
		{project.KindTheme, "simple", "theme", `href="/about/"`, nil, nil, ""},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", styleHeader, nil, "styled"},
		{project.KindTheme, "blank", "theme", "wp-block-site-title", assetHeader, map[string][]byte{"logo.png": png, "paper.png": png}, "assets"},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", layoutPage, nil, "layout"},
		{project.KindTheme, "simple", "theme", "wp-block-site-title", siteSettings,
			map[string][]byte{"icon.png": png, "paper.png": png, "preview.png": png, "depth.webm": regionprobe.VideoBytes()}, "site-settings"},
		// The gallery starters (R14) with the assets they ship.
		{project.KindTheme, "agency", "theme", "wp-block-site-title", nil, nil, ""},
		{project.KindTheme, "portfolio", "theme", "studiora-slideshow.js", nil, nil, ""},
		{project.KindTheme, "restaurant", "theme", "/assets/juniper-mark.svg", nil, nil, ""},
		{project.KindPlugin, "wp-block-plugin", "plugin", "", nil, nil, ""},
	}
	for _, c := range cases {
		name := string(c.kind) + "/" + c.starter
		if c.label != "" {
			name += "/" + c.label
		}
		t.Run(name, func(t *testing.T) {
			ctx := context.Background()
			reg := registry.New().Add(wordpress.Target{}, nil).Add(html.Target{}, nil)
			store := &fsstore.Store{}
			ps := &projects.Service{
				Store: store, Recents: &recents.File{Path: filepath.Join(t.TempDir(), "r.json")},
				Starters: starters.New(embedded.Designs, embedded.Plugins), Targets: reg, Clock: clock{}, IDs: ids{},
			}
			sum, err := ps.Create(ctx, projects.CreateRequest{
				Kind: c.kind, Name: "Fresh " + string(c.kind), Target: wordpress.ID, StarterID: c.starter, ParentDir: t.TempDir(),
			})
			if err != nil {
				t.Fatal(err)
			}
			ss := &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}}
			expects := []string{c.expect}
			for _, name := range slices.Sorted(maps.Keys(c.assets)) {
				if _, err := ss.AddAsset(ctx, sum.Dir, name, c.assets[name]); err != nil {
					t.Fatal(err)
				}
			}
			if c.style != nil {
				ws, err := ss.Load(ctx, sum.Dir)
				if err != nil {
					t.Fatal(err)
				}
				d := *ws.Design
				expects = append(expects, c.style(&d)...)
				if _, err := ss.SaveDesign(ctx, sum.Dir, d); err != nil {
					t.Fatal(err)
				}
			}
			res, err := ss.ExportAs(ctx, sum.Dir, wordpress.ID)
			if err != nil {
				t.Fatal(err)
			}
			if len(res.Artifacts) != 1 {
				t.Fatalf("artifacts = %+v", res.Artifacts)
			}
			args := append([]string{c.install, res.Artifacts[0].Path, companion}, expects...)
			cmd := exec.CommandContext(ctx, filepath.Join(root, "tests", "fresh", "verify.sh"), args...)
			if c.label == "site-settings" {
				checkThemeScreenshot(t, res.Artifacts[0].Path)
				cmd.Env = append(os.Environ(), "STUDIORA_FRESH_SITE_SETTINGS=1")
			} else {
				cmd.Env = append(os.Environ(), "STUDIORA_FRESH_SITE_SETTINGS=0")
			}
			cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
			if err := cmd.Run(); err != nil {
				t.Fatalf("fresh WordPress verification failed: %v", err)
			}
		})
	}
}

// styleHeader gives the header's first node box styles and a tablet
// override; a stock WordPress must serve the class on the block and the
// rule from theme.json styles.css, with no plugin.
func styleHeader(d *design.Document) []string {
	d.Tokens.Spacing = []design.Size{{Slug: "roomy", Name: "Roomy", Value: "2.5rem"}}
	n := &d.Parts[0].Nodes[0]
	if n.Props == nil {
		n.Props = map[string]string{}
	}
	n.Props["padding"] = "roomy"
	n.Props["padding@tablet"] = "3rem"
	cls := stylecss.Class(*n)
	// S2: a sticky header with tagline, social links and a copyright line.
	d.Meta.Description = "Fresh from the oven"
	d.Parts[0].Sticky = true
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeSiteTagline},
		design.Node{Type: design.NodeSocialLinks, Children: []design.Node{
			{Type: design.NodeSocialLink, Props: map[string]string{"service": "mastodon", "url": "https://mastodon.social/@fresh"}},
		}},
		design.Node{Type: design.NodeCopyright, Props: map[string]string{"holder": "Fresh Bakers"}},
		// S3: content elements and rich text.
		design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Hot bread daily", "rich": "Hot <strong>bread</strong> daily"}},
		design.Node{Type: design.NodeList, Children: []design.Node{{Type: design.NodeListItem, Props: map[string]string{"text": "Rye"}}}},
		design.Node{Type: design.NodeQuote, Props: map[string]string{"text": "Best loaf", "cite": "Ann"}},
		design.Node{Type: design.NodeSeparator},
		design.Node{Type: design.NodeIcon, Props: map[string]string{"name": "leaf", "label": "Organic"}},
		design.Node{Type: design.NodeTable, Props: map[string]string{"header": "true"}, Children: []design.Node{
			{Type: design.NodeTableRow, Children: []design.Node{{Type: design.NodeTableCell, Props: map[string]string{"text": "Loaf"}}}},
		}},
	)
	return []string{
		`<p class="site-tagline`, "Fresh from the oven</p>",
		"wp-block-social-links", `href="https://mastodon.social/@fresh"`,
		`<p class="copyright`, "Fresh Bakers</p>", "is-position-sticky",
		"Hot <strong>bread</strong> daily", `class="wp-block-list"`, "<cite>Ann</cite>", "wp-block-separator",
		`aria-label="Organic"`, "<th>Loaf</th>",
		cls,
		"--wp--preset--spacing--roomy: 2.5rem",
		":root ." + cls + " { padding: var(--wp--preset--spacing--roomy); }",
		":root ." + cls + " { padding: 3rem; }",
	}
}

// png is a valid 2×2 image, so the project accepts it as an upload.
var png, _ = base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=")

// assetHeader puts an uploaded logo in the header and an uploaded image
// behind the page: the theme must ship both and point at them wherever
// WordPress is installed (ADR 0014).
func assetHeader(d *design.Document) []string {
	d.Tokens.Body = map[string]string{"backgroundImage": "assets/paper.png"}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes,
		design.Node{Type: design.NodeSiteLogo, Props: map[string]string{"src": "assets/logo.png", "alt": "Fresh logo"}})
	return []string{"/assets/logo.png", `alt="Fresh logo"`, "studiora-assets.css"}
}

// layoutPage adds the S4 layout nodes: a fading slideshow in the header, and
// a left sidebar on every template holding a widget area, plus the R2
// back-to-top button. A stock WordPress
// must render the slides, load the slideshow script, place the sidebar and
// show the area's default content from its template part.
func layoutPage(d *design.Document) []string {
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{
		Type: design.NodeSlideshow, Props: map[string]string{"transition": "fade"},
		Children: []design.Node{
			{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Warm rolls"}}}},
			{Type: design.NodeSlide, Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Sourdough"}}}},
		},
	})
	d.Parts = append(d.Parts, design.Part{ID: "sidebar", Name: "Sidebar", Area: design.AreaSidebar, Nodes: []design.Node{{
		Type: design.NodeArea, Props: map[string]string{"name": "hours", "label": "Opening hours"},
		Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Open 8 to 18"}}},
	}}})
	for i := range d.Templates {
		d.Templates[i].Sidebar = &design.TemplateSidebar{Part: "sidebar", Side: "left", Width: "18rem"}
	}
	// R2: the back-to-top button, printed by the theme's functions.php.
	d.Tokens.ScrollToTop = true
	return []string{
		`<a class="to-top" href="#" aria-label="Back to top">`, ":root .to-top { position: fixed;",
		"studiora-slideshow has-fade", "Warm rolls", "Sourdough", "studiora-slideshow.js",
		"with-sidebar sidebar-left", "flex-basis:18rem", "Open 8 to 18",
	}
}

// siteSettings exercises the theme's own hooks without the companion plugin.
func siteSettings(d *design.Document) []string {
	d.Site = &design.Site{
		Icon: "assets/icon.png", Thumbnail: "assets/preview.png",
		CustomCSS: ":root { --fresh-settings: ready; }", CustomJS: "document.documentElement.dataset.freshSettings = 'ready';",
	}
	d.Tokens.Body = map[string]string{
		"backgroundImage": "assets/paper.png", "backgroundAttachment": "fixed", "backgroundVideo": "assets/depth.webm",
	}
	header := &d.Parts[0]
	header.Sticky, header.Overlay = true, true
	node := &header.Nodes[0]
	if node.Props == nil {
		node.Props = map[string]string{}
	}
	node.Props["backgroundVideo"] = "assets/depth.webm"
	node.Props["gradientFrom"] = d.Tokens.Base.Text
	node.Props["gradientTo"] = d.Tokens.Base.Background
	node.Props["texture"] = "dots"
	return []string{
		"studiora-header-overlay", "is-position-sticky", "studiora-assets.css", "studiora-custom.css", "studiora-custom.js",
		"/assets/icon.png", "/assets/depth.webm",
	}
}

func checkThemeScreenshot(t *testing.T, file string) {
	t.Helper()
	z, err := zip.OpenReader(file)
	if err != nil {
		t.Fatal(err)
	}
	defer z.Close()
	for _, entry := range z.File {
		if strings.Count(entry.Name, "/") != 1 || !strings.HasSuffix(entry.Name, "/screenshot.png") {
			continue
		}
		r, err := entry.Open()
		if err != nil {
			t.Fatal(err)
		}
		defer r.Close()
		image, err := io.ReadAll(r)
		if err != nil {
			t.Fatal(err)
		}
		if !bytes.Equal(image, png) {
			t.Fatal("exported screenshot.png differs from the uploaded PNG")
		}
		return
	}
	t.Fatal("theme archive is missing its root screenshot.png")
}
