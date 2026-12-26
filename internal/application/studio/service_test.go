package studio

import (
	"archive/zip"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
	"time"

	"studiora/internal/adapters/archive"
	"studiora/internal/adapters/fsstore"
	"studiora/internal/adapters/starters"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/application/projects"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	embedded "studiora/starters"
)

var ctx = context.Background()

type clock struct{}

func (clock) Now() time.Time { return time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC) }

type ids struct{ n int }

func (i *ids) New() string { i.n++; return "p" + string(rune('0'+i.n)) }

type recents struct{}

func (recents) List(context.Context) ([]ports.RecentEntry, error) { return nil, nil }
func (recents) Touch(context.Context, ports.RecentEntry) error    { return nil }
func (recents) Forget(context.Context, string) error              { return nil }

type fakeRuntime struct {
	started []ports.SiteSpec
	state   ports.SiteState
}

func (f *fakeRuntime) Check(context.Context) error { return nil }
func (f *fakeRuntime) Start(_ context.Context, s ports.SiteSpec) (ports.Site, error) {
	f.started = append(f.started, s)
	f.state = ports.SiteRunning
	return ports.Site{ProjectID: s.ProjectID, State: ports.SiteRunning, URL: "http://127.0.0.1:1"}, nil
}
func (f *fakeRuntime) Stop(context.Context, string) error { f.state = ports.SiteStopped; return nil }
func (f *fakeRuntime) Status(id string) ports.Site {
	return ports.Site{ProjectID: id, State: f.state}
}
func (f *fakeRuntime) StopAll(context.Context) error { return nil }

type env struct {
	studio   *Service
	projects *projects.Service
	rt       *fakeRuntime
}

func newEnv() env {
	rt := &fakeRuntime{state: ports.SiteStopped}
	reg := registry.New().Add(wordpress.Target{}, rt).Add(html.Target{}, nil)
	for _, p := range registry.Planned {
		reg.Plan(p)
	}
	store := &fsstore.Store{}
	return env{
		studio: &Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}, Settings: store},
		projects: &projects.Service{Store: store, Recents: recents{}, Targets: reg, Clock: clock{}, IDs: &ids{},
			Starters: starters.New(embedded.Designs, embedded.Plugins)},
		rt: rt,
	}
}

func (e env) create(t *testing.T, kind project.Kind, starter string) string {
	t.Helper()
	sum, err := e.projects.Create(ctx, projects.CreateRequest{Kind: kind, Name: "Acme Co", Target: "wordpress", StarterID: starter, ParentDir: t.TempDir()})
	if err != nil {
		t.Fatal(err)
	}
	return sum.Dir
}

func TestLoadListsTargetsHonestly(t *testing.T) {
	e := newEnv()
	w, err := e.studio.Load(ctx, e.create(t, project.KindSite, "simple"))
	if err != nil {
		t.Fatal(err)
	}
	if w.Design == nil || w.Design.Meta.Name != "Acme Co" {
		t.Fatal("design not loaded")
	}
	got := map[string]TargetChoice{}
	for _, c := range w.Targets {
		got[c.ID] = c
	}
	if !got["wordpress"].Usable || !got["wordpress"].Home || !got["html"].Usable || got["joomla"].Usable || got["joomla"].Reason == "" {
		t.Fatalf("choices = %+v", w.Targets)
	}

	pw, err := e.studio.Load(ctx, e.create(t, project.KindPlugin, "wp-block-plugin"))
	if err != nil || pw.Design != nil {
		t.Fatalf("plugin workspace: %v", err)
	}
	for _, c := range pw.Targets {
		if c.ID != "wordpress" && c.Usable {
			t.Errorf("plugin exportable to %s", c.ID)
		}
	}
}

func TestSaveDesignRevisionsAndValidation(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "blank")
	w, _ := e.studio.Load(ctx, dir)
	d := *w.Design
	d.Pages[0].Title = "Welcome"
	res, err := e.studio.SaveDesign(ctx, dir, d)
	if err != nil || res.Design.Revision != d.Revision+1 {
		t.Fatalf("save: %+v %v", res, err)
	}
	if _, err := e.studio.SaveDesign(ctx, dir, d); !errors.Is(err, ports.ErrConflict) {
		t.Fatalf("stale save: %v", err)
	}
	bad := res.Design
	bad.Templates = nil
	var verr *design.ValidationError
	if _, err := e.studio.SaveDesign(ctx, dir, bad); !errors.As(err, &verr) {
		t.Fatalf("invalid save: %v", err)
	}
}

func TestPreviewRendersAndRefreshesOnSave(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, _ := e.studio.Load(ctx, dir)
	id := w.Manifest.ID
	home, err := e.studio.PreviewFile(ctx, id, "index.html")
	if err != nil || !strings.Contains(string(home), "data-studiora=") {
		t.Fatalf("preview: %v", err)
	}
	if _, err := e.studio.PreviewFile(ctx, id, "nope.html"); !IsNotFound(err) {
		t.Fatalf("missing file: %v", err)
	}
	if _, err := e.studio.PreviewFile(ctx, "unknown", "index.html"); !errors.Is(err, ports.ErrNotAProject) {
		t.Fatalf("unknown project: %v", err)
	}
	d := *w.Design
	d.Pages[0].Title = "Brand new title"
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Fresh text"}})
	if _, err := e.studio.SaveDesign(ctx, dir, d); err != nil {
		t.Fatal(err)
	}
	home, _ = e.studio.PreviewFile(ctx, id, "index.html")
	if !strings.Contains(string(home), "Fresh text") {
		t.Fatal("preview not refreshed after save")
	}
}

func TestExportAsEveryUsableTarget(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	for target, kind := range map[string]string{"wordpress": "theme", "html": "site"} {
		res, err := e.studio.ExportAs(ctx, dir, target)
		if err != nil {
			t.Fatalf("%s: %v", target, err)
		}
		want := 1
		if target == "wordpress" {
			want = 2
		}
		if len(res.Artifacts) != want || !strings.HasSuffix(res.Artifacts[0].Path, "acme-co-"+target+"-"+kind+"-0.1.0.zip") {
			t.Fatalf("%s artifacts = %+v", target, res.Artifacts)
		}
		zr, err := zip.OpenReader(res.Artifacts[0].Path)
		if err != nil {
			t.Fatal(err)
		}
		for _, f := range zr.File {
			if !strings.HasPrefix(f.Name, "acme-co/") {
				t.Errorf("%s: %s outside root", target, f.Name)
			}
		}
		zr.Close()
		if target == "wordpress" {
			content := res.Artifacts[1]
			if content.Kind != "content" || !strings.HasSuffix(content.Path, ".zip") {
				t.Fatalf("missing WordPress content bundle: %+v", content)
			}
			zr, err := zip.OpenReader(content.Path)
			if err != nil {
				t.Fatal(err)
			}
			found := false
			for _, f := range zr.File {
				found = found || f.Name == "acme-co-content/content.xml"
			}
			zr.Close()
			if !found {
				t.Fatal("WordPress content bundle does not contain WXR")
			}
		}
	}
	if _, err := e.studio.ExportAs(ctx, dir, "joomla"); !errors.Is(err, ports.ErrNotAvailable) {
		t.Fatalf("planned target: %v", err)
	}
	issues, err := e.studio.Compatibility(ctx, dir, "wordpress")
	if err != nil || len(issues) != 0 {
		t.Fatalf("site → WordPress now supports portable pages: %v %v", issues, err)
	}
}

func TestExportPluginOnlyToItsCMS(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindPlugin, "wp-block-plugin")
	res, err := e.studio.ExportAs(ctx, dir, "wordpress")
	if err != nil || len(res.Artifacts) != 1 || !strings.HasSuffix(res.Artifacts[0].Path, "acme-co-wordpress-plugin-0.1.0.zip") {
		t.Fatalf("plugin export: %+v %v", res, err)
	}
	if _, err := e.studio.ExportAs(ctx, dir, "html"); !errors.Is(err, ports.ErrNotAvailable) {
		t.Fatalf("plugin to html: %v", err)
	}
}

func TestLiveBuildsThenStartsAndRebuildsOnSave(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindTheme, "simple")
	site, err := e.studio.StartLive(ctx, dir)
	if err != nil || site.State != ports.SiteRunning {
		t.Fatalf("start: %+v %v", site, err)
	}
	spec := e.rt.started[0]
	style := filepath.Join(spec.BuildDir, spec.Slug, "style.css")
	if _, err := os.Stat(style); err != nil {
		t.Fatal("theme not built before start")
	}
	if spec.Pins["wordpress"] == "" || spec.Kind != project.KindTheme {
		t.Fatalf("spec = %+v", spec)
	}
	w, _ := e.studio.Load(ctx, dir)
	d := *w.Design
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Live edit"}})
	res, err := e.studio.SaveDesign(ctx, dir, d)
	if err != nil || res.LiveError != "" {
		t.Fatalf("save: %v %s", err, res.LiveError)
	}
	waitRefresh(t, e.studio, dir)
	part, _ := os.ReadFile(filepath.Join(spec.BuildDir, spec.Slug, "parts", d.Parts[0].ID+".html"))
	if !strings.Contains(string(part), "Live edit") {
		t.Fatal("running site not rebuilt on save")
	}
	if err := e.studio.StopLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
}

// A website's live build carries its pages for the running CMS, and a page
// edit reaches them on save. Exports never carry them (content is M3).
func TestLiveBuildCarriesSitePages(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	if _, err := e.studio.StartLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
	spec := e.rt.started[0]
	pages := filepath.Join(spec.BuildDir, spec.Slug+"-content", "pages.json")
	if _, err := os.Stat(pages); err != nil {
		t.Fatal("site pages not in the live build")
	}
	w, _ := e.studio.Load(ctx, dir)
	d := *w.Design
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Page edit"}})
	if res, err := e.studio.SaveDesign(ctx, dir, d); err != nil || res.LiveError != "" {
		t.Fatalf("save: %v %s", err, res.LiveError)
	}
	waitRefresh(t, e.studio, dir)
	raw, _ := os.ReadFile(pages)
	if !strings.Contains(string(raw), "Page edit") {
		t.Fatal("page edit not in the live build")
	}
	res, err := e.studio.ExportAs(ctx, dir, "wordpress")
	if err != nil || len(res.Artifacts) != 2 || res.Artifacts[1].Kind != "content" {
		t.Fatalf("export must keep portable content separate: %+v %v", res, err)
	}
}

func TestLiveUnavailableWithoutRuntime(t *testing.T) {
	e := newEnv()
	sum, err := e.projects.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Static One", Target: "html", StarterID: "blank", ParentDir: t.TempDir()})
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.StartLive(ctx, sum.Dir); !errors.Is(err, ports.ErrNotAvailable) {
		t.Fatalf("got %v", err)
	}
	if st, err := e.studio.LiveStatus(ctx, sum.Dir); err != nil || st.State != ports.SiteStopped {
		t.Fatalf("status %+v %v", st, err)
	}
}

// Targets get the year from the application's clock, so copyright lines
// need no clock inside the pure Compile.
func TestSourceCarriesTheClocksYear(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	m, err := e.studio.Store.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	for _, preview := range []bool{false, true} {
		src, err := e.studio.source(ctx, m, dir, "wordpress", preview, preview)
		if err != nil {
			t.Fatal(err)
		}
		if src.Year != 2026 {
			t.Fatalf("preview=%v: Year = %d, want the clock's 2026", preview, src.Year)
		}
	}
}

func TestExportToAChosenFolder(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	out := t.TempDir()

	// As a folder: the theme's own folder, ready to copy into a CMS.
	res, err := e.studio.ExportTo(ctx, dir, "wordpress", ExportOptions{Folder: true, Dest: out})
	if err != nil {
		t.Fatal(err)
	}
	if len(res.Artifacts) != 2 || res.Artifacts[0].Path != filepath.Join(out, "acme-co") || res.Artifacts[0].Bytes == 0 ||
		res.Artifacts[1].Path != filepath.Join(out, "acme-co-content") || res.Artifacts[1].Kind != "content" {
		t.Fatalf("artifacts = %+v", res.Artifacts)
	}
	if _, err := os.Stat(filepath.Join(out, "acme-co", "style.css")); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(out, "acme-co-content", "content.xml")); err != nil {
		t.Fatal(err)
	}
	// Never over the user's files: the same export again is refused.
	if _, err := e.studio.ExportTo(ctx, dir, "wordpress", ExportOptions{Folder: true, Dest: out}); err == nil {
		t.Fatal("exported over an existing folder")
	}

	// As a zip in the chosen folder, once.
	res, err = e.studio.ExportTo(ctx, dir, "html", ExportOptions{Dest: out})
	if err != nil || len(res.Artifacts) != 1 || filepath.Dir(res.Artifacts[0].Path) != out {
		t.Fatalf("zip %+v %v", res.Artifacts, err)
	}
	if _, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{Dest: out}); err == nil {
		t.Fatal("replaced a zip outside exports/")
	}

	// The project's exports/ folder still takes repeats, as before.
	for range 2 {
		if _, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{}); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{Folder: true}); err != nil {
		t.Fatalf("folder into exports/: %v", err)
	}

	for _, bad := range []string{"relative/path", filepath.Join(out, "missing")} {
		if _, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{Dest: bad}); err == nil {
			t.Errorf("dest %q accepted", bad)
		}
	}
}

func TestExportReportAndStudioChoiceUseTheStoredHomeVersion(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	m, err := e.studio.Store.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	m.Pins[wordpress.ID] = "6.5.9"
	raw, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(project.Layout{Root: dir}.Manifest(), raw, 0600); err != nil {
		t.Fatal(err)
	}
	workspace, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	var note string
	for _, choice := range workspace.Targets {
		if !choice.Home {
			continue
		}
		if choice.TargetVersion != "6.5.9" {
			t.Fatalf("picked destination version %q", choice.TargetVersion)
		}
		for _, cap := range choice.Capabilities {
			if cap.Feature == "node.contact-form" && cap.Support == ports.CapabilityNone {
				note = cap.Note
			}
		}
	}
	if !strings.Contains(note, "6.5.9") {
		t.Fatalf("contact companion support did not reflect the pinned version: %q", note)
	}

	page := &workspace.Design.Pages[0]
	page.Nodes = append(page.Nodes, design.Node{Type: design.NodeContactForm})
	if _, err := e.studio.SaveDesign(ctx, dir, *workspace.Design); err != nil {
		t.Fatal(err)
	}
	issues, err := e.studio.Compatibility(ctx, dir, wordpress.ID)
	if err != nil {
		t.Fatal(err)
	}
	for _, issue := range issues {
		if strings.HasPrefix(issue.Path, "page:"+page.ID+"/") && issue.Message == note {
			return
		}
	}
	t.Fatalf("export did not report the same contact form limit as Studio: %+v", issues)
}

func TestUnfinishedMediaSavesPreviewsAndBlocksPublicExport(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	workspace, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *workspace.Design
	page := &d.Pages[0]
	page.Nodes = append(page.Nodes, design.Node{Type: design.NodeImage})
	owner := fmt.Sprintf("page:%s/%d", page.ID, len(page.Nodes)-1)
	if _, err := e.studio.SaveDesign(ctx, dir, d); err != nil {
		t.Fatalf("save of unfinished image: %v", err)
	}
	preview, err := e.studio.PreviewFile(ctx, workspace.Manifest.ID, "index.html")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(preview), `data-studiora="`+owner+`"`) ||
		!strings.Contains(string(preview), "Choose a picture.") || strings.Contains(string(preview), `<img src=""`) {
		t.Fatalf("incomplete image did not yield a usable, selectable canvas placeholder: %s", preview)
	}
	for _, target := range []string{html.ID, wordpress.ID} {
		issues, err := e.studio.Compatibility(ctx, dir, target)
		if err != nil {
			t.Fatal(err)
		}
		if !slices.ContainsFunc(issues, func(i design.Issue) bool {
			return i.Path == owner && i.Code == "missing-picture" && i.Blocking
		}) {
			t.Fatalf("%s did not explain the unfinished image before export: %v", target, issues)
		}
		if result, err := e.studio.ExportAs(ctx, dir, target); err == nil || len(result.Artifacts) != 0 {
			t.Fatalf("%s exported with an unfinished published image: %+v, %v", target, result, err)
		}
	}
}

func TestStarterSectionCopyRemainsEditableButCannotPublishUnreviewed(t *testing.T) {
	ctx := context.Background()
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	p := &d.Pages[0]
	copy := design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Sample to replace", "sectionSample": "true"}}
	p.Nodes = append(p.Nodes, design.Node{Type: design.NodeGroup, Props: map[string]string{
		"tag": "section", "sectionCategory": "faq", "sectionFrame": "stack",
	}, Children: []design.Node{copy}})
	path := fmt.Sprintf("page:%s/%d/0", p.ID, len(p.Nodes)-1)
	if _, err := e.studio.SaveDesign(ctx, dir, d); err != nil {
		t.Fatalf("unreviewed copy must still be saveable: %v", err)
	}
	preview, err := e.studio.PreviewFile(ctx, w.Manifest.ID, "index.html")
	if err != nil || !strings.Contains(string(preview), "Sample to replace") {
		t.Fatalf("copy must be recoverable in the canvas: %v", err)
	}
	for _, target := range []string{html.ID, wordpress.ID} {
		issues, err := e.studio.Compatibility(ctx, dir, target)
		if err != nil || !slices.ContainsFunc(issues, func(i design.Issue) bool {
			return i.Path == path && i.Code == "section-sample-copy" && i.Blocking
		}) {
			t.Fatalf("%s must identify the exact unreviewed text: %v %v", target, issues, err)
		}
		if res, err := e.studio.ExportAs(ctx, dir, target); err == nil || len(res.Artifacts) != 0 {
			t.Fatalf("%s published unreviewed sample copy: %v %v", target, res, err)
		}
	}
}
