//go:build fresh

// Package fresh proves the promise end to end for every project kind: what
// Studiora exports for WordPress (a theme compiled from the neutral design,
// or a plugin) installs and works on a stock WordPress that has never run
// Studiora or Playground.
//
//	go test -tags fresh -count=1 -v ./tests/fresh/
//
// Requires Docker. Uses the application services and real adapters; the
// live runtime is not involved because the target is a different WordPress.
package fresh

import (
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"testing"
	"time"

	"studiora/internal/adapters/archive"
	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/recents"
	"studiora/internal/adapters/starters"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/project"
	embedded "studiora/starters"
)

type clock struct{}

func (clock) Now() time.Time { return time.Now() }

type ids struct{}

func (ids) New() string { return "p_fresh" }

func repoRoot() string {
	_, file, _, _ := runtime.Caller(0)
	return filepath.Join(filepath.Dir(file), "..", "..")
}

func TestExportsWorkOnFreshWordPress(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("docker not installed")
	}
	root := repoRoot()
	companion := filepath.Join(root, "internal", "adapters", "targets", "wordpress", "companion", "studiora")

	cases := []struct {
		kind    project.Kind
		starter string
		install string // what verify.sh installs
		expect  string // must appear on the front page
	}{
		{project.KindSite, "blank", "theme", "wp-block-site-title"},
		{project.KindTheme, "simple", "theme", `href="/about/"`},
		{project.KindPlugin, "wp-block-plugin", "plugin", ""},
	}
	for _, c := range cases {
		t.Run(string(c.kind)+"/"+c.starter, func(t *testing.T) {
			ctx := context.Background()
			reg := registry.New().Add(wordpress.Target{}, nil).Add(html.Target{}, nil)
			store := &fsstore.Store{}
			ps := &projects.Service{
				Store: store, Recents: &recents.File{Path: filepath.Join(t.TempDir(), "r.json")},
				Starters: starters.New(embedded.Designs, embedded.Plugins), Targets: reg, Clock: clock{}, IDs: ids{},
			}
			sum, err := ps.Create(ctx, projects.CreateRequest{
				Kind: c.kind, Name: "Fresh " + string(c.kind), Target: wordpress.ID, StarterID: c.starter, ParentDir: t.TempDir(),
			})
			if err != nil {
				t.Fatal(err)
			}
			ss := &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}}
			res, err := ss.ExportAs(ctx, sum.Dir, wordpress.ID)
			if err != nil {
				t.Fatal(err)
			}
			if len(res.Artifacts) != 1 {
				t.Fatalf("artifacts = %+v", res.Artifacts)
			}
			cmd := exec.CommandContext(ctx, filepath.Join(root, "tests", "fresh", "verify.sh"), c.install, res.Artifacts[0].Path, companion, c.expect)
			cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
			if err := cmd.Run(); err != nil {
				t.Fatalf("fresh WordPress verification failed: %v", err)
			}
		})
	}
}
