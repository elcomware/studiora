package playground

import (
	"bytes"
	"context"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/synctest"
	"time"

	"studiora/internal/ports"
)

func TestColdNpmStreamingCountsUntilPlaygroundTakesOver(t *testing.T) {
	for _, tc := range []struct {
		name                     string
		npm, banner, expectReady bool
	}{
		{"npm transfer", true, false, true},
		{"before npm diagnostics", false, false, false},
		{"after Playground starts", true, true, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			cache := t.TempDir()
			t.Setenv("npm_config_cache", cache)
			tmp := filepath.Join(cache, "_cacache", "tmp")
			if err := os.MkdirAll(tmp, 0o755); err != nil {
				t.Fatal(err)
			}
			s := testSpec(t)
			synctest.Test(t, func(t *testing.T) {
				halt := make(chan struct{})
				defer close(halt)
				proc := newFakeProc()
				r := &Runtime{
					Engine: EngineNode, NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
					Launch: func(_ string, _ []string, _ string, log io.Writer) (Process, error) {
						if tc.npm {
							// The npm diagnostics can arrive in separate chunks.
							_, _ = io.WriteString(log, "npm http fet")
							_, _ = io.WriteString(log, "ch GET 200 https://registry.npmjs.org/@wp-playground%2fcli 2417ms (cache miss)\n")
						}
						if tc.banner {
							_, _ = io.WriteString(log, "\nWordPress Playground CLI\n")
						}
						go func() {
							for _, body := range []string{"1", "12", "123"} {
								select {
								case <-time.After(90 * time.Second):
								case <-halt:
									return
								}
								if err := os.WriteFile(filepath.Join(tmp, "fetch"), []byte(body), 0o644); err != nil {
									t.Error(err)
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
				if tc.expectReady {
					if err != nil || site.State != ports.SiteRunning || time.Since(start) < 4*time.Minute {
						t.Fatalf("startup = %v, %v at %s; want a ready site after silent but growing npm transfers", site.State, err, time.Since(start))
					}
					if err := r.StopAll(t.Context()); err != nil {
						t.Fatal(err)
					}
				} else if err == nil || !strings.Contains(err.Error(), "no startup output for 3 minutes") || !proc.terminated.Load() {
					t.Fatalf("startup = %v, %v; want unrelated cache activity to leave normal silence deadline unchanged", site.State, err)
				}
			})
		})
	}
}

func TestNpmTransferUsesOnlyFreshRegularFileBytes(t *testing.T) {
	cache := t.TempDir()
	tmp := filepath.Join(cache, "_cacache", "tmp")
	if err := os.MkdirAll(tmp, 0o755); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(tmp, "partial")
	if err := os.WriteFile(path, []byte("old"), 0o644); err != nil {
		t.Fatal(err)
	}
	rt := Runtime{CacheDir: cache}
	progress := rt.watchNpmTransfer(EngineDocker, t.TempDir())
	var log bytes.Buffer
	if progress.record(&log) {
		t.Fatal("stale partial counted as progress")
	}
	if err := os.WriteFile(path, []byte("old123"), 0o644); err != nil {
		t.Fatal(err)
	}
	if !progress.record(&log) || progress.record(&log) ||
		log.String() != "studiora: received 3 more bytes of preview runtime packages\n" {
		t.Fatalf("expected a single real progress update, got %q", log.String())
	}
}

func TestNpmTransferCannotExceedHardStartupDeadline(t *testing.T) {
	cache := t.TempDir()
	t.Setenv("npm_config_cache", cache)
	tmp := filepath.Join(cache, "_cacache", "tmp")
	if err := os.MkdirAll(tmp, 0o755); err != nil {
		t.Fatal(err)
	}
	s := testSpec(t)
	synctest.Test(t, func(t *testing.T) {
		halt := make(chan struct{})
		defer close(halt)
		proc := newFakeProc()
		r := &Runtime{
			Engine: EngineNode, ReadyTimeout: 4 * time.Minute,
			NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
			Launch: func(_ string, _ []string, _ string, log io.Writer) (Process, error) {
				_, _ = io.WriteString(log, "npm http fetch GET 200 https://registry.npmjs.org/wp (cache miss)\n")
				go func() {
					for _, body := range []string{"1", "12", "123", "1234", "12345"} {
						select {
						case <-time.After(time.Minute):
						case <-halt:
							return
						}
						if err := os.WriteFile(filepath.Join(tmp, "fetch"), []byte(body), 0o644); err != nil {
							t.Error(err)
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
		if err == nil || !strings.Contains(err.Error(), "did not become ready within 4m0s") ||
			site.State != ports.SiteFailed || !proc.terminated.Load() || time.Since(start) != 4*time.Minute {
			t.Fatalf("startup = %v, %v at %s; want four-minute hard limit despite continued npm traffic", site.State, err, time.Since(start))
		}
	})
}
