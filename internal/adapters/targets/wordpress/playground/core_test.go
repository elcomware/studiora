package playground

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func release(t *testing.T, extra ...string) []byte {
	t.Helper()
	var b bytes.Buffer
	zw := zip.NewWriter(&b)
	for _, name := range append([]string{"wp-load.php", "wp-config-sample.php", "wp-admin/index.php", "wp-includes/version.php",
		"wp-content/index.php", "wp-content/themes/stock/style.css"}, extra...) {
		w, err := zw.CreateHeader(&zip.FileHeader{Name: "wordpress/" + name, Method: zip.Store})
		if err != nil {
			t.Fatal(err)
		}
		_, _ = io.WriteString(w, "original "+name)
	}
	if err := zw.Close(); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

// serve answers for wordpress.org, and makes waiting short.
func serve(t *testing.T, h http.HandlerFunc) {
	t.Helper()
	srv := httptest.NewServer(h)
	host, quiet, pause := releaseHost, patience, retryPause
	releaseHost, patience, retryPause = srv.URL, 200*time.Millisecond, time.Millisecond
	t.Cleanup(func() {
		releaseHost, patience, retryPause = host, quiet, pause
		srv.CloseClientConnections()
		srv.Close()
	})
}

func testCore(t *testing.T) coreStore {
	return coreStore{dir: t.TempDir(), archives: func(string) []string { return nil }}
}

func TestWordPressIsDownloadedOnceForAllStarts(t *testing.T) {
	data := release(t)
	var requests atomic.Int32
	serve(t, func(w http.ResponseWriter, r *http.Request) {
		requests.Add(1)
		if r.URL.Path != "/wordpress-7.2.zip" {
			t.Errorf("asked for %s", r.URL.Path)
		}
		_, _ = w.Write(data)
	})
	c := testCore(t)
	var wg sync.WaitGroup
	for range 4 {
		wg.Go(func() {
			if err := c.ensure(t.Context(), "7.2.0", io.Discard); err != nil {
				t.Error(err)
			}
		})
	}
	wg.Wait()
	if n := requests.Load(); n != 1 {
		t.Errorf("%d downloads, want one", n)
	}
	if got, err := os.ReadFile(filepath.Join(c.path("7.2"), "wp-admin", "index.php")); err != nil || string(got) != "original wp-admin/index.php" {
		t.Errorf("unpacked %q, %v", got, err)
	}
	left, _ := os.ReadDir(c.dir)
	if len(left) != 1 {
		t.Errorf("left %v beside the copy", left)
	}
}

// The failure this replaces: the connection opened and stayed silent.
func TestASilentDownloadGoesOnFromWhereItStopped(t *testing.T) {
	data := release(t)
	var ranges []string
	serve(t, func(w http.ResponseWriter, r *http.Request) {
		ranges = append(ranges, r.Header.Get("Range"))
		switch len(ranges) {
		case 1: // silent from the start
			<-r.Context().Done()
		case 2: // half, then silent
			w.Header().Set("Content-Length", strconv.Itoa(len(data)))
			_, _ = w.Write(data[:100])
			w.(http.Flusher).Flush()
			<-r.Context().Done()
		default:
			http.ServeContent(w, r, "w.zip", time.Time{}, bytes.NewReader(data))
		}
	})
	c := testCore(t)
	var log bytes.Buffer
	if err := c.ensure(t.Context(), "7.2", &log); err != nil {
		t.Fatal(err)
	}
	if want := []string{"", "", "bytes=100-"}; !slices.Equal(ranges, want) {
		t.Errorf("asked for %q, want %q", ranges, want)
	}
	if strings.Count(log.String(), "trying again") != 2 {
		t.Errorf("the log does not tell about both stops:\n%s", log.String())
	}
}

func TestADownloadThatStaysSilentSaysSo(t *testing.T) {
	serve(t, func(_ http.ResponseWriter, r *http.Request) { <-r.Context().Done() })
	start := time.Now()
	err := testCore(t).ensure(t.Context(), "7.2", io.Discard)
	if err == nil || !errors.Is(err, errSilent) || !strings.Contains(err.Error(), "needs an internet connection") {
		t.Fatalf("got %v", err)
	}
	if time.Since(start) > 10*time.Second {
		t.Errorf("took %s", time.Since(start))
	}
}

func TestAMissingReleaseIsNotTriedAgain(t *testing.T) {
	var requests atomic.Int32
	serve(t, func(w http.ResponseWriter, _ *http.Request) { requests.Add(1); w.WriteHeader(http.StatusNotFound) })
	if err := testCore(t).ensure(t.Context(), "7.2", io.Discard); !errors.Is(err, errRefused) || requests.Load() != 1 {
		t.Fatalf("got %v after %d requests", err, requests.Load())
	}
}

// A sign-in page of a hotel network, for example, is no WordPress.
func TestADamagedDownloadIsNotKept(t *testing.T) {
	data := []byte("<html>Sign in to the network</html>")
	serve(t, func(w http.ResponseWriter, r *http.Request) {
		http.ServeContent(w, r, "w.zip", time.Time{}, bytes.NewReader(data))
	})
	c := testCore(t)
	if err := c.ensure(t.Context(), "7.2", io.Discard); err == nil || c.has("7.2") {
		t.Fatalf("accepted a page as WordPress: %v", err)
	}
	data = release(t)
	if err := c.ensure(t.Context(), "7.2", io.Discard); err != nil || !c.has("7.2") {
		t.Fatalf("the next attempt failed: %v", err)
	}
}

func TestAnArchiveKeptEarlierNeedsNoInternet(t *testing.T) {
	serve(t, func(http.ResponseWriter, *http.Request) { t.Error("went to the network") })
	old := filepath.Join(t.TempDir(), "old.zip")
	if err := os.WriteFile(old, release(t), 0o600); err != nil {
		t.Fatal(err)
	}
	c := testCore(t)
	c.archives = func(string) []string { return []string{old + ".missing", old} }
	if err := c.ensure(t.Context(), "7.2", io.Discard); err != nil || !c.has("7.2") {
		t.Fatal(err)
	}
	if !exists(old) {
		t.Error("removed an archive that is Playground's")
	}
}

func TestStoppingEndsTheDownload(t *testing.T) {
	ctx, cancel := context.WithCancel(t.Context())
	serve(t, func(_ http.ResponseWriter, r *http.Request) { cancel(); <-r.Context().Done() })
	if err := testCore(t).ensure(ctx, "7.2", io.Discard); !errors.Is(err, context.Canceled) {
		t.Fatalf("got %v", err)
	}
}

func TestANewProjectGetsTheStockThemesAndSharesTheRest(t *testing.T) {
	serve(t, func(w http.ResponseWriter, _ *http.Request) { _, _ = w.Write(release(t)) })
	hideArchives(t)
	s := testSpec(t)
	s.Pins["wordpress"] = "7.2"
	r := &Runtime{CacheDir: t.TempDir()}
	k := r.kit()
	own := filepath.Join(s.Layout.RuntimeState(TargetID), "index.php")
	if err := os.MkdirAll(filepath.Dir(own), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(own, []byte("own"), 0o644); err != nil {
		t.Fatal(err)
	}
	if k.Ready(s) {
		t.Error("ready before the download")
	}
	if err := k.Prepare(t.Context(), s, io.Discard); err != nil {
		t.Fatal(err)
	}
	if !k.Ready(s) {
		t.Error("not ready after the download")
	}
	if got, _ := os.ReadFile(own); string(got) != "own" {
		t.Errorf("replaced the project's file with %q", got)
	}
	if !exists(filepath.Join(filepath.Dir(own), "themes", "stock", "style.css")) {
		t.Error("the stock theme is missing")
	}
	core := k.(wordPress).core.path("7.2")
	args := k.Args(s, 9400, "bp.json")
	joined := strings.Join(args, " ")
	for _, part := range []string{"wp-admin", "wp-includes", "wp-load.php"} {
		if !strings.Contains(joined, filepath.Join(core, part)) {
			t.Errorf("does not mount %s:\n%s", part, joined)
		}
	}
	for _, wrong := range []string{"--wp=http", filepath.Join(core, "wp-content"), filepath.Join(core, "complete")} {
		if strings.Contains(joined, wrong) {
			t.Errorf("args have %s:\n%s", wrong, joined)
		}
	}
	if !slices.Contains(args, "--wordpress-install-mode=install-from-existing-files-if-needed") {
		t.Error("Playground would download WordPress again")
	}
	if !slices.Contains(k.Binds(), filepath.Dir(core)) {
		t.Error("Docker cannot see the shared copy")
	}
	s.Pins["wordpress"] = "trunk"
	if joined := strings.Join(k.Args(s, 9400, "bp.json"), " "); !strings.Contains(joined, "--wp=trunk") || strings.Contains(joined, core) {
		t.Errorf("a version without a fixed release must be left to Playground:\n%s", joined)
	}
}

func TestAWordPressDownloadThatFailsLaunchesNothing(t *testing.T) {
	serve(t, func(_ http.ResponseWriter, r *http.Request) { <-r.Context().Done() })
	hideArchives(t)
	s := testSpec(t)
	s.Port, s.Pins["wordpress"] = 0, "7.2"
	r := &Runtime{Engine: EngineNode, CacheDir: t.TempDir(),
		NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
		Launch: func(string, []string, string, io.Writer) (Process, error) {
			t.Error("launched")
			return newFakeProc(), nil
		},
	}
	if _, err := r.Start(t.Context(), s); err == nil || !strings.Contains(err.Error(), "needs an internet connection") {
		t.Fatalf("got %v", err)
	}
	if log, _ := os.ReadFile(s.Layout.RuntimeLog(TargetID)); !strings.Contains(string(log), "trying again") {
		t.Errorf("the log says nothing about the download: %s", log)
	}
}

// hideArchives hides this computer's own Playground archives.
func hideArchives(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	t.Setenv("USERPROFILE", t.TempDir())
}
