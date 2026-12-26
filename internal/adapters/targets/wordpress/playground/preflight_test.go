package playground

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"studiora/internal/ports"
)

func TestPreflightChecksColdAndWarmCacheWithoutPreparingIt(t *testing.T) {
	hideArchives(t)
	cache := t.TempDir()
	r := &Runtime{Engine: EngineDocker, CacheDir: cache, DockerCheck: func(context.Context) error { return nil }}
	spec := ports.SiteSpec{ProjectID: "fixture", Pins: map[string]string{"wordpress": "7.2"}}

	cold, err := r.Preflight(t.Context(), spec)
	if err != nil || cold.Kind != "download" || cold.ApproximateBytes != 0 {
		t.Fatalf("cold cache should be reported without inventing a size: %+v, %v", cold, err)
	}
	if entries, err := os.ReadDir(cache); err != nil || len(entries) != 0 {
		t.Fatalf("preflight wrote to cache or could not read it: %v, %v", entries, err)
	}
	archive, legacy := r.archivePaths(EngineDocker, "7.2")
	if err := os.MkdirAll(filepath.Dir(archive), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(legacy[0], []byte("fixture"), 0o600); err != nil {
		t.Fatal(err)
	}
	r.prepared = map[previewCacheKey]bool{r.previewKey(EngineDocker, "7.2"): true}
	warm, err := r.Preflight(t.Context(), spec)
	if err != nil || warm.Kind != "" {
		t.Fatalf("a proven engine and complete legacy archive should be warm: %+v, %v", warm, err)
	}
	if _, err := os.Stat(archive); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("preflight must not migrate/link the legacy file: %v", err)
	}
	if err := os.Remove(legacy[0]); err != nil {
		t.Fatal(err)
	}
	again, err := r.Preflight(t.Context(), spec)
	if err != nil || again.Kind != "download" {
		t.Fatalf("loss of the cached archive should invalidate the warm result: %+v, %v", again, err)
	}
}

func TestPreflightPreservesDiagnosticAndStableRuntimeCode(t *testing.T) {
	r := &Runtime{Engine: EngineDocker, DockerCheck: func(context.Context) error {
		return errors.New("docker: connection refused: fixture")
	}}
	_, err := r.Preflight(t.Context(), ports.SiteSpec{})
	var problem *ports.LiveProblem
	if !errors.As(err, &problem) || problem.Code != ports.LiveRuntimeRequired ||
		!errors.Is(err, ErrNodeMissing) || problem.Err.Error() != err.Error() || len(problem.Tools) != 1 || problem.Tools[0] != "Docker" {
		t.Fatalf("expected structured prerequisite and uncropped original detail, got %v", err)
	}
}
