package bootstrap

import (
	"archive/zip"
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/adapters/fsstore"
	"studiora/internal/application/projects"
	"studiora/internal/domain/project"
)

type nopUI struct{}

func (nopUI) OpenBrowser(string) error            { return nil }
func (nopUI) ChooseFolder(string) (string, error) { return "", nil }

func TestBuildWiresServicesAndExtractsCompanion(t *testing.T) {
	root := t.TempDir()
	svc, err := Build(Paths{Config: filepath.Join(root, "cfg"), Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	if !strings.HasPrefix(svc.CompanionDir, filepath.Join(root, "cache", "plugins")) {
		t.Fatalf("companion dir %s", svc.CompanionDir)
	}
	if _, err := os.Stat(filepath.Join(svc.CompanionDir, "studiora.php")); err != nil {
		t.Fatal("companion entry file not extracted")
	}
	ids := map[string]bool{}
	for _, info := range svc.API.Targets() {
		ids[info.ID] = true
	}
	for _, want := range []string{"wordpress", "html", "joomla"} {
		if !ids[want] {
			t.Errorf("target %s not registered", want)
		}
	}
	if _, ok := svc.Targets.Runtime("wordpress"); !ok {
		t.Fatal("wordpress runtime not wired")
	}
	if len(svc.API.Starters()) < 3 {
		t.Fatal("starters not wired")
	}
	if list, err := svc.API.Recent(context.Background()); err != nil || len(list) != 0 {
		t.Fatalf("fresh config should have no recents: %v %v", list, err)
	}
	svc.Shutdown() // no sites: must return promptly
	if a, b := (randomIDs{}).New(), (randomIDs{}).New(); a == b || !strings.HasPrefix(a, "p_") {
		t.Fatal("ids must be unique and prefixed")
	}
}

func TestWooCommerceIsExportOnly(t *testing.T) {
	root := t.TempDir()
	ctx := context.Background()
	svc, err := Build(Paths{Config: filepath.Join(root, "cfg"), Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()
	for _, info := range svc.API.Targets() {
		if info.ID == "woocommerce" {
			t.Fatal("export-only WooCommerce was offered as a project home")
		}
	}
	req := projects.CreateRequest{Kind: project.KindSite, Name: "Store fixture", Target: "woocommerce", StarterID: "simple", ParentDir: root}
	if _, err := svc.API.Create(ctx, req); err == nil || !strings.Contains(err.Error(), "export target only") {
		t.Fatalf("expected explicit export-only guard, got %v", err)
	}
	req.Target = "wordpress"
	sum, err := svc.API.Create(ctx, req)
	if err != nil {
		t.Fatal(err)
	}
	result, err := svc.API.ExportAs(ctx, sum.Dir, "woocommerce")
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Artifacts) != 2 || !strings.Contains(result.Artifacts[0].Path, "woocommerce-theme") {
		t.Fatalf("expected WooCommerce theme and content exports, got %+v", result.Artifacts)
	}
}

func TestDrupalExportsThemeAndContentWithoutChangingProjectCMS(t *testing.T) {
	root := t.TempDir()
	ctx := context.Background()
	svc, err := Build(Paths{Config: filepath.Join(root, "cfg"), Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()
	req := projects.CreateRequest{Kind: project.KindSite, Name: "Drupal transfer", Target: "wordpress", StarterID: "simple", ParentDir: root}
	sum, err := svc.API.Create(ctx, req)
	if err != nil {
		t.Fatal(err)
	}
	product, err := svc.API.ExportAs(ctx, sum.Dir, "drupal")
	if err != nil {
		t.Fatal(err)
	}
	if len(product.Artifacts) != 2 || !strings.Contains(product.Artifacts[0].Path, "-drupal-theme-") || !strings.Contains(product.Artifacts[1].Path, "-drupal-content-") {
		t.Fatalf("exported %v, want a Drupal theme and its content", product.Artifacts)
	}
	theme, err := zip.OpenReader(product.Artifacts[0].Path)
	if err != nil {
		t.Fatal(err)
	}
	defer theme.Close()
	info, err := theme.Open("studiora_drupal_transfer/studiora_drupal_transfer.info.yml")
	if err != nil {
		t.Fatalf("theme does not use its native machine name: %v", err)
	}
	_ = info.Close()
	if current, err := svc.API.LoadWorkspace(ctx, sum.Dir); err != nil || current.Manifest.Target != "wordpress" {
		t.Fatalf("Drupal export must not change the home CMS: %v", err)
	}
}

func TestDrupalIsAProjectHomeWithALivePreview(t *testing.T) {
	root := t.TempDir()
	ctx := context.Background()
	svc, err := Build(Paths{Config: filepath.Join(root, "cfg"), Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()
	offered := false
	for _, info := range svc.API.Targets() {
		offered = offered || info.ID == "drupal" && info.Live
	}
	if _, ok := svc.Targets.Runtime("drupal"); !offered || !ok {
		t.Fatalf("offered with a live preview: %v, runtime: %v", offered, ok)
	}
	for _, starter := range svc.API.Starters() {
		if !starter.Serves(project.KindSite, "drupal") {
			continue
		}
		sum, err := svc.API.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Home " + starter.Name, Target: "drupal", StarterID: starter.ID, ParentDir: root})
		if err != nil {
			t.Fatalf("%s: %v", starter.ID, err)
		}
		m, err := (&fsstore.Store{}).Load(ctx, sum.Dir)
		if err != nil || m.Target != "drupal" || m.Pins["drupal"] == "" || m.Pins["php"] == "" {
			t.Fatalf("%s: made %+v (%v)", starter.ID, m, err)
		}
		if product, err := svc.API.ExportAs(ctx, sum.Dir, "drupal"); err != nil || len(product.Artifacts) != 2 {
			t.Fatalf("%s: exported %+v (%v)", starter.ID, product, err)
		}
	}
}

func TestHandlerRoutesPreview(t *testing.T) {
	root := t.TempDir()
	svc, err := Build(Paths{Config: filepath.Join(root, "cfg"), Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	assets := http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("app")) })
	h := svc.Handler(assets)
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/", nil))
	if rec.Body.String() != "app" {
		t.Fatal("assets not served")
	}
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/preview/none/", nil))
	if rec.Code != http.StatusNotFound {
		t.Fatalf("preview of unknown project: %d", rec.Code)
	}
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest("GET", "/starter-preview/simple/", nil))
	if rec.Code != http.StatusOK || rec.Header().Get("Content-Security-Policy") == "" {
		t.Fatalf("starter preview: %d", rec.Code)
	}
}
