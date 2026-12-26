package desktop

import (
	"context"
	"encoding/base64"
	"io"
	"net/http"
	"net/http/httptest"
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
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	embedded "studiora/starters"
)

var ctx = context.Background()

type clock struct{}

func (clock) Now() time.Time { return time.Date(2026, 12, 12, 0, 0, 0, 0, time.UTC) }

type ids struct{}

func (ids) New() string { return "p_test" }

type recents struct{}

func (recents) List(context.Context) ([]ports.RecentEntry, error) { return nil, nil }
func (recents) Touch(context.Context, ports.RecentEntry) error    { return nil }
func (recents) Forget(context.Context, string) error              { return nil }

type fakeUI struct {
	browser []string
	folders []string
}

func (f *fakeUI) OpenBrowser(url string) error        { f.browser = append(f.browser, url); return nil }
func (f *fakeUI) ChooseFolder(string) (string, error) { return "", nil }

func (f *fakeUI) OpenFolder(path string) error { f.folders = append(f.folders, path); return nil }

func newAPI() (*API, *fakeUI) {
	reg := registry.New().Add(wordpress.Target{}, nil).Add(html.Target{}, nil)
	for _, p := range registry.Planned {
		reg.Plan(p)
	}
	store := &fsstore.Store{}
	ui := &fakeUI{}
	return &API{
		Projects: &projects.Service{Store: store, Recents: recents{}, Targets: reg, Clock: clock{}, IDs: ids{},
			Starters: starters.New(embedded.Designs, embedded.Plugins)},
		Studio:  &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}},
		Windows: ui, Dialogs: ui,
	}, ui
}

func create(t *testing.T, a *API) string {
	t.Helper()
	sum, err := a.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Acme", Target: "wordpress", StarterID: "simple", ParentDir: t.TempDir()})
	if err != nil {
		t.Fatal(err)
	}
	return sum.Dir
}

func TestCatalogues(t *testing.T) {
	a, _ := newAPI()
	if len(a.Kinds()) != 3 || a.Kinds()[2].Portable {
		t.Fatal("kinds: plugin must be marked not portable")
	}
	if len(a.Targets()) < 3 || len(a.Starters()) < 3 {
		t.Fatal("catalogues not wired")
	}
	if list, err := a.Recent(ctx); err != nil || list == nil {
		t.Fatal("recent must be an empty list, not null")
	}
}

// OpenStudio only checks the project and records it as recent: Studio is
// shown in the app's one window, never a second one (ADR 0010).
func TestOpenStudioChecksTheProject(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	sum, err := a.OpenStudio(ctx, dir)
	if err != nil || sum.Dir != dir {
		t.Fatalf("open: %+v %v", sum, err)
	}
	if _, err := a.OpenStudio(ctx, t.TempDir()); err == nil {
		t.Fatal("a folder that is not a project must be refused")
	}
	if a.Shell().Browser {
		t.Fatal("desktop shell reported as browser")
	}
	a.WindowBar = true
	if !a.Shell().WindowBar {
		t.Fatal("a window without a system bar must be reported")
	}
	a.Browser = true
	if !a.Shell().Browser || a.Shell().WindowBar {
		t.Fatal("the browser shell must be reported, without a window bar")
	}
}

func TestSaveOutcomes(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	w, err := a.LoadWorkspace(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *w.Design
	out, err := a.SaveDesign(ctx, dir, d)
	if err != nil || !out.Saved || out.Design.Revision != d.Revision+1 {
		t.Fatalf("save: %+v %v", out, err)
	}
	if out, _ := a.SaveDesign(ctx, dir, d); !out.Conflict || out.Saved {
		t.Fatalf("stale save: %+v", out)
	}
	bad := *out.Design
	bad.Pages[0].Nodes = append(bad.Pages[0].Nodes, bad.Pages[0].Nodes...)
	bad.Pages[0].Nodes[0].Type = "marquee"
	if out, _ := a.SaveDesign(ctx, dir, bad); out.Saved || len(out.Issues) == 0 || out.Issues[0].Path == "" {
		t.Fatalf("invalid save: %+v", out)
	}
}

func TestPreviewHandler(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	w, _ := a.LoadWorkspace(ctx, dir)
	h := PreviewHandler{Studio: a.Studio}
	get := func(p string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, p, nil))
		return rec
	}
	rec := get(PreviewURL(w.Manifest.ID, ""))
	if rec.Code != 200 || !strings.Contains(rec.Body.String(), "data-studiora") {
		t.Fatalf("home: %d", rec.Code)
	}
	if csp := rec.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'none'") {
		t.Fatalf("csp = %q", csp)
	}
	if rec := get(PreviewURL(w.Manifest.ID, "about/")); rec.Code != 200 {
		t.Fatalf("about: %d", rec.Code)
	}
	if rec := get(PreviewURL(w.Manifest.ID, "studiora.css")); !strings.HasPrefix(rec.Header().Get("Content-Type"), "text/css") {
		t.Fatalf("css type %q", rec.Header().Get("Content-Type"))
	}
	for _, p := range []string{"/preview/unknown/", "/preview/" + w.Manifest.ID + "/../../etc/passwd", "/preview/" + w.Manifest.ID + "/nope.html", "/preview/"} {
		if rec := get(p); rec.Code != http.StatusNotFound {
			t.Errorf("%s: %d", p, rec.Code)
		}
	}
	rec = httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, PreviewURL(w.Manifest.ID, ""), nil))
	if rec.Code != http.StatusMethodNotAllowed {
		t.Fatalf("post: %d", rec.Code)
	}
}

// The gallery (R14) shows each design starter as the canvas renders it,
// under the same no-script policy; plugin starters have no preview.
func TestStarterPreviewHandler(t *testing.T) {
	a, _ := newAPI()
	h := StarterPreviewHandler{Projects: a.Projects}
	get := func(p string) *httptest.ResponseRecorder {
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, p, nil))
		return rec
	}
	rec := get("/starter-preview/restaurant/")
	if rec.Code != 200 || !strings.Contains(rec.Body.String(), `src="assets/juniper-mark.svg"`) {
		t.Fatalf("restaurant: %d %.300s", rec.Code, rec.Body.String())
	}
	if csp := rec.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'none'") {
		t.Fatalf("csp = %q", csp)
	}
	if rec := get("/starter-preview/restaurant/assets/juniper-mark.svg"); rec.Code != 200 || !strings.HasPrefix(rec.Body.String(), "<svg") {
		t.Fatalf("starter asset: %d", rec.Code)
	}
	for _, p := range []string{"/starter-preview/wp-block-plugin/", "/starter-preview/nope/", "/starter-preview/simple/../x", "/starter-preview/simple/missing.html"} {
		if rec := get(p); rec.Code != http.StatusNotFound {
			t.Errorf("%s: %d", p, rec.Code)
		}
	}
}

func TestOpenLiveOnlyLoopback(t *testing.T) {
	a, ui := newAPI()
	if err := a.OpenLive("http://127.0.0.1:9400/"); err != nil || len(ui.browser) != 1 {
		t.Fatal("loopback refused")
	}
	for _, bad := range []string{"https://example.com", "file:///etc/passwd", "http://evil.com", "javascript:alert(1)"} {
		if a.OpenLive(bad) == nil {
			t.Errorf("%s allowed", bad)
		}
	}
}

func TestExportAsThroughAPI(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	res, err := a.ExportAs(ctx, dir, "html")
	if err != nil || len(res.Artifacts) != 1 {
		t.Fatalf("export: %+v %v", res, err)
	}
	out := t.TempDir()
	res, err = a.ExportTo(ctx, dir, "html", studio.ExportOptions{Folder: true, Dest: out})
	if err != nil || len(res.Artifacts) != 1 || filepath.Dir(res.Artifacts[0].Path) != out {
		t.Fatalf("export to folder: %+v %v", res, err)
	}
	if issues, err := a.Compatibility(ctx, dir, "wordpress"); err != nil || issues == nil {
		t.Fatalf("compat: %v", err)
	}
	if c := a.CheckLive(ctx, dir); c.OK || c.Message == "" {
		t.Fatal("no runtime registered: live must report why it is unavailable")
	}
}

type fakeRuntime struct{ running map[string]bool }

func (f *fakeRuntime) Check(context.Context) error { return nil }
func (f *fakeRuntime) Start(_ context.Context, s ports.SiteSpec) (ports.Site, error) {
	f.running[s.ProjectID] = true
	return ports.Site{ProjectID: s.ProjectID, State: ports.SiteRunning, URL: "http://127.0.0.1:1"}, nil
}
func (f *fakeRuntime) Stop(_ context.Context, id string) error { delete(f.running, id); return nil }
func (f *fakeRuntime) Status(id string) ports.Site {
	if f.running[id] {
		return ports.Site{ProjectID: id, State: ports.SiteRunning}
	}
	return ports.Site{ProjectID: id, State: ports.SiteStopped}
}
func (f *fakeRuntime) StopAll(context.Context) error { f.running = map[string]bool{}; return nil }

// Leaving Studio stops the project's live site through StopLive.
func TestLeavingStudioStopsLiveSite(t *testing.T) {
	rt := &fakeRuntime{running: map[string]bool{}}
	reg := registry.New().Add(wordpress.Target{}, rt).Add(html.Target{}, nil)
	store := &fsstore.Store{}
	ui := &fakeUI{}
	a := &API{
		Projects: &projects.Service{Store: store, Recents: recents{}, Targets: reg, Clock: clock{}, IDs: ids{},
			Starters: starters.New(embedded.Designs, embedded.Plugins)},
		Studio:  &studio.Service{Store: store, Designs: store, Targets: reg, Archiver: archive.Zip{}, Clock: clock{}},
		Windows: ui, Dialogs: ui,
	}
	dir := create(t, a)
	w, err := a.LoadWorkspace(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	if site, err := a.StartLive(ctx, dir); err != nil || site.State != ports.SiteRunning {
		t.Fatalf("start: %+v %v", site, err)
	}
	if err := a.StopLive(ctx, dir); err != nil {
		t.Fatal(err)
	}
	if rt.running[w.Manifest.ID] {
		t.Fatal("leaving Studio left its site running")
	}
	// Leaving Studio always calls StopLive; with no site running it is a no-op.
	if err := a.StopLive(ctx, dir); err != nil {
		t.Fatalf("stop with nothing running: %v", err)
	}
}

// An uploaded image is served on the canvas like the rest of the preview:
// with its image type and the no-script CSP, so even an SVG opened on its
// own cannot run code in Studio's origin.
func TestAssetsThroughAPI(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	w, _ := a.LoadWorkspace(ctx, dir)
	svg := []byte(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 4"><rect width="4" height="4"/></svg>`)
	got, err := a.AddAsset(ctx, dir, "Logo.svg", svg)
	if err != nil || got.Name != "logo.svg" {
		t.Fatalf("AddAsset = %+v, %v", got, err)
	}
	rec := httptest.NewRecorder()
	PreviewHandler{Studio: a.Studio}.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, PreviewURL(w.Manifest.ID, "assets/logo.svg"), nil))
	if rec.Code != 200 || rec.Header().Get("Content-Type") != "image/svg+xml" {
		t.Fatalf("served %d %q", rec.Code, rec.Header().Get("Content-Type"))
	}
	if csp := rec.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "script-src 'none'") {
		t.Fatalf("csp = %q", csp)
	}
	if list, err := a.Assets(ctx, dir); err != nil || len(list) != 1 {
		t.Fatalf("Assets = %+v, %v", list, err)
	}
	if err := a.RemoveAsset(ctx, dir, "logo.svg"); err != nil {
		t.Fatal(err)
	}
}

type readsPreviewStore struct {
	ports.ProjectStore
	bulkReads int
	opened    []string
	bytesRead int
	closed    int
}

type countedPreviewMedia struct {
	io.ReadSeekCloser
	store *readsPreviewStore
}

func (m countedPreviewMedia) Read(p []byte) (int, error) {
	n, err := m.ReadSeekCloser.Read(p)
	m.store.bytesRead += n
	return n, err
}

func (m countedPreviewMedia) Close() error {
	m.store.closed++
	return m.ReadSeekCloser.Close()
}

func (s *readsPreviewStore) OpenMedia(ctx context.Context, l project.Layout, name string) (io.ReadSeekCloser, error) {
	s.opened = append(s.opened, name)
	file, err := s.ProjectStore.OpenMedia(ctx, l, name)
	if err != nil {
		return nil, err
	}
	return countedPreviewMedia{file, s}, nil
}

func (s *readsPreviewStore) ReadTree(ctx context.Context, dir string) (map[string][]byte, error) {
	s.bulkReads++
	return s.ProjectStore.ReadTree(ctx, dir)
}

func TestPreviewStreamsOnlyRequestedMediaRange(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	w, err := a.LoadWorkspace(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	folder := (project.Layout{Root: dir}).Assets()
	if err := os.WriteFile(filepath.Join(folder, "first.mp4"), []byte("0123456789abcdef"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(folder, "second.mp4"), []byte("not requested"), 0o600); err != nil {
		t.Fatal(err)
	}
	wrapped := &readsPreviewStore{ProjectStore: a.Studio.Store}
	a.Studio.Store = wrapped
	req := httptest.NewRequest(http.MethodGet, PreviewURL(w.Manifest.ID, "assets/first.mp4"), nil)
	req.Header.Set("Range", "bytes=4-7")
	rec := httptest.NewRecorder()
	PreviewHandler{Studio: a.Studio}.ServeHTTP(rec, req)
	if rec.Code != http.StatusPartialContent || rec.Body.String() != "4567" ||
		rec.Header().Get("Content-Range") != "bytes 4-7/16" || rec.Header().Get("Content-Type") != "video/mp4" {
		t.Fatalf("range returned %d, %q, headers %v", rec.Code, rec.Body.String(), rec.Header())
	}
	if wrapped.bulkReads != 0 || !slices.Equal(wrapped.opened, []string{"first.mp4"}) || wrapped.bytesRead != 4 || wrapped.closed != 1 {
		t.Fatalf("range touched %d trees, opened %q, read %d bytes and closed %d handles; want 0, [first.mp4], 4 and 1",
			wrapped.bulkReads, wrapped.opened, wrapped.bytesRead, wrapped.closed)
	}
}

func TestPreviewServesMediaTypes(t *testing.T) {
	for name, want := range map[string]string{"assets/clip.mp4": "video/mp4", "assets/clip.webm": "video/webm", "assets/local.woff2": "font/woff2", "studiora.css": "text/css; charset=utf-8"} {
		rec := httptest.NewRecorder()
		servePreview(rec, name, nil)
		if got := rec.Header().Get("Content-Type"); got != want {
			t.Errorf("%s: %q, want %q", name, got, want)
		}
	}
}

func TestDesignHistoryThroughAPI(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	v, err := a.SaveVersion(ctx, dir, "First")
	if err != nil {
		t.Fatal(err)
	}
	if ch, err := a.CompareVersion(ctx, dir, v.ID); err != nil || len(ch) != 0 {
		t.Fatalf("compare unchanged = %+v, %v", ch, err)
	}
	doc, err := a.RestoreVersion(ctx, dir, v.ID)
	if err != nil || doc.Revision == 0 {
		t.Fatalf("restore = %d, %v", doc.Revision, err)
	}
	vs, err := a.Versions(ctx, dir)
	if err != nil || len(vs) != 2 {
		t.Fatalf("versions = %+v, %v", vs, err)
	}
	if err := a.DeleteVersion(ctx, dir, v.ID); err != nil {
		t.Fatal(err)
	}
}

func TestLibraryThroughAPI(t *testing.T) {
	a, _ := newAPI()
	a.Studio.Library = t.TempDir()
	dir := create(t, a)
	item, err := a.SaveToLibrary(ctx, dir, "Hello", design.Node{Type: design.NodeParagraph, Props: map[string]string{"text": "Hi"}})
	if err != nil {
		t.Fatal(err)
	}
	if items, err := a.LibraryItems(ctx); err != nil || len(items) != 1 {
		t.Fatalf("items = %+v, %v", items, err)
	}
	if n, err := a.InsertFromLibrary(ctx, dir, item.ID); err != nil || n.Props["text"] != "Hi" {
		t.Fatalf("insert = %+v, %v", n, err)
	}
	if err := a.RemoveFromLibrary(ctx, item.ID); err != nil {
		t.Fatal(err)
	}
}

func TestOpenExportFolderOnlyUsesAnActualNativeExport(t *testing.T) {
	a, ui := newAPI()
	dir := create(t, a)
	guess := project.Layout{Root: dir}.Exports()
	if err := a.OpenExportFolder(dir, guess); err == nil || len(ui.folders) != 0 {
		t.Fatalf("opened a folder before a successful export: %v %v", err, ui.folders)
	}
	result, err := a.ExportAs(ctx, dir, html.ID)
	if err != nil || result.Folder == "" {
		t.Fatalf("the export did not return its real destination: %+v %v", result, err)
	}
	if err := a.OpenExportFolder(dir, t.TempDir()); err == nil || len(ui.folders) != 0 {
		t.Fatalf("opened an unrelated local directory: %v %v", err, ui.folders)
	}
	a.Browser = true
	if err := a.OpenExportFolder(dir, result.Folder); err == nil || len(ui.folders) != 0 {
		t.Fatalf("browser mode got native shell access: %v %v", err, ui.folders)
	}
	a.Browser = false
	if err := a.OpenExportFolder(dir, result.Folder); err != nil || len(ui.folders) != 1 || ui.folders[0] != result.Folder {
		t.Fatalf("expected one native folder action on the export destination: %v %v", err, ui.folders)
	}
}

func TestManagedDownloadThroughAPIIsNotAnOrdinaryPreviewAsset(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	project, err := a.LoadWorkspace(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	valid, err := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNw7wgBAAI9ASRwZc/nAAAAAElFTkSuQmCC")
	if err != nil {
		t.Fatal(err)
	}
	file, err := a.AddDownloadFile(ctx, dir, "Proof.png", valid)
	if err != nil || file.Name != "proof.png" {
		t.Fatalf("download candidate: %+v %v", file, err)
	}
	list, err := a.DownloadFiles(ctx, dir)
	if err != nil || len(list) != 1 || list[0].Size != int64(len(valid)) {
		t.Fatalf("download inventory: %+v %v", list, err)
	}
	for _, route := range []string{"downloads/proof.png", "assets/proof.png"} {
		rec := httptest.NewRecorder()
		PreviewHandler{Studio: a.Studio}.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, PreviewURL(project.Manifest.ID, route), nil))
		if rec.Code != http.StatusNotFound {
			t.Errorf("private file route %s served %d", route, rec.Code)
		}
	}
}

func TestSavedSectionGapThroughAPI(t *testing.T) {
	a, _ := newAPI()
	a.Studio.Library = t.TempDir()
	dir := create(t, a)
	w, err := a.LoadWorkspace(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	section := func(anchor string) design.Node {
		return design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "anchor": anchor}}
	}
	w.Design.Pages[0].Nodes = []design.Node{section("first"), section("last")}
	original, err := a.SaveDesign(ctx, dir, *w.Design)
	if err != nil || !original.Saved {
		t.Fatalf("setup save: %+v %v", original, err)
	}
	item, err := a.SaveToLibrary(ctx, dir, "Reusable", section("middle"))
	if err != nil {
		t.Fatal(err)
	}
	list, err := a.OrdinaryLibrarySections(ctx)
	if err != nil || len(list) != 1 || list[0].ID != item.ID {
		t.Fatalf("picker inventory: %+v %v", list, err)
	}
	page, rev := original.Design.Pages[0].ID, original.Design.Revision
	stale, err := a.CommitLibrarySectionAtGap(ctx, dir, item.ID, page, 1, rev-1)
	if err != nil || stale.Saved || !stale.Conflict {
		t.Fatalf("stale contract: %+v %v", stale, err)
	}
	applied, err := a.CommitLibrarySectionAtGap(ctx, dir, item.ID, page, 1, rev)
	if err != nil || !applied.Saved || applied.Design == nil || applied.Design.Revision != rev+1 {
		t.Fatalf("successful contract: %+v %v", applied, err)
	}
	nodes := applied.Design.Pages[0].Nodes
	if len(nodes) != 3 || nodes[1].Prop("anchor") != "middle" {
		t.Fatalf("unexpected receipt content: %+v", nodes)
	}
}
