//go:build e2e

// Package e2e runs the real frontend in a real browser engine (Chromium via
// Playwright, in Docker) against the real Go API, wired by bootstrap.Build
// and exposed through internal/presentation/httpbridge. Only the native
// window and folder dialog are replaced.
//
//	go test -tags e2e -count=1 -v ./tests/e2e/
//
// Requires Docker and Bun.
package e2e

import (
	"archive/zip"
	"encoding/json"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"

	"studiora/internal/bootstrap"
	"studiora/internal/presentation/httpbridge"
)

// PlaywrightImage must match frontend/package.json's @playwright/test.
const PlaywrightImage = "mcr.microsoft.com/playwright:v1.66.0-noble"

type fakeUI struct {
	parent string
	mu     sync.Mutex
	opened string
}

func (u *fakeUI) OpenStudio(_, _, url string) { u.mu.Lock(); u.opened = url; u.mu.Unlock() }
func (u *fakeUI) OpenBrowser(string) error    { return nil }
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

func TestStudioInBrowser(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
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

	mux := http.NewServeMux()
	mux.Handle(httpbridge.Prefix, httpbridge.New(svc.API))
	mux.HandleFunc("/e2e/opened", func(w http.ResponseWriter, _ *http.Request) {
		ui.mu.Lock()
		defer ui.mu.Unlock()
		w.Write([]byte(ui.opened))
	})
	mux.Handle("/", svc.Handler(http.FileServer(http.Dir(filepath.Join(frontend, "dist-e2e")))))
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	srv := &http.Server{Handler: mux}
	go srv.Serve(ln)
	defer srv.Close()
	base := "http://" + ln.Addr().String()

	args := []string{"run", "--rm", "--network", "host", "--ipc", "host",
		"--user", userSpec(), "-e", "HOME=/tmp", "-e", "BASE_URL=" + base, "-e", "CI=1",
		"-v", frontend + ":/work", "-w", "/work", PlaywrightImage, "npx", "playwright", "test"}
	run(t, root, "docker", args...)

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
