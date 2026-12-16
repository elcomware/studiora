//go:build e2e

package e2e

import (
	"context"
	"encoding/base64"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"studiora/internal/application/projects"
	"studiora/internal/bootstrap"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// TestRealWordPressThemeImageDimensions complements the stock Docker gate
// with an opt-in check in the actual, isolated Node/Playground runtime.
func TestRealWordPressThemeImageDimensions(t *testing.T) {
	if os.Getenv("STUDIORA_REAL_WORDPRESS_IMAGE") != "1" {
		t.Skip("opt in to a real local WordPress preview")
	}
	tmp := t.TempDir()
	config := bootstrap.Paths{Config: filepath.Join(tmp, "config"), Cache: filepath.Join(tmp, "cache")}
	ui := &fakeUI{parent: tmp}
	svc, err := bootstrap.Build(config, ui, ui)
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()
	c, cancel := context.WithTimeout(t.Context(), 3*time.Minute)
	defer cancel()
	p, err := svc.API.Create(c, projects.CreateRequest{
		Name: "WordPress responsive proof", ParentDir: tmp, Kind: project.KindSite, Target: "wordpress", StarterID: "simple",
	})
	if err != nil {
		t.Fatal(err)
	}
	png, err := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.API.AddAsset(c, p.Dir, "theme-image.png", png); err != nil {
		t.Fatal(err)
	}
	ws, err := svc.API.LoadWorkspace(c, p.Dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *ws.Design
	for i := range d.Parts {
		if d.Parts[i].Area == design.AreaHeader {
			d.Parts[i].Nodes = append(d.Parts[i].Nodes, design.Node{Type: design.NodeImage,
				Props: map[string]string{"src": "assets/theme-image.png", "alt": "Stock theme ratio proof"}})
		}
	}
	saved, err := svc.API.SaveDesign(c, p.Dir, d)
	if err != nil || !saved.Saved {
		t.Fatalf("save runtime fixture: %v, %v", saved.Issues, err)
	}
	preview, err := svc.API.StartLive(c, p.Dir)
	if err != nil || preview.State != ports.SiteRunning {
		t.Fatalf("real WordPress start: %+v, %v", preview, err)
	}
	client := http.Client{Timeout: 15 * time.Second, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) > 3 || req.URL.Host != via[0].URL.Host || req.URL.Scheme != via[0].URL.Scheme {
			return http.ErrUseLastResponse
		}
		req.Header.Set("Cookie", "playground_auto_login_already_happened=1")
		return nil
	}}
	req, err := http.NewRequestWithContext(c, http.MethodGet, preview.URL, nil)
	if err != nil {
		t.Fatal(err)
	}
	// Check the guest page, not Playground's browser auto-login redirect.
	req.Header.Set("Cookie", "playground_auto_login_already_happened=1")
	response, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	raw, err := io.ReadAll(io.LimitReader(response.Body, 2<<20))
	_ = response.Body.Close()
	if err != nil || response.StatusCode != http.StatusOK {
		t.Fatalf("get live output: %d, %v", response.StatusCode, err)
	}
	tag := string(regexp.MustCompile(`<img[^>]*alt="Stock theme ratio proof"[^>]*>`).Find(raw))
	if !strings.Contains(tag, `width="2"`) || !strings.Contains(tag, `height="2"`) ||
		!strings.Contains(tag, `decoding="async"`) || strings.Contains(tag, "studiora-images/") {
		t.Fatalf("image attributes were not applied to the stock block on the real site: %q", tag)
	}
	t.Logf("real WordPress core/image: %s", tag)
	if err := svc.API.StopLive(c, p.Dir); err != nil {
		t.Fatal(err)
	}
}
