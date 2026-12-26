//go:build e2e

// Package e2e runs the real frontend in a real browser engine (Chromium via
// Playwright, in Docker) against the real Go API, wired by bootstrap.Build
// and exposed through internal/presentation/httpbridge. Only the native
// folder dialog is replaced.
//
//	go test -tags e2e -count=1 -v ./tests/e2e/
//
// Requires Docker and Bun.
package e2e

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"encoding/xml"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/backdrop"
	"studiora/internal/adapters/targets/cardfilter"
	"studiora/internal/adapters/targets/choice"
	"studiora/internal/adapters/targets/form"
	"studiora/internal/adapters/targets/photoviewer"
	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/adapters/targets/tabs"
	"studiora/internal/bootstrap"
	"studiora/internal/presentation/httpbridge"
)

// PlaywrightImage must match frontend/package.json's @playwright/test.
const PlaywrightImage = "mcr.microsoft.com/playwright:v1.66.0-noble"

// fakeUI replaces only the native folder dialog (which returns parent).
type fakeUI struct{ parent string }

func (u *fakeUI) OpenBrowser(string) error { return nil }
func (u *fakeUI) ChooseFolder(string) (string, error) {
	return u.parent, nil
}

func run(t *testing.T, dir, name string, args ...string) {
	t.Helper()
	cmd := exec.Command(name, args...)
	cmd.Dir = dir
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		t.Fatalf("%s %v: %v", name, args, err)
	}
}

const strictBrowserSpec = "e2e/perf-budgets.spec.ts"

var defaultBrowserSpecs = []string{"e2e/studio.spec.ts", "e2e/command-finder.spec.ts", "e2e/editor-accessibility.spec.ts", "e2e/french-ribbon.spec.ts", "e2e/save-recovery.spec.ts", "e2e/browser-close-recovery.spec.ts", "e2e/interrupted-recovery.spec.ts", "e2e/conflict-recovery.spec.ts", "e2e/webkit-canvas-input.spec.ts", "e2e/file-backstage.spec.ts", "e2e/ribbon-compact.spec.ts", "e2e/ribbon-geometry.spec.ts", "e2e/ribbon-taxonomy.spec.ts", "e2e/ribbon-controls.spec.ts", "e2e/phosphor-pack.spec.ts", "e2e/live-feedback.spec.ts", "e2e/live-preflight.spec.ts", "e2e/canvas-media.spec.ts", "e2e/media-thumbnails.spec.ts", "e2e/large-canvas.spec.ts", "e2e/responsive-images.spec.ts", "e2e/canvas-grid.spec.ts", "e2e/spreadsheet-paste.spec.ts", "e2e/grid-data-conversion.spec.ts", "e2e/footer-flow.spec.ts", "e2e/content-gutters.spec.ts", "e2e/outer-regions.spec.ts", "e2e/outline-navigation.spec.ts", "e2e/outline-grouping.spec.ts", "e2e/workspace-keyboard.spec.ts", "e2e/container-width.spec.ts", "e2e/canvas-actions.spec.ts", "e2e/move-elements.spec.ts", "e2e/duplicate-row.spec.ts", "e2e/measurements.spec.ts", "e2e/inspector-panel.spec.ts", "e2e/inspector-find.spec.ts", "e2e/element-source.spec.ts", "e2e/element-css.spec.ts", "e2e/website-settings.spec.ts", "e2e/image-caption.spec.ts", "e2e/image-source.spec.ts", "e2e/image-with-text.spec.ts", "e2e/section-library.spec.ts", "e2e/pricing-comparison.spec.ts", "e2e/gallery-layout.spec.ts", "e2e/legacy-gallery-upgrade.spec.ts", "e2e/divider-gallery.spec.ts", "e2e/shared-divider-style.spec.ts", "e2e/grid-picker.spec.ts", "e2e/adaptive-grid.spec.ts", "e2e/grid-span.spec.ts", "e2e/grid-pointer-span.spec.ts", "e2e/grid-follow.spec.ts", "e2e/native-writer-checkpoint.spec.ts", "e2e/faq-mode.spec.ts", "e2e/hero-composition.spec.ts", "e2e/hero-published.spec.ts", "e2e/visitor-list-published.spec.ts", "e2e/visitor-list-authoring.spec.ts", "e2e/expandable-section.spec.ts", "e2e/canvas-writing.spec.ts", "e2e/canvas-copy.spec.ts", "e2e/region-layouts.spec.ts", "e2e/wizard-flow.spec.ts", "e2e/launcher.spec.ts", "e2e/contextual-ribbon.spec.ts", "e2e/hero-patterns.spec.ts", "e2e/template-gallery.spec.ts", "e2e/list-markers.spec.ts", "e2e/list-item-marker.spec.ts", "e2e/feature-list.spec.ts", "e2e/step-list.spec.ts", "e2e/description-list.spec.ts", "e2e/list-columns.spec.ts", "e2e/list-inline.spec.ts", "e2e/list-paste.spec.ts", "e2e/list-sort.spec.ts", "e2e/list-nudge.spec.ts", "e2e/nested-list.spec.ts", "e2e/row-shrink.spec.ts", "e2e/chosen-column-removal.spec.ts", "e2e/adjacent-column.spec.ts", "e2e/adjacent-row.spec.ts", "e2e/column-pair-resize.spec.ts", "e2e/numeric-row-count.spec.ts", "e2e/page-menu.spec.ts", "e2e/page-copies.spec.ts", "e2e/page-languages.spec.ts", "e2e/add-on-panel.spec.ts", "e2e/paid-designs.spec.ts", "e2e/paid-starters.spec.ts", "e2e/paid-tools.spec.ts", "e2e/studio-history.spec.ts", "e2e/outline-types.spec.ts", "e2e/card-filter.spec.ts", "e2e/photo-viewer.spec.ts", "e2e/tabs.spec.ts", "e2e/choice.spec.ts", "e2e/form.spec.ts", "e2e/background-choice.spec.ts", "e2e/paste-after.spec.ts", "e2e/page-layout-settings.spec.ts", "e2e/menu-section-links.spec.ts", "e2e/menu-workspace.spec.ts", "e2e/label-icon.spec.ts", "e2e/resource-menu.spec.ts", "e2e/download-list.spec.ts", "e2e/download-pdf.spec.ts", "e2e/published-pages-list.spec.ts", "e2e/rich-list-item.spec.ts", "e2e/studio-polish.spec.ts", "e2e/authoring-controls.spec.ts", "e2e/window-bar.spec.ts"}

// Use a fail-closed inventory rather than silently ignoring new scenarios.
// Strict budgets have a separate one-worker run; the server suite owns its
// native Wails fixture; look captures are invoked explicitly for visual review.
func TestBrowserSpecRegistration(t *testing.T) {
	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("cannot locate the frontend browser specs")
	}
	frontend := filepath.Join(filepath.Dir(file), "..", "..", "frontend")
	registered := make(map[string]bool)
	for _, name := range append(append([]string(nil), defaultBrowserSpecs...),
		strictBrowserSpec, "e2e/server.spec.ts", "e2e/look.spec.ts") {
		if _, exists := registered[name]; exists {
			t.Errorf("browser spec registered more than once: %s", name)
		}
		registered[name] = false
	}
	err := filepath.WalkDir(filepath.Join(frontend, "e2e"), func(path string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() || !strings.HasSuffix(entry.Name(), ".spec.ts") {
			return err
		}
		name, err := filepath.Rel(frontend, path)
		if err != nil {
			return err
		}
		name = filepath.ToSlash(name)
		if _, known := registered[name]; !known {
			t.Errorf("browser spec is not registered in a test suite: %s", name)
		}
		registered[name] = true
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	for name, exists := range registered {
		if !exists {
			t.Errorf("registered browser spec does not exist: %s", name)
		}
	}
}

func TestStudioInBrowser(t *testing.T) {
	localChromium := os.Getenv("STUDIORA_E2E_CHROMIUM")
	if _, err := exec.LookPath("docker"); err != nil && localChromium == "" {
		t.Skip("docker not installed")
	}
	_, file, _, _ := runtime.Caller(0)
	root := filepath.Join(filepath.Dir(file), "..", "..")
	frontend := filepath.Join(root, "frontend")
	run(t, frontend, "bun", "install")
	run(t, frontend, "bun", "--bun", "run", "build:e2e")

	tmp := t.TempDir()
	parent := filepath.Join(tmp, "projects")
	os.MkdirAll(parent, 0o755)
	ui := &fakeUI{parent: parent}
	svc, err := bootstrap.Build(bootstrap.Paths{Config: filepath.Join(tmp, "cfg"), Cache: filepath.Join(tmp, "cache")}, ui, ui)
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()

	gated := &gatedDesignStore{DesignStore: svc.API.Studio.Designs}
	svc.API.Studio.Designs = gated
	mux := http.NewServeMux()
	mux.HandleFunc("/__e2e__/save-gate", gated.control(parent))
	mux.Handle(httpbridge.Prefix, studioTestBridge(svc))
	mux.HandleFunc("/__e2e__/large-canvas", largeCanvasSeed(parent, svc.API))
	mux.HandleFunc(responsivePhotosURL, responsivePhotos(parent, svc.API))
	mux.HandleFunc("/__e2e__/gutters/", serveGutterExport(parent))
	mux.HandleFunc("/__e2e__/about-viewport/", serveStaticFixtureExport(parent, "about-viewport-proof", "/__e2e__/about-viewport", "about", "assets/founder.png", "assets/juniper-mark.svg", "studiora-menu.js"))
	mux.HandleFunc("/__e2e__/grid-export/", serveStaticFixtureExport(parent, "grid-size-fixture", "/__e2e__/grid-export", ""))
	mux.HandleFunc("/__e2e__/column-insert-export/", serveStaticFixtureExport(parent, "contextual-columns", "/__e2e__/column-insert-export", ""))
	mux.HandleFunc("/__e2e__/grid-data-export/", serveStaticFixtureExport(parent, "grid-data-conversion", "/__e2e__/grid-data-export", ""))
	mux.HandleFunc("/__e2e__/spreadsheet-export/", serveStaticFixtureExport(parent, "spreadsheet-cells", "/__e2e__/spreadsheet-export", ""))
	mux.HandleFunc("/__e2e__/layout-guide-export/", serveStaticFixtureExport(parent, "layout-columns", "/__e2e__/layout-guide-export", ""))
	mux.HandleFunc("/__e2e__/column-pair-export/", serveStaticFixtureExport(parent, "resize-a-native-column-pair", "/__e2e__/column-pair-export", ""))
	mux.HandleFunc("/__e2e__/published-controls/", serveStaticFixtureExport(parent, "published-controls", "/__e2e__/published-controls", "", "studiora-slideshow.js"))
	mux.HandleFunc("/__e2e__/canvas-box-resize/", serveStaticFixtureExport(parent, "canvas-box-resize", "/__e2e__/canvas-box-resize", ""))
	mux.HandleFunc("/__e2e__/duplicate-row-export/", serveStaticFixtureExport(parent, "duplicate-authored-rows", "/__e2e__/duplicate-row-export", ""))
	mux.HandleFunc("/__e2e__/native-column-alignment/", serveStaticFixtureExport(parent, "native-column-alignment", "/__e2e__/native-column-alignment", ""))
	mux.HandleFunc("/__e2e__/phone-row-policy/", serveStaticFixtureExport(parent, "phone-row-policy", "/__e2e__/phone-row-policy", ""))
	mux.HandleFunc("/__e2e__/phone-pairs-policy/", serveStaticFixtureExport(parent, "phone-pairs-policy", "/__e2e__/phone-pairs-policy", ""))
	mux.HandleFunc("/__e2e__/phone-scroll-policy/", serveStaticFixtureExport(parent, "phone-scroll-policy", "/__e2e__/phone-scroll-policy", ""))
	mux.HandleFunc("/__e2e__/distribute-column-widths/", serveStaticFixtureExport(parent, "distribute-column-widths", "/__e2e__/distribute-column-widths", ""))
	mux.HandleFunc("/__e2e__/copy-column-width/", serveStaticFixtureExport(parent, "copy-column-width", "/__e2e__/copy-column-width", ""))
	mux.HandleFunc("/__e2e__/column-move-export/", serveStaticFixtureExport(parent, "move-weighted-columns", "/__e2e__/column-move-export", ""))
	mux.HandleFunc("/__e2e__/adjacent-row-export/", serveStaticFixtureExport(parent, "adjacent-rows", "/__e2e__/adjacent-row-export", ""))
	mux.HandleFunc("/__e2e__/grid-gap-export/", serveStaticFixtureExport(parent, "grid-gap-fixture", "/__e2e__/grid-gap-export", ""))
	mux.HandleFunc("/__e2e__/paste-list/", serveStaticFixtureExport(parent, "paste-native-lists", "/__e2e__/paste-list", ""))
	mux.HandleFunc("/__e2e__/inline-list/", serveStaticFixtureExport(parent, "inline-list-separators", "/__e2e__/inline-list", ""))
	mux.HandleFunc("/__e2e__/list-columns/", serveStaticFixtureExport(parent, "balanced-native-lists", "/__e2e__/list-columns", ""))
	mux.HandleFunc("/__e2e__/rtl-list/", serveStaticFixtureExport(parent, "rtl-native-list", "/__e2e__/rtl-list", ""))
	mux.HandleFunc("/__e2e__/step-width/", serveStaticFixtureExport(parent, "step-width-proof", "/__e2e__/step-width", ""))
	mux.HandleFunc("/__e2e__/back-to-top/", serveStaticFixtureExport(parent, "back-to-top-appearance", "/__e2e__/back-to-top", ""))
	mux.HandleFunc("/__e2e__/site-scrollbar/", serveStaticFixtureExport(parent, "website-scrollbar", "/__e2e__/site-scrollbar", ""))
	mux.HandleFunc("/__e2e__/horizontal-steps/", serveStaticFixtureExport(parent, "horizontal-steps-choice", "/__e2e__/horizontal-steps", ""))
	mux.HandleFunc("/__e2e__/cta-media-retention/", serveStaticFixtureExport(parent, "cta-media-retention", "/__e2e__/cta-media-retention", "", "assets/studio-window.png"))
	mux.HandleFunc("/__e2e__/cta-media-retention/about/", serveStaticFixtureExport(parent, "cta-media-retention", "/__e2e__/cta-media-retention", "about"))
	mux.HandleFunc("/__e2e__/connected-steps/", serveStaticFixtureExport(parent, "connected-steps-section", "/__e2e__/connected-steps", ""))
	mux.HandleFunc("/__e2e__/converted-list/", serveStaticFixtureExport(parent, "selected-list-conversion-proof", "/__e2e__/converted-list", ""))
	mux.HandleFunc("/__e2e__/sorted-list/", serveStaticFixtureExport(parent, "native-list-order-proof", "/__e2e__/sorted-list", ""))
	mux.HandleFunc("/__e2e__/nudged-list/", serveStaticFixtureExport(parent, "native-list-nudge", "/__e2e__/nudged-list", ""))
	mux.HandleFunc("/__e2e__/floating-rail/", serveStaticFixtureExport(parent, "floating-links-proof", "/__e2e__/floating-rail", ""))
	mux.HandleFunc("/__e2e__/floating-rail/about/", serveStaticFixtureExport(parent, "floating-links-proof", "/__e2e__/floating-rail", "about"))
	mux.HandleFunc("/__e2e__/resource-menu/", serveStaticFixtureExport(parent, "resource-menu-proof", "/__e2e__/resource-menu", ""))
	mux.HandleFunc("/__e2e__/download-list/", serveStaticFixtureExport(parent, "download-list-proof", "/__e2e__/download-list", "", "downloads/school-map.png", "downloads/private-proof.png"))
	mux.HandleFunc("/__e2e__/download-pdf/", serveStaticFixtureExport(parent, "pdf-download-proof", "/__e2e__/download-pdf", "", "downloads/guide.pdf", "downloads/unselected.pdf"))
	mux.HandleFunc("/__e2e__/rtl-editorial-edge/", serveStaticFixtureExport(parent, "rtl-editorial-edge", "/__e2e__/rtl-editorial-edge", ""))
	mux.HandleFunc("/__e2e__/hero-parity/", serveStaticFixtureExport(parent, "hero-parity", "/__e2e__/hero-parity", "about"))
	mux.HandleFunc("/__e2e__/context-insert/", serveStaticFixtureExport(parent, "context-destinations", "/__e2e__/context-insert", ""))
	mux.HandleFunc("/__e2e__/fill-an-empty-box/", serveStaticFixtureExport(parent, "fill-an-empty-box", "/__e2e__/fill-an-empty-box", ""))
	mux.HandleFunc("/__e2e__/outline-grouping-proof/", serveStaticFixtureExport(parent, "outline-grouping-proof", "/__e2e__/outline-grouping-proof", ""))
	mux.HandleFunc("/__e2e__/exact-section-gap/", serveStaticFixtureExport(parent, "exact-section-gap", "/__e2e__/exact-section-gap", ""))
	mux.HandleFunc("/__e2e__/exact-section-gap-host/", serveStaticFixtureExport(parent, "exact-section-gap-host", "/__e2e__/exact-section-gap-host", ""))
	mux.HandleFunc("/__e2e__/saved-gap-fixture/", serveStaticFixtureExport(parent, "saved-gap-fixture", "/__e2e__/saved-gap-fixture", ""))
	mux.HandleFunc("/__e2e__/hero-runtime/", serveHeroRuntime(t, false))
	mux.HandleFunc("/__e2e__/slideshow-nav/", serveHeroRuntime(t, true))
	// The browser may run in a container that sees only the frontend folder.
	mux.HandleFunc("/__e2e__/card-filter.js", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, cardfilter.JS) })
	mux.HandleFunc("/__e2e__/photo-viewer.js", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, photoviewer.JS) })
	mux.HandleFunc("/__e2e__/photo-viewer.css", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, photoviewer.CSS) })
	mux.HandleFunc("/__e2e__/choice.js", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, choice.JS) })
	mux.HandleFunc("/__e2e__/choice.css", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, choice.CSS("#111", "#fff"))
	})
	mux.HandleFunc("/__e2e__/form.js", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, form.JS) })
	mux.HandleFunc("/__e2e__/tabs.js", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, tabs.JS) })
	mux.HandleFunc("/__e2e__/background.js", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, backdrop.JS) })
	mux.HandleFunc("/__e2e__/background.css", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, stylecss.BackgroundVideoCSS+backdrop.CSS)
	})
	mux.HandleFunc("/__e2e__/tabs.css", func(w http.ResponseWriter, _ *http.Request) {
		_, _ = io.WriteString(w, tabs.CSS("1.5rem", "#111", "#fff"))
	})
	mux.HandleFunc("/__e2e__/card-filter.css", func(w http.ResponseWriter, _ *http.Request) { _, _ = io.WriteString(w, cardfilter.CSS) })
	mux.HandleFunc("/__e2e__/visitor-list-runtime/", serveVisitorListRuntime(t))
	mux.HandleFunc("/__e2e__/shape-divider/", serveShapeDivider(t))
	mux.HandleFunc("/__e2e__/divider-center-export/", serveStaticFixtureExport(parent, "divider-center-art", "/__e2e__/divider-center-export", "", "assets/brand-mark.png"))
	mux.HandleFunc("/__e2e__/fade-rule-export/", serveStaticFixtureExport(parent, "fade-rule-thickness", "/__e2e__/fade-rule-export", ""))
	mux.HandleFunc("/__e2e__/fixed-divider-export/", serveStaticFixtureExport(parent, "fixed-divider-colour", "/__e2e__/fixed-divider-export", ""))
	mux.HandleFunc("/__e2e__/shared-pattern-density/", serveStaticFixtureExport(parent, "shared-pattern-density", "/__e2e__/shared-pattern-density", ""))
	mux.HandleFunc("/__e2e__/shared-divider-export/", serveStaticFixtureExport(parent, "shared-editorial-rules", "/__e2e__/shared-divider-export", ""))
	mux.HandleFunc("/__e2e__/gallery-export/", serveGalleryArchive(parent))
	mux.HandleFunc("/__e2e__/menu-art/", serveMenuArtworkExport(parent))
	mux.Handle("/", svc.Handler(http.FileServer(http.Dir(filepath.Join(frontend, "dist-e2e")))))
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: mux}
	go srv.Serve(ln)
	defer srv.Close()
	base := "http://" + ln.Addr().String()

	spec := os.Getenv("STUDIORA_E2E_SPEC")
	specs := defaultBrowserSpecs
	if spec != "" {
		specs = []string{spec}
	}
	runBrowser := func(t *testing.T, files []string, strict bool) {
		args := []string{"test"}
		if strict {
			args = append(args, "--workers=1")
			t.Setenv("STUDIORA_STRICT_PERF", "1")
		}
		args = append(args, files...)
		if localChromium != "" {
			t.Setenv("BASE_URL", base)
			t.Setenv("CI", "1")
			t.Setenv("PW_OUTPUT_DIR", "test-results/e2e")
			run(t, frontend, "bun", append([]string{"x", "playwright"}, args...)...)
			return
		}
		dockerArgs := []string{"run", "--rm", "--network", "host", "--ipc", "host",
			"--user", userSpec(), "-e", "HOME=/tmp", "-e", "BASE_URL=" + base, "-e", "CI=1", "-e", "PW_OUTPUT_DIR=test-results/e2e",
			"-e", "STUDIORA_STRICT_PERF",
			"-v", frontend + ":/work", "-w", "/work", PlaywrightImage, "npx", "playwright"}
		run(t, root, "docker", append(dockerArgs, args...)...)
	}
	runBrowser(t, specs, spec == strictBrowserSpec && os.Getenv("STUDIORA_STRICT_PERF") == "1")
	if spec == "" {
		t.Run("strict_browser_performance", func(t *testing.T) {
			runBrowser(t, []string{strictBrowserSpec}, true)
		})
	}

	if spec == "" || spec == "e2e/phosphor-pack.spec.ts" {
		assertPhosphorPackExports(t, parent, filepath.Join(frontend, "e2e", "fixtures", "phosphor-pack"))
	}
	if spec == "" || spec == "e2e/menu-workspace.spec.ts" {
		assertMenuArtworkExport(t, parent)
	}
	if matched, _ := regexp.MatchString(spec, "e2e/hero-composition.spec.ts"); matched {
		assertRetainedHeroExports(t, parent)
	}
	if matched, _ := regexp.MatchString(spec, "e2e/hero-patterns.spec.ts"); matched {
		assertCinematicHeroExports(t, parent)
	}
	if spec == "" || spec == "e2e/section-library.spec.ts" {
		t.Run("CTA keeps its native blocks and exact media bytes in both archives", func(t *testing.T) {
			assertRetainedCTAExports(t, parent)
		})
		t.Run("wordpress content keeps the connected Steps as editable native blocks", func(t *testing.T) {
			assertConnectedStepsWordPressContent(t, parent)
		})
	}
	// Alternate specs use the same entry point but do not own these files.
	if spec != "" && spec != "e2e/studio.spec.ts" {
		return
	}

	// The browser's edits and exports landed on disk.
	project := filepath.Join(parent, "e2e-bakery")
	raw, err := os.ReadFile(filepath.Join(project, "design", "site.json"))
	if err != nil {
		t.Fatal(err)
	}
	var doc struct{ Revision int }
	json.Unmarshal(raw, &doc)
	if !strings.Contains(string(raw), "Fresh bread, every morning") || strings.Contains(string(raw), "Opening hours") || doc.Revision < 4 {
		t.Fatalf("design on disk (revision %d) does not hold the browser's edits", doc.Revision)
	}
	for _, name := range []string{"e2e-bakery-html-site-0.1.0.zip", "e2e-bakery-wordpress-theme-0.1.0.zip"} {
		zr, err := zip.OpenReader(filepath.Join(project, "exports", name))
		if err != nil {
			t.Fatalf("%s: %v", name, err)
		}
		found := false
		for _, f := range zr.File {
			if strings.HasPrefix(f.Name, "e2e-bakery/") {
				found = true
			}
		}
		zr.Close()
		if !found {
			t.Fatalf("%s has no e2e-bakery/ root", name)
		}
	}
	t.Log("design edits and both exports are on disk")
}

func userSpec() string {
	return strings.TrimSpace(itoa(os.Getuid()) + ":" + itoa(os.Getgid()))
}

func itoa(n int) string {
	b, _ := json.Marshal(n)
	return string(b)
}

func assertPhosphorPackExports(t *testing.T, parent, fixture string) {
	t.Helper()
	read := func(name string) []byte {
		t.Helper()
		body, err := os.ReadFile(filepath.Join(fixture, name))
		if err != nil {
			t.Fatal(err)
		}
		return body
	}
	notice := bytes.Join([][]byte{[]byte("<!-- Phosphor Icons Core 2.1.1 (regular): https://github.com/phosphor-icons/core\n"), read("LICENSE"), []byte("\n-->\n")}, nil)
	const project = "phosphor-pack-proof"
	for _, kind := range []string{"html-site", "wordpress-theme"} {
		t.Run(kind+" retains Phosphor artwork and notice", func(t *testing.T) {
			zr, err := zip.OpenReader(filepath.Join(parent, project, "exports", project+"-"+kind+"-0.1.0.zip"))
			if err != nil {
				t.Fatal(err)
			}
			defer zr.Close()
			for _, icon := range []string{"anchor", "compass"} {
				name := project + "/assets/icon-phosphor-regular-" + icon + ".svg"
				r, err := zr.Open(name)
				if err != nil {
					t.Fatal(err)
				}
				body, err := io.ReadAll(r)
				r.Close()
				if err != nil {
					t.Fatal(err)
				}
				if !bytes.Equal(body, bytes.Join([][]byte{notice, read(icon + ".svg")}, nil)) {
					t.Fatalf("%s does not preserve both license notice and original SVG", name)
				}
			}
		})
	}
}

func assertMenuArtworkExport(t *testing.T, parent string) {
	t.Helper()
	const project = "menu-artwork-proof"
	zr, err := zip.OpenReader(filepath.Join(parent, project, "exports", project+"-html-site-0.1.0.zip"))
	if err != nil {
		t.Fatal(err)
	}
	defer zr.Close()
	image, err := zr.Open(project + "/assets/panel-art.png")
	if err != nil {
		t.Fatal(err)
	}
	image.Close()
	page, err := zr.Open(project + "/index.html")
	if err != nil {
		t.Fatal(err)
	}
	defer page.Close()
	body, err := io.ReadAll(page)
	if err != nil {
		t.Fatal(err)
	}
	for _, want := range []string{`<span class="menu-item-icon" aria-hidden="true"><svg`,
		`class="studiora-mega-art" aria-hidden="true"><img src="assets/panel-art.png" alt=""`, ">Services</a>"} {
		if !strings.Contains(string(body), want) {
			t.Errorf("Static HTML export lost %q", want)
		}
	}
}

func heroArtifacts(t *testing.T, parent, project string) func(string, string) []byte {
	t.Helper()
	return func(glob, entry string) []byte {
		t.Helper()
		paths, err := filepath.Glob(filepath.Join(parent, project, "exports", project+"-"+glob))
		if err != nil || len(paths) != 1 {
			t.Fatalf("expected one %s artifact from the browser, found %v: %v", glob, paths, err)
		}
		z, err := zip.OpenReader(paths[0])
		if err != nil {
			t.Fatal(err)
		}
		defer z.Close()
		f, err := z.Open(entry)
		if err != nil {
			t.Fatal(err)
		}
		defer f.Close()
		out, err := io.ReadAll(f)
		if err != nil {
			t.Fatal(err)
		}
		return out
	}
}

func assertRetainedHeroExports(t *testing.T, parent string) {
	t.Helper()
	const project = "custom-hero-retention"
	artifact := heroArtifacts(t, parent, project)
	first, second := "We serve the university workshops", "Bring your own print samples"
	html := string(artifact("html-site-*.zip", project+"/index.html"))
	for _, line := range []string{first, second} {
		if strings.Count(html, line) != 1 {
			t.Fatalf("static export did not retain %q exactly once", line)
		}
	}
	var feed struct {
		Items []struct {
			Content string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
		} `xml:"channel>item"`
	}
	if err := xml.Unmarshal(artifact("wordpress-content-*.zip", project+"-content/content.xml"), &feed); err != nil {
		t.Fatal(err)
	}
	body := ""
	for _, item := range feed.Items {
		if strings.Contains(item.Content, first) {
			if body != "" {
				t.Fatal("retained authored text was duplicated across several WXR objects")
			}
			body = item.Content
		}
	}
	if strings.Count(body, first) != 1 || strings.Count(body, second) != 1 ||
		!strings.Contains(body, "<!-- wp:paragraph") || strings.Contains(body, "section-slot-body") {
		t.Fatal("WordPress portable export did not preserve the two authored paragraphs once as editable native blocks")
	}
}

func assertCinematicHeroExports(t *testing.T, parent string) {
	t.Helper()
	const project = "cinematic-badge-and-actions"
	badge := "OPEN PRINT SESSIONS"
	artifact := heroArtifacts(t, parent, project)
	static := string(artifact("html-site-*.zip", project+"/index.html"))
	if strings.Count(static, badge) != 1 || !strings.Contains(static, ">Explore</a>") ||
		!strings.Contains(static, ">Contact</a>") {
		t.Fatal("published static Hero lost the edited badge or one of its two action labels")
	}
	var feed struct {
		Items []struct {
			Content string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
		} `xml:"channel>item"`
	}
	if err := xml.Unmarshal(artifact("wordpress-content-*.zip", project+"-content/content.xml"), &feed); err != nil {
		t.Fatal(err)
	}
	count := 0
	for _, item := range feed.Items {
		if !strings.Contains(item.Content, badge) {
			continue
		}
		count += strings.Count(item.Content, badge)
		for _, want := range []string{"<!-- wp:paragraph", "<!-- wp:button", ">Explore</a>", ">Contact</a>", "/about/", "/contact/"} {
			if !strings.Contains(item.Content, want) {
				t.Errorf("portable WordPress Hero lost editable markup or link %q", want)
			}
		}
	}
	if count != 1 {
		t.Fatalf("expected one edited Hero badge in portable WordPress, got %d", count)
	}
}

func assertRetainedCTAExports(t *testing.T, parent string) {
	t.Helper()
	const project = "cta-media-retention"
	const name = "studio-window.png"
	artifact := heroArtifacts(t, parent, project)
	original, err := os.ReadFile(filepath.Join(parent, project, "design", "assets", name))
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(original, artifact("html-site-*.zip", project+"/assets/"+name)) ||
		!bytes.Equal(original, artifact("wordpress-content-*.zip", project+"-content/media/"+name)) {
		t.Fatal("exact source image bytes did not survive both export archives")
	}
	var feed struct {
		Items []struct {
			Content string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
		} `xml:"channel>item"`
	}
	if err := xml.Unmarshal(artifact("wordpress-content-*.zip", project+"-content/content.xml"), &feed); err != nil {
		t.Fatal(err)
	}
	const title = "Visit the print studio"
	var body string
	for _, item := range feed.Items {
		if strings.Contains(item.Content, title) {
			if body != "" {
				t.Fatal("authored CTA was duplicated across WordPress pages")
			}
			body = item.Content
		}
	}
	for _, text := range []string{title, "The afternoon light through the studio window", ">About the studio</a>"} {
		if strings.Count(body, text) != 1 {
			t.Fatalf("native CTA content lost or duplicated %q", text)
		}
	}
	for _, text := range []string{"<!-- wp:heading", "<!-- wp:image", "<!-- wp:button ", "/media/" + name, "/about/"} {
		if !strings.Contains(body, text) {
			t.Fatalf("native CTA content lost editable markup or destination %q", text)
		}
	}
}

func assertConnectedStepsWordPressContent(t *testing.T, parent string) {
	t.Helper()
	const project = "connected-steps-section"
	artifact := heroArtifacts(t, parent, project)
	var feed struct {
		Items []struct {
			Content string `xml:"http://purl.org/rss/1.0/modules/content/ encoded"`
		} `xml:"channel>item"`
	}
	if err := xml.Unmarshal(artifact("wordpress-content-*.zip", project+"-content/content.xml"), &feed); err != nil {
		t.Fatal(err)
	}
	var body string
	for _, item := range feed.Items {
		if strings.Contains(item.Content, "Share a workshop brief") {
			if body != "" {
				t.Fatal("authored Steps must appear on only one page")
			}
			body = item.Content
		}
	}
	want := []string{`<!-- wp:list {"className":"studiora-steps studiora-steps-circle","ordered":true} -->`, `<ol class="wp-block-list studiora-steps studiora-steps-circle">`}
	for _, text := range want {
		if strings.Count(body, text) != 1 {
			t.Fatalf("connected native list marker missing or duplicated: %s", text)
		}
	}
	for _, text := range []string{"Share a workshop brief", "Item two", "Item three"} {
		if strings.Count(body, "<li>"+text+"</li>") != 1 {
			t.Fatalf("connected Steps did not keep native list item %q once", text)
		}
	}
	if strings.Contains(body, "Item one</li>") {
		t.Fatal("the replaced sample reached the WordPress export")
	}
}
