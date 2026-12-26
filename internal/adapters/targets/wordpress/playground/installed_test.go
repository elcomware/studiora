package playground

import (
	"context"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"
)

func install(t *testing.T, cache, version string, finished bool) string {
	t.Helper()
	modules := filepath.Join(cache, "_npx", "abc"+version, "node_modules")
	dir := filepath.Join(modules, "@wp-playground", "cli")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	files := map[string]string{
		filepath.Join(dir, "package.json"): `{"version":"` + version + `","bin":{"wp-playground-cli":"cli.js"}}`,
		filepath.Join(dir, "cli.js"):       "",
	}
	if finished {
		files[filepath.Join(modules, ".package-lock.json")] = "{}"
	}
	for name, data := range files {
		if err := os.WriteFile(name, []byte(data), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return filepath.Join(dir, "cli.js")
}

func TestInstalledCLIWantsTheExactFinishedVersion(t *testing.T) {
	cache := t.TempDir()
	install(t, cache, "1.0.0", true)
	install(t, cache, "2.0.0", false)
	want := install(t, cache, "3.0.0", true)
	for pkg, want := range map[string]string{
		"@wp-playground/cli@3.0.0": want,
		"@wp-playground/cli@2.0.0": "", // interrupted
		"@wp-playground/cli@4.0.0": "",
		"@wp-playground/cli":       "",
		"/some/folder":             "",
	} {
		if got := installedCLI(cache, pkg); got != want {
			t.Errorf("%s: got %q, want %q", pkg, got, want)
		}
	}
}

func TestStartRunsTheInstalledCLIWithoutNpx(t *testing.T) {
	cache := t.TempDir()
	t.Setenv("npm_config_cache", cache)
	s := testSpec(t)
	s.Port = 0
	for _, installed := range []bool{false, true} {
		var cli string
		if installed {
			cli = install(t, cache, "3.0.0", true)
		}
		var name string
		var args []string
		r := &Runtime{Engine: EngineNode, Node: "the-node", Npx: "the-npx", Package: "@wp-playground/cli@3.0.0",
			NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
			Launch: func(n string, a []string, _ string, log io.Writer) (Process, error) {
				name, args = n, a
				_, _ = io.WriteString(log, ReadyLine)
				return newFakeProc(), nil
			},
			Ready: func(context.Context, string) bool { return true },
		}
		p, err := r.Preflight(t.Context(), s)
		if err != nil || (p.Kind == "") != installed {
			t.Errorf("installed=%v: preflight %+v, %v", installed, p, err)
		}
		if _, err := r.Start(t.Context(), s); err != nil {
			t.Fatal(err)
		}
		if installed && (name != "the-node" || args[1] != cli || args[2] != "server") {
			t.Errorf("ran %s %v", name, args)
		}
		if !installed && (name != "the-npx" || !slices.Contains(args, r.Package)) {
			t.Errorf("ran %s %v", name, args)
		}
		if err := r.StopAll(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
}

// A preview must not outlive Studiora, even when Studiora is killed: the
// system then closes the input that Studiora held open.
func TestLifelineEndsTheServerWithStudiora(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Skip("needs Node.js")
	}
	script := filepath.Join(t.TempDir(), "server.js")
	// Like the CLI: a server with a worker, which inherits the import.
	if err := os.WriteFile(script, []byte(`
const {Worker} = require("node:worker_threads");
new Worker("setInterval(()=>{},1000)", {eval:true}).on("online", () => console.log("up"));
require("node:http").createServer().listen(0, "127.0.0.1");`), 0o644); err != nil {
		t.Fatal(err)
	}
	up := &lineWatcher{needle: []byte("up"), last: time.Now()}
	p, err := execLauncher(node, directArgs(script), t.TempDir(), up)
	if err != nil {
		t.Fatal(err)
	}
	defer p.Terminate(0)
	proc := p.(*execProcess)
	for deadline := time.Now().Add(20 * time.Second); !up.Seen() && time.Now().Before(deadline); {
		time.Sleep(20 * time.Millisecond)
	}
	select {
	case <-proc.done:
		t.Fatalf("ended while Studiora still ran: %v", proc.err)
	case <-time.After(300 * time.Millisecond):
	}
	proc.stdin.Close()
	select {
	case <-proc.done:
	case <-time.After(10 * time.Second):
		t.Fatal("still running after Studiora ended")
	}
}

func TestLifelineIsOneArgument(t *testing.T) {
	if strings.ContainsAny(lifeline, " %#\n") {
		t.Fatal("these characters mean something else in a data: address")
	}
}
