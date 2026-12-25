package playground

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"testing"
	"time"
)

func tool(t *testing.T, dir, name, body string) string {
	t.Helper()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, name)
	if runtime.GOOS == "windows" {
		path += ".cmd"
		body = "@echo off\r\n" + body + "\r\n"
	} else {
		body = "#!/bin/sh\n" + body + "\n"
	}
	if err := os.WriteFile(path, []byte(body), 0o755); err != nil {
		t.Fatal(err)
	}
	return path
}

func none(string) string { return "" }

func TestNodeDirsFindVersionManagersNewestFirst(t *testing.T) {
	home := t.TempDir()
	base := filepath.Join(home, ".nvm", "versions", "node")
	for _, v := range []string{"v9.1.0", "v24.18.1", "v24.9.0", "v22.0.0"} {
		if err := os.MkdirAll(filepath.Join(base, v, "bin"), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	for _, goos := range []string{"linux", "darwin"} {
		var got []string
		for _, dir := range (host{goos: goos, home: home, env: none}).nodeDirs() {
			if strings.HasPrefix(dir, home) {
				got = append(got, filepath.Base(filepath.Dir(dir)))
			}
		}
		if want := []string{"v24.18.1", "v24.9.0", "v22.0.0", "v9.1.0"}; !slices.Equal(got, want) {
			t.Errorf("%s: got %v, want %v", goos, got, want)
		}
	}
}

func TestNodeDirsOnWindowsUseItsOwnFolders(t *testing.T) {
	root := t.TempDir()
	want := filepath.Join(root, "nodejs")
	if err := os.MkdirAll(want, 0o755); err != nil {
		t.Fatal(err)
	}
	h := host{goos: "windows", env: func(name string) string {
		if name == "ProgramFiles" {
			return root
		}
		return ""
	}}
	if got := h.nodeDirs(); !slices.Equal(got, []string{want}) {
		t.Fatalf("got %v, want only %s", got, want)
	}
	if h.dockerRuns() {
		t.Fatal("Docker cannot mount C:\\ paths at the same path")
	}
}

func TestFindNode(t *testing.T) {
	root := t.TempDir()
	old, good, incomplete := filepath.Join(root, "old"), filepath.Join(root, "good"), filepath.Join(root, "incomplete")
	for _, dir := range []string{old, good} {
		tool(t, dir, "node", "")
		tool(t, dir, "npx", "")
	}
	tool(t, incomplete, "node", "") // no npx: cannot start the preview
	missing := errors.New("not found")
	for _, c := range []struct {
		name, path string
		pathErr    error
		dirs       []string
		out, dir   string
		fails      bool
	}{
		{name: "PATH first", path: "v24.18.0", dirs: []string{good}, out: "v24.18.0"},
		{name: "missing on PATH", pathErr: missing, dirs: []string{incomplete, old, good}, out: "v24.19.0", dir: good},
		{name: "too old on PATH", path: "v18.1.0", dirs: []string{old, good}, out: "v24.19.0", dir: good},
		{name: "only old ones", pathErr: missing, dirs: []string{old}, out: "v20.0.0"},
		{name: "nowhere", pathErr: missing, fails: true},
	} {
		t.Run(c.name, func(t *testing.T) {
			out, node, npx, err := findNode(t.Context(), c.dirs, func(_ context.Context, node string) (string, error) {
				switch filepath.Dir(node) {
				case old:
					return "v20.0.0", nil
				case good, incomplete:
					return "v24.19.0", nil
				}
				return c.path, c.pathErr
			})
			if out != c.out || (err != nil) != c.fails {
				t.Fatalf("got %q, %v", out, err)
			}
			if c.dir == "" && (node != "node" || npx != "npx") || c.dir != "" && (filepath.Dir(node) != c.dir || filepath.Dir(npx) != c.dir) {
				t.Fatalf("got %s and %s, want them from %q", node, npx, c.dir)
			}
		})
	}
}

// npx starts "node" by name, so a found installation must work without being
// on the app's own PATH.
func TestLauncherPutsTheToolFolderOnPath(t *testing.T) {
	dir := t.TempDir()
	tool(t, dir, "studiora-node", "echo node from its own folder")
	npx := tool(t, dir, "npx", "studiora-node")
	var log bytes.Buffer
	p, err := execLauncher(npx, nil, t.TempDir(), &log)
	if err != nil {
		t.Fatal(err)
	}
	defer p.Terminate(time.Second)
	if err := p.Wait(); err != nil || !strings.Contains(log.String(), "node from its own folder") {
		t.Fatalf("%v: %q", err, log.String())
	}
}

func TestRuntimeUsesTheNodeItFound(t *testing.T) {
	dir := t.TempDir()
	node, npx := tool(t, dir, "node", "echo v24.18.0"), tool(t, dir, "npx", "")
	t.Setenv("PATH", t.TempDir())
	r := &Runtime{Engine: EngineNode, nodeDirs: func() []string { return []string{dir} }}
	if err := r.Check(t.Context()); err != nil {
		t.Fatal(err)
	}
	if r.Node != node || r.Npx != npx {
		t.Fatalf("runtime starts %q with %q, want %q with %q", r.Npx, r.Node, npx, node)
	}
}
