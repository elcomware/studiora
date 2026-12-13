package projects

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"testing"
	"time"

	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/starters"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	embedded "studiora/starters"
)

var ctx = context.Background()

type fakeRecents struct {
	list []ports.RecentEntry
	err  error
}

func (f *fakeRecents) List(context.Context) ([]ports.RecentEntry, error) { return f.list, nil }
func (f *fakeRecents) Touch(_ context.Context, e ports.RecentEntry) error {
	f.list = append([]ports.RecentEntry{e}, f.list...)
	return f.err
}
func (f *fakeRecents) Forget(context.Context, string) error { f.list = nil; return nil }

type clock struct{}

func (clock) Now() time.Time { return time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC) }

type ids struct{}

func (ids) New() string { return "p_fixed" }

func newService() (*Service, *fakeRecents) {
	reg := registry.New().Add(wordpress.Target{}, nil).Add(html.Target{}, nil)
	for _, p := range registry.Planned {
		reg.Plan(p)
	}
	rec := &fakeRecents{}
	return &Service{
		Store: &fsstore.Store{}, Recents: rec, Clock: clock{}, IDs: ids{}, Targets: reg,
		Starters: starters.New(embedded.Designs, embedded.Plugins),
	}, rec
}

func TestCreateSiteWritesNamedDesign(t *testing.T) {
	s, rec := newService()
	parent := t.TempDir()
	sum, err := s.Create(ctx, CreateRequest{Kind: project.KindSite, Name: "Acme Bakery", Target: "wordpress", StarterID: "simple", ParentDir: parent})
	if err != nil {
		t.Fatal(err)
	}
	if sum.Dir != filepath.Join(parent, "acme-bakery") || sum.Manifest.Target != "wordpress" || sum.Manifest.Pins["wordpress"] == "" {
		t.Fatalf("summary = %+v", sum)
	}
	d, err := (&fsstore.Store{}).LoadDesign(ctx, project.Layout{Root: sum.Dir})
	if err != nil || d.Meta.Name != "Acme Bakery" || d.Validate() != nil {
		t.Fatalf("design: %+v %v", d.Meta, err)
	}
	if len(rec.list) != 1 || rec.list[0].Dir != sum.Dir {
		t.Fatal("not recorded as recent")
	}
}

// A starter's assets (Restaurant's logo) become the new project's design
// assets, so its design opens and exports with them.
func TestCreateCopiesStarterAssets(t *testing.T) {
	s, _ := newService()
	sum, err := s.Create(ctx, CreateRequest{Kind: project.KindTheme, Name: "Juniper", Target: "wordpress", StarterID: "restaurant", ParentDir: t.TempDir()})
	if err != nil {
		t.Fatal(err)
	}
	logo, err := os.ReadFile(filepath.Join(sum.Dir, "design", "assets", "juniper-mark.svg"))
	if err != nil || !bytes.HasPrefix(logo, []byte("<svg")) {
		t.Fatalf("logo not copied: %v", err)
	}
	d, err := (&fsstore.Store{}).LoadDesign(ctx, project.Layout{Root: sum.Dir})
	if err != nil || d.AssetUses("juniper-mark.svg") == 0 {
		t.Fatalf("the design should use the copied logo: %v", err)
	}
	st := ports.Starter{Info: ports.StarterInfo{ID: "bad"}, Design: &d, Files: map[string][]byte{"assets/../x.svg": nil}}
	if _, err := initialFiles(nil, st, sum.Manifest); err == nil {
		t.Error("a starter file outside design/assets must be refused")
	}
}

func TestCreatePluginPersonalises(t *testing.T) {
	s, _ := newService()
	sum, err := s.Create(ctx, CreateRequest{Kind: project.KindPlugin, Name: "Acme Blocks", Target: "wordpress", StarterID: "wp-block-plugin", ParentDir: t.TempDir()})
	if err != nil {
		t.Fatal(err)
	}
	main, err := os.ReadFile(filepath.Join(sum.Dir, "plugin", "plugin.php"))
	if err != nil || !regexp.MustCompile(`Plugin Name:\s+Acme Blocks`).Match(main) {
		t.Fatalf("plugin.php: %v\n%s", err, main)
	}
}

func TestCreateRefusals(t *testing.T) {
	s, _ := newService()
	dir := t.TempDir()
	cases := []struct {
		name string
		req  CreateRequest
		want error
	}{
		{"no folder", CreateRequest{Kind: project.KindSite, Name: "A", Target: "wordpress", StarterID: "blank"}, ErrParentRequired},
		{"relative folder", CreateRequest{Kind: project.KindSite, Name: "A", Target: "wordpress", StarterID: "blank", ParentDir: "Sites"}, ErrParentNotAbsolute},
		{"planned target", CreateRequest{Kind: project.KindSite, Name: "A", Target: "drupal", StarterID: "blank", ParentDir: dir}, ports.ErrNotAvailable},
		{"unknown target", CreateRequest{Kind: project.KindSite, Name: "A", Target: "nope", StarterID: "blank", ParentDir: dir}, ports.ErrUnknownTarget},
		{"html plugin", CreateRequest{Kind: project.KindPlugin, Name: "A", Target: "html", StarterID: "wp-block-plugin", ParentDir: dir}, ErrKindUnsupported},
		{"design starter for plugin", CreateRequest{Kind: project.KindPlugin, Name: "A", Target: "wordpress", StarterID: "blank", ParentDir: dir}, ErrStarterMismatch},
		{"plugin starter for theme", CreateRequest{Kind: project.KindTheme, Name: "A", Target: "wordpress", StarterID: "wp-block-plugin", ParentDir: dir}, ErrStarterMismatch},
		{"bad name", CreateRequest{Kind: project.KindSite, Name: "  ", Target: "wordpress", StarterID: "blank", ParentDir: dir}, project.ErrNameRequired},
	}
	for _, c := range cases {
		if _, err := s.Create(ctx, c.req); !errors.Is(err, c.want) {
			t.Errorf("%s: got %v, want %v", c.name, err, c.want)
		}
	}
	if entries, _ := os.ReadDir(dir); len(entries) != 0 {
		t.Fatalf("refused creates left %d entries", len(entries))
	}
}

func TestCreateSurvivesRecentsFailure(t *testing.T) {
	s, rec := newService()
	rec.err = errors.New("disk full")
	if _, err := s.Create(ctx, CreateRequest{Kind: project.KindTheme, Name: "Ab", Target: "html", StarterID: "blank", ParentDir: t.TempDir()}); err != nil {
		t.Fatal(err)
	}
}

func TestOpenAndPreview(t *testing.T) {
	s, _ := newService()
	if _, err := s.Open(ctx, t.TempDir()); !errors.Is(err, ports.ErrNotAProject) {
		t.Fatalf("got %v", err)
	}
	slug, dir := s.Preview(CreateRequest{Name: "Hello World", ParentDir: "/x"})
	if slug != "hello-world" || dir != filepath.Join("/x", "hello-world") {
		t.Fatal(slug, dir)
	}
	if _, dir := s.Preview(CreateRequest{Name: "A"}); dir != "" {
		t.Fatal("no parent, no dir")
	}
}
