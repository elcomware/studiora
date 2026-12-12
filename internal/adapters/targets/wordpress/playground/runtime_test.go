package playground

import (
	"context"
	"errors"
	"io"
	"net"
	"os"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

type fakeProc struct {
	exit       chan error
	terminated atomic.Bool
}

func newFakeProc() *fakeProc { return &fakeProc{exit: make(chan error, 1)} }

func (p *fakeProc) Wait() error { return <-p.exit }
func (p *fakeProc) Terminate(time.Duration) error {
	if p.terminated.CompareAndSwap(false, true) {
		p.exit <- errors.New("terminated")
	}
	return nil
}

func testSpec(t *testing.T) ports.SiteSpec {
	s := spec()
	s.Layout = project.Layout{Root: t.TempDir()}
	s.Port = 9555
	return s
}

func TestCheckPicksEngine(t *testing.T) {
	noDocker := func(context.Context) error { return errors.New("no daemon") }
	okDocker := func(context.Context) error { return nil }
	cases := []struct {
		node   string
		docker func(context.Context) error
		want   Engine
	}{
		{"v24.18.0", noDocker, EngineNode},
		{"v20.1.0", okDocker, EngineDocker},
		{"", okDocker, EngineDocker},
		{"v20.1.0", noDocker, ""},
	}
	for _, c := range cases {
		node := c.node
		r := &Runtime{DockerCheck: c.docker, NodeVersion: func(context.Context) (string, error) {
			if node == "" {
				return "", errors.New("not found")
			}
			return node, nil
		}}
		got, err := r.engine(context.Background())
		if got != c.want || (c.want == "") != errors.Is(err, ErrNodeMissing) {
			t.Errorf("node=%q: got %q %v, want %q", c.node, got, err, c.want)
		}
	}
	forced := &Runtime{Engine: EngineNode, DockerCheck: okDocker, NodeVersion: func(context.Context) (string, error) { return "v20.0.0", nil }}
	if err := forced.Check(context.Background()); !errors.Is(err, ErrNodeMissing) {
		t.Fatal("forced node engine must not fall back to docker")
	}
}

func TestStartInDocker(t *testing.T) {
	proc := newFakeProc()
	var name string
	var gotArgs []string
	r := &Runtime{
		Engine: EngineDocker, DockerCheck: func(context.Context) error { return nil }, Docker: "true",
		CompanionDir: "/companion", Image: "node:test",
		Launch: func(n string, args []string, _ string, log io.Writer) (Process, error) {
			name, gotArgs = n, args
			io.WriteString(log, ReadyLine)
			return proc, nil
		},
		Ready: func(context.Context, string) bool { return true },
	}
	s := testSpec(t)
	if _, err := r.Start(context.Background(), s); err != nil {
		t.Fatal(err)
	}
	joined := strings.Join(gotArgs, " ")
	internal := s.Layout.Internal()
	for _, want := range []string{"run --rm --name studiora-p1 --network host", "-v " + internal + ":" + internal, "-v /companion:/companion", "node:test npx --yes", "--mount-before-install=" + s.Layout.RuntimeState(TargetID)} {
		if !strings.Contains(joined, want) {
			t.Errorf("docker args lack %q:\n%s", want, joined)
		}
	}
	if name != "true" {
		t.Fatalf("launched %q, want the docker binary", name)
	}
	if err := r.StopAll(context.Background()); err != nil || !proc.terminated.Load() {
		t.Fatalf("stop: %v", err)
	}
}

func TestContainerName(t *testing.T) {
	if got := ContainerName("p_ab/c d"); got != "studiora-p_ab-c-d" {
		t.Fatal(got)
	}
}

func TestStartRunsUntilReadyThenStops(t *testing.T) {
	proc := newFakeProc()
	var gotArgs []string
	var ready atomic.Int32
	r := &Runtime{
		Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
		Launch: func(name string, args []string, dir string, log io.Writer) (Process, error) {
			gotArgs = args
			io.WriteString(log, "booting\n"+ReadyLine+" on …\n")
			return proc, nil
		},
		Ready: func(context.Context, string) bool { return ready.Add(1) > 2 },
	}
	s := testSpec(t)
	site, err := r.Start(context.Background(), s)
	if err != nil {
		t.Fatal(err)
	}
	if site.State != ports.SiteRunning || site.URL != "http://127.0.0.1:9555" {
		t.Fatalf("unexpected %+v", site)
	}
	if !strings.Contains(strings.Join(gotArgs, " "), "--blueprint="+BlueprintPath(s.Layout)) {
		t.Fatal("blueprint not passed")
	}
	if _, err := os.Stat(BlueprintPath(s.Layout)); err != nil {
		t.Fatal("blueprint not written")
	}
	if b, _ := os.ReadFile(s.Layout.RuntimeLog(TargetID)); !strings.Contains(string(b), "booting") {
		t.Fatal("runtime log not captured")
	}
	// A second Start for the same project reuses the running site.
	again, _ := r.Start(context.Background(), s)
	if again.URL != site.URL {
		t.Fatal("second start should reuse")
	}
	if err := r.StopAll(context.Background()); err != nil {
		t.Fatal(err)
	}
	if !proc.terminated.Load() || r.Status("p1").State != ports.SiteStopped {
		t.Fatal("not stopped")
	}
}

func TestStartFailsWhenProcessExitsEarly(t *testing.T) {
	proc := newFakeProc()
	r := &Runtime{
		Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
		Launch: func(_ string, _ []string, _ string, log io.Writer) (Process, error) {
			io.WriteString(log, "Error: port in use")
			proc.exit <- errors.New("exit status 1")
			return proc, nil
		},
		Ready: func(context.Context, string) bool { return false },
	}
	site, err := r.Start(context.Background(), testSpec(t))
	if err == nil || !strings.Contains(err.Error(), "port in use") {
		t.Fatalf("error should carry log tail, got %v", err)
	}
	if site.State != ports.SiteFailed || r.Status("p1").State != ports.SiteFailed {
		t.Fatalf("state %+v", site)
	}
}

func TestStartTimesOut(t *testing.T) {
	proc := newFakeProc()
	r := &Runtime{
		Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
		ReadyTimeout: 50 * time.Millisecond,
		Launch:       func(string, []string, string, io.Writer) (Process, error) { return proc, nil },
		Ready:        func(context.Context, string) bool { return false },
	}
	if _, err := r.Start(context.Background(), testSpec(t)); err == nil || !proc.terminated.Load() {
		t.Fatalf("expected timeout and termination, got %v", err)
	}
}

func TestTailBufferKeepsEnd(t *testing.T) {
	tb := &tailBuffer{max: 5}
	tb.Write([]byte("abc"))
	tb.Write([]byte("defgh"))
	if tb.String() != "defgh" {
		t.Fatal(tb.String())
	}
}

func TestNotReadyUntilBlueprintFinished(t *testing.T) {
	proc := newFakeProc()
	r := &Runtime{
		Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
		ReadyTimeout: 300 * time.Millisecond,
		Launch:       func(string, []string, string, io.Writer) (Process, error) { return proc, nil },
		Ready:        func(context.Context, string) bool { return true }, // HTTP answers early
	}
	if _, err := r.Start(context.Background(), testSpec(t)); err == nil {
		t.Fatal("ready before the CLI reported the blueprint done")
	}
}

func TestLineWatcherAcrossWrites(t *testing.T) {
	w := &lineWatcher{needle: []byte("Ready! WordPress")}
	w.Write([]byte("xx Rea"))
	if w.Seen() {
		t.Fatal("too early")
	}
	w.Write([]byte("dy! Word"))
	w.Write([]byte("press")) // wrong case: no match
	if w.Seen() {
		t.Fatal("false match")
	}
	w.Write([]byte(" Ready! WordPress is running"))
	if !w.Seen() {
		t.Fatal("missed")
	}
}

func TestStartRefusesBusyPortBeforeLaunching(t *testing.T) {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer ln.Close()
	launched := false
	r := &Runtime{
		Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
		Launch: func(string, []string, string, io.Writer) (Process, error) { launched = true; return newFakeProc(), nil },
	}
	s := testSpec(t)
	s.Port = ln.Addr().(*net.TCPAddr).Port
	if _, err := r.Start(context.Background(), s); err == nil || !strings.Contains(err.Error(), "already in use") || launched {
		t.Fatalf("err=%v launched=%v", err, launched)
	}
}
