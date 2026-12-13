//go:build server_e2e

// Package server runs the real app binary in Wails server mode (the browser
// shell) and drives the whole M1 path in Chromium (Playwright in Docker):
// real Wails runtime and bindings, a real live WordPress (Playground), real
// exports. Then it quits the app and checks no live site is left running.
//
//	go test -tags server_e2e -count=1 -timeout 20m -v ./tests/server/
//
// Requires Docker and Bun; network on the first live boot.
package server

import (
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"testing"
	"time"
)

// PlaywrightImage must match frontend/package.json's @playwright/test.
const PlaywrightImage = "mcr.microsoft.com/playwright:v1.66.0-noble"

func run(t *testing.T, dir string, env []string, name string, args ...string) {
	t.Helper()
	cmd := exec.Command(name, args...)
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), env...)
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		t.Fatalf("%s %v: %v", name, args, err)
	}
}

func freePort(t *testing.T) int {
	l, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer l.Close()
	return l.Addr().(*net.TCPAddr).Port
}

// containers lists running containers that mount a folder under root, so
// live sites from other checks running at the same time are not counted.
func containers(t *testing.T, root string) string {
	ids, err := exec.Command("docker", "ps", "-q").Output()
	if err != nil {
		t.Fatal(err)
	}
	var mine []string
	for _, id := range strings.Fields(string(ids)) {
		out, err := exec.Command("docker", "inspect", "--format", "{{.Name}} {{range .Mounts}}{{.Source}} {{end}}", id).Output()
		if err != nil {
			continue // gone meanwhile
		}
		if strings.Contains(string(out), root) {
			mine = append(mine, strings.Fields(string(out))[0])
		}
	}
	return strings.Join(mine, " ")
}

func TestBrowserShell(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("docker not installed")
	}
	_, file, _, _ := runtime.Caller(0)
	root := filepath.Join(filepath.Dir(file), "..", "..")
	frontend := filepath.Join(root, "frontend")
	tmp := t.TempDir()
	bin := filepath.Join(tmp, "studiora-server")
	run(t, frontend, nil, "bun", "install")
	run(t, frontend, nil, "bun", "run", "build")
	run(t, root, nil, "go", "build", "-tags", "server", "-o", bin, ".")

	parent := filepath.Join(tmp, "projects")
	os.MkdirAll(parent, 0o755)
	port := freePort(t)
	app := exec.Command(bin)
	app.Env = append(os.Environ(),
		"XDG_CONFIG_HOME="+filepath.Join(tmp, "config"),
		"WAILS_SERVER_HOST=127.0.0.1",
		"WAILS_SERVER_PORT="+strconv.Itoa(port))
	logf, _ := os.Create(filepath.Join(tmp, "app.log"))
	app.Stdout, app.Stderr = logf, logf
	if err := app.Start(); err != nil {
		t.Fatal(err)
	}
	stopped := false
	defer func() {
		if !stopped {
			app.Process.Kill()
		}
	}()
	base := "http://127.0.0.1:" + strconv.Itoa(port)
	for i := 0; ; i++ {
		if resp, err := http.Get(base + "/health"); err == nil {
			resp.Body.Close()
			break
		}
		if i > 100 {
			t.Fatal("app did not start")
		}
		time.Sleep(100 * time.Millisecond)
	}

	run(t, root, nil, "docker", "run", "--rm", "--network", "host", "--ipc", "host",
		"--user", strconv.Itoa(os.Getuid())+":"+strconv.Itoa(os.Getgid()),
		"-e", "HOME=/tmp", "-e", "CI=1", "-e", "BASE_URL="+base+"/", "-e", "PW_OUTPUT_DIR=test-results/server",
		"-e", "STUDIORA_SERVER_PARENT="+parent,
		"-v", frontend+":/work", "-w", "/work",
		PlaywrightImage, "npx", "playwright", "test", "e2e/server.spec.ts")

	for _, f := range []string{"corner-bakery-wordpress-theme-0.1.0.zip", "corner-bakery-html-site-0.1.0.zip"} {
		if _, err := os.Stat(filepath.Join(parent, "corner-bakery", "exports", f)); err != nil {
			t.Fatalf("export missing: %v", err)
		}
	}

	// Quitting the app stops every live site it started. The spec leaves one
	// running on purpose; without it this check would prove nothing.
	if containers(t, tmp) == "" {
		t.Fatal("expected the spec to leave a live site running before quit")
	}
	app.Process.Signal(syscall.SIGTERM)
	done := make(chan error, 1)
	go func() { done <- app.Wait() }()
	select {
	case <-done:
		stopped = true
	case <-time.After(60 * time.Second):
		t.Fatal("app did not quit within 60s")
	}
	if c := containers(t, tmp); c != "" {
		t.Fatalf("live site left running after quit: %s", c)
	}
	t.Log("browser shell: full path passed, exports on disk, nothing left running after quit")
}
