package playground

import (
	"context"
	"errors"
	"io"
	"os"
	"slices"
	"strings"
	"testing"

	"studiora/internal/ports"
)

// otherCMS is a kit for a CMS the engine does not know.
type otherCMS struct {
	prepare error
	ready   bool
}

func (otherCMS) Target() string              { return "other" }
func (otherCMS) Name() string                { return "Other" }
func (otherCMS) New(ports.SiteSpec) bool     { return true }
func (k otherCMS) Ready(ports.SiteSpec) bool { return k.ready }
func (k otherCMS) Prepare(_ context.Context, _ ports.SiteSpec, log io.Writer) error {
	_, _ = io.WriteString(log, "fetched\n")
	return k.prepare
}
func (otherCMS) Blueprint(ports.SiteSpec) ([]byte, error) { return []byte(`{"other":1}`), nil }
func (otherCMS) Args(_ ports.SiteSpec, port int, blueprint string) []string {
	return append(ServerArgs(port, blueprint), "--other")
}
func (otherCMS) Binds() []string { return []string{"/other/files"} }
func (otherCMS) Probe() string   { return "/hello" }
func (otherCMS) Admin() string   { return "/manage" }

func TestAnotherCMSRunsInTheSameEngine(t *testing.T) {
	s := testSpec(t)
	s.Port = 0
	for _, engine := range []Engine{EngineNode, EngineDocker} {
		var got []string
		proc := newFakeProc()
		r := &Runtime{Engine: engine, Kit: otherCMS{ready: true}, Docker: "no-such-docker",
			NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
			DockerCheck: func(context.Context) error { return nil },
			Launch: func(_ string, args []string, _ string, log io.Writer) (Process, error) {
				got = args
				_, _ = io.WriteString(log, ReadyLine)
				return proc, nil
			},
			Ready: func(context.Context, string) bool { return true },
		}
		site, err := r.Start(t.Context(), s)
		if err != nil || site.Target != "other" || site.AdminURL != site.URL+"/manage" || site.State != ports.SiteRunning {
			t.Fatalf("%s: %+v, %v", engine, site, err)
		}
		if !slices.Contains(got, "--other") || slices.Contains(got, "--login") {
			t.Errorf("%s: ran %v", engine, got)
		}
		if bound := slices.Contains(got, "/other/files:/other/files"); bound != (engine == EngineDocker) {
			t.Errorf("%s: the kit's folder bound: %v", engine, bound)
		}
		if bp, err := os.ReadFile(blueprintPath(s.Layout, "other")); err != nil || string(bp) != `{"other":1}` {
			t.Errorf("blueprint %s, %v", bp, err)
		}
		if log, err := os.ReadFile(s.Layout.RuntimeLog("other")); err != nil || !strings.Contains(string(log), "fetched") {
			t.Errorf("log %s, %v", log, err)
		}
		if err := r.StopAll(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
}

func TestAKitThatCannotPrepareStartsNothing(t *testing.T) {
	s := testSpec(t)
	s.Port = 0
	r := &Runtime{Engine: EngineNode, Kit: otherCMS{prepare: errors.New("no internet")},
		NodeVersion: func(context.Context) (string, error) { return "v24.18.0", nil },
		Launch: func(string, []string, string, io.Writer) (Process, error) {
			t.Error("launched")
			return newFakeProc(), nil
		},
	}
	if _, err := r.Start(t.Context(), s); err == nil || !strings.Contains(err.Error(), "Other") || !strings.Contains(err.Error(), "no internet") {
		t.Fatalf("got %v", err)
	}
	if p, err := r.Preflight(t.Context(), s); err != nil || p.Kind != "download" {
		t.Fatalf("preflight = %+v, %v; want a download", p, err)
	}
}
