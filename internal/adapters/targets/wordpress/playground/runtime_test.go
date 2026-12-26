package playground

import (
	"bytes"
	"context"
	"errors"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"testing/synctest"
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
	// Fake CLI tests must not prepare the user's real host archive cache.
	delete(s.Pins, "wordpress")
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
	state := "--mount-before-install=" + s.Layout.RuntimeState(TargetID)
	if strings.Contains(internal, ":") { // a Windows test folder
		state = "--mount-dir-before-install " + s.Layout.RuntimeState(TargetID)
	}
	for _, want := range []string{"run --rm --name studiora-p1 --network host", "-v " + internal + ":" + internal, "-v /companion:/companion", "node:test npx --yes", state} {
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
	if site.State != ports.SiteRunning || site.URL != "http://127.0.0.1:9555" || site.AdminURL != "http://127.0.0.1:9555/wp-admin/?playground_force_auto_login_as_user=admin" {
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

func TestStartupProgressCanExceedFourMinutes(t *testing.T) {
	s := testSpec(t)
	synctest.Test(t, func(t *testing.T) {
		halt := make(chan struct{})
		defer close(halt)
		proc := newFakeProc()
		r := &Runtime{
			Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
			Launch: func(_ string, _ []string, _ string, log io.Writer) (Process, error) {
				go func() {
					for range 3 {
						select {
						case <-time.After(2 * time.Minute):
						case <-halt:
							return
						}
						if _, err := io.WriteString(log, "Installing WordPress\n"); err != nil {
							return
						}
					}
					_, _ = io.WriteString(log, ReadyLine)
				}()
				return proc, nil
			},
			Ready: func(context.Context, string) bool { return true },
		}
		start := time.Now()
		site, err := r.Start(t.Context(), s)
		if err != nil || site.State != ports.SiteRunning || time.Since(start) < 6*time.Minute {
			t.Fatalf("startup = %v, %v after %s, want a ready site after six minutes of progress", site.State, err, time.Since(start))
		}
		if err := r.StopAll(t.Context()); err != nil {
			t.Fatal(err)
		}
	})
}

func TestStartupSilenceExpiresAfterProgressStops(t *testing.T) {
	s := testSpec(t)
	synctest.Test(t, func(t *testing.T) {
		halt := make(chan struct{})
		defer close(halt)
		proc := newFakeProc()
		r := &Runtime{
			Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
			Launch: func(_ string, _ []string, _ string, log io.Writer) (Process, error) {
				go func() {
					select {
					case <-time.After(2 * time.Minute):
						_, _ = io.WriteString(log, "Last boot output\n")
					case <-halt:
					}
				}()
				return proc, nil
			},
			Ready: func(context.Context, string) bool { return false },
		}
		start := time.Now()
		site, err := r.Start(t.Context(), s)
		if elapsed := time.Since(start); elapsed < 5*time.Minute || elapsed > 5*time.Minute+time.Second {
			t.Errorf("failed after %s, want three minutes from last output", elapsed)
		}
		if err == nil || !strings.Contains(err.Error(), ": Last boot output") || site.State != ports.SiteFailed || !proc.terminated.Load() {
			t.Fatalf("startup = %v, %v, want failed site with prior log output", site.State, err)
		}
	})
}

func TestStartupProgressCannotExceedHardDeadline(t *testing.T) {
	s := testSpec(t)
	synctest.Test(t, func(t *testing.T) {
		halt := make(chan struct{})
		defer close(halt)
		proc := newFakeProc()
		r := &Runtime{
			Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
			Launch: func(_ string, _ []string, _ string, log io.Writer) (Process, error) {
				go func() {
					for range 11 {
						select {
						case <-time.After(2 * time.Minute):
						case <-halt:
							return
						}
						if _, err := io.WriteString(log, "Still starting\n"); err != nil {
							return
						}
					}
				}()
				return proc, nil
			},
			Ready: func(context.Context, string) bool { return false },
		}
		start := time.Now()
		site, err := r.Start(t.Context(), s)
		if elapsed := time.Since(start); elapsed < 20*time.Minute || elapsed > 20*time.Minute+time.Second {
			t.Errorf("failed after %s, want 20-minute cap despite progress", elapsed)
		}
		if err == nil || !strings.Contains(err.Error(), ": Still starting") || site.State != ports.SiteFailed || !proc.terminated.Load() {
			t.Fatalf("startup = %v, %v, want failed site with log tail", site.State, err)
		}
	})
}

func TestFirstBootReportsNetworkFailureFromCLI(t *testing.T) {
	for _, log := range []string{
		"npm error code EAI_AGAIN\nnpm error request to https://registry.npmjs.org failed",
		"Error: caused by: fetch failed\nError: getaddrinfo EAI_AGAIN wordpress.org",
	} {
		proc := newFakeProc()
		r := &Runtime{
			Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
			Launch: func(_ string, _ []string, _ string, w io.Writer) (Process, error) {
				_, _ = io.WriteString(w, log+"\n")
				proc.exit <- errors.New("exit status 1")
				return proc, nil
			},
			Ready: func(context.Context, string) bool { return false },
		}
		site, err := r.Start(t.Context(), testSpec(t))
		if err == nil || !strings.HasPrefix(err.Error(), "The first live preview needs an internet connection") ||
			!strings.HasSuffix(err.Error(), ": "+log) || site.State != ports.SiteFailed {
			t.Fatalf("startup = %v, %v, want first-boot guidance and verbatim CLI log tail", site.State, err)
		}
	}
}

func TestHTTPReadinessRejectsPlaygroundInitialRedirect(t *testing.T) {
	var requests atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if requests.Add(1) == 1 {
			http.Redirect(w, r, r.URL.Path, http.StatusFound)
			return
		}
		http.Error(w, "PHP worker unavailable", http.StatusBadGateway)
	}))
	defer server.Close()
	if httpReady(t.Context(), server.URL) {
		t.Fatal("the initial redirect is not a PHP response")
	}
}

func TestHTTPReadinessWaitsForSuccessAfterRedirect(t *testing.T) {
	var requests atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		if _, err := r.Cookie("playground-login"); err != nil {
			http.SetCookie(w, &http.Cookie{Name: "playground-login", Value: "complete"})
			http.Redirect(w, r, r.URL.Path, http.StatusFound)
			return
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer server.Close()
	if !httpReady(t.Context(), server.URL) || requests.Load() != 2 {
		t.Fatalf("want a successful PHP response after the redirect, got %d requests", requests.Load())
	}
}

func TestHTTPReadinessAcceptsAnIntentionalLoginDenial(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		http.Error(w, "Login disabled by plugin", http.StatusForbidden)
	}))
	defer server.Close()
	if !httpReady(t.Context(), server.URL) {
		t.Fatal("the plugin returned a real HTTP response")
	}
}

func TestHTTPReadinessDoesNotTriggerPlaygroundAutoLogin(t *testing.T) {
	var requests atomic.Int32
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if _, err := r.Cookie("playground_auto_login_already_happened"); err != nil {
			http.Error(w, "automatic login would create a session", http.StatusBadGateway)
			return
		}
		if requests.Add(1) == 1 {
			// The pinned CLI expires the cookie on its first redirect.
			http.SetCookie(w, &http.Cookie{Name: "playground_auto_login_already_happened", Value: "1", Path: "/", MaxAge: -1})
			http.Redirect(w, r, r.URL.Path, http.StatusFound)
			return
		}
		w.WriteHeader(http.StatusOK)
	}))
	defer server.Close()
	if !httpReady(t.Context(), server.URL) || requests.Load() != 2 {
		t.Fatal("want PHP readiness without creating a login session")
	}
}

func TestArchiveProgressIgnoresUnchangedPartialFile(t *testing.T) {
	cache := t.TempDir()
	dir := filepath.Join(cache, "wordpress")
	if err := os.Mkdir(dir, 0o755); err != nil {
		t.Fatal(err)
	}
	// SHA-256 of the direct WordPress 7.2 release URL.
	partial := filepath.Join(dir, "custom-66fafecbf5e2657b3e6b810633838bfeaea4d87df4e9e492269d83418d906c7c.zip.partial")
	if err := os.WriteFile(partial, []byte("old"), 0o644); err != nil {
		t.Fatal(err)
	}
	r := &Runtime{CacheDir: cache}
	download := r.watchArchive(EngineDocker, "7.2")
	var log bytes.Buffer
	download.record(&log)
	if log.Len() != 0 {
		t.Fatalf("old archive bytes count as progress: %q", log.String())
	}
	if err := os.WriteFile(partial, []byte("growth"), 0o644); err != nil {
		t.Fatal(err)
	}
	download.record(&log)
	download.record(&log)
	if got := log.String(); got != "studiora: downloaded 6 bytes of WordPress\n" {
		t.Fatalf("want exactly one report of archive growth, got %q", got)
	}
}

func TestConcurrentColdArchiveFillWaitsForFirst(t *testing.T) {
	download := archiveDownload{path: filepath.Join(t.TempDir(), "wordpress.zip.partial")}
	synctest.Test(t, func(t *testing.T) {
		unlockFirst, err := download.lock(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		defer unlockFirst()
		ctx, cancel := context.WithCancel(t.Context())
		defer cancel()
		result := make(chan error, 1)
		go func() {
			unlock, err := download.lock(ctx)
			if err == nil {
				unlock()
			}
			result <- err
		}()
		synctest.Wait()
		select {
		case err := <-result:
			t.Fatalf("second startup entered the same partial download: %v", err)
		default:
		}
		cancel()
		if err := <-result; !errors.Is(err, context.Canceled) {
			t.Fatalf("waiting for the first download returned %v, want cancellation", err)
		}
	})
}

func TestStopAllPreventsStartupWaitingForWordPressArchive(t *testing.T) {
	spec := testSpec(t)
	spec.Pins["wordpress"] = "7.2"
	spec.Port = 0
	cache := t.TempDir()
	synctest.Test(t, func(t *testing.T) {
		var launched atomic.Bool
		rt := &Runtime{
			Engine: EngineDocker, Docker: "true", CacheDir: cache,
			DockerCheck: func(context.Context) error { return nil },
			Launch: func(string, []string, string, io.Writer) (Process, error) {
				launched.Store(true)
				return nil, errors.New("unexpected launch")
			},
		}
		unlock, err := rt.watchArchive(EngineDocker, "7.2").lock(t.Context())
		if err != nil {
			t.Fatal(err)
		}
		started := make(chan error, 1)
		go func() {
			_, err := rt.Start(t.Context(), spec)
			started <- err
		}()
		synctest.Wait()
		err = rt.StopAll(t.Context())
		unlock()
		if err != nil {
			t.Fatal(err)
		}
		if err := <-started; !errors.Is(err, context.Canceled) || launched.Load() {
			t.Fatalf("startup after StopAll returned %v, launched=%t", err, launched.Load())
		}
	})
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
