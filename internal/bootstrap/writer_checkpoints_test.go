package bootstrap

import (
	"archive/zip"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/application/projects"
	"studiora/internal/application/studio"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/presentation/httpbridge"
)

func TestNativeWriterBindingDoesNotExistInBrowserShell(t *testing.T) {
	root := t.TempDir()
	svc, err := Build(Paths{Config: filepath.Join(root, "cfg"), Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()
	found := func(browser bool) bool {
		for _, bound := range checkpointBindings(svc, browser) {
			if journal, ok := bound.Instance().(*studio.WriterCheckpoints); ok && journal != nil {
				return true
			}
		}
		return false
	}
	if !found(false) || !svc.API.Shell().NativeWriter || found(true) || svc.API.Shell().NativeWriter {
		t.Fatal("private writer must be bound only in the native app")
	}
	bridge := httpbridge.New(svc.API)
	listID := httpbridge.ID("studiora/internal/application/studio.WriterCheckpoints.List")
	req := httptest.NewRequest(http.MethodPost, fmt.Sprintf("/call/%d", listID), strings.NewReader(`["p_demo"]`))
	res := httptest.NewRecorder()
	bridge.ServeHTTP(res, req)
	if res.Code != http.StatusNotFound {
		t.Fatalf("browser test bridge can call private writer: %d", res.Code)
	}
}
func TestNativeWriterCheckpointConfiguredOutsideProjectAndCannotEnterWordPressExport(t *testing.T) {
	root := t.TempDir()
	cfg := filepath.Join(root, "cfg")
	ctx := context.Background()
	svc, err := Build(Paths{Config: cfg, Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	defer svc.Shutdown()
	var journal *studio.WriterCheckpoints
	for _, bound := range checkpointBindings(svc, false) {
		if v, ok := bound.Instance().(*studio.WriterCheckpoints); ok {
			journal = v
		}
	}
	if journal == nil {
		t.Fatal("native writer recovery not wired")
	}
	sum, err := svc.API.Create(ctx, projects.CreateRequest{Kind: project.KindSite, Name: "Isolated writer test", Target: "wordpress", StarterID: "simple", ParentDir: root})
	if err != nil {
		t.Fatal(err)
	}
	ws, err := svc.API.LoadWorkspace(ctx, sum.Dir)
	if err != nil {
		t.Fatal(err)
	}
	d := *ws.Design
	d.Pages[0].Nodes = append([]design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Original"}}}, d.Pages[0].Nodes...)
	saved, err := svc.API.SaveDesign(ctx, sum.Dir, d)
	if err != nil || !saved.Saved {
		t.Fatalf("could not seed the project: %v", err)
	}
	primary := filepath.Join(sum.Dir, project.DesignFile)
	initial, err := os.ReadFile(primary)
	if err != nil {
		t.Fatal(err)
	}
	projectID := ws.Manifest.ID
	session, err := journal.Begin(ctx, projectID, "page:"+d.Pages[0].ID+"/0", saved.Design.Revision, saved.Design.Pages[0].Nodes[0])
	if err != nil {
		t.Fatal(err)
	}
	secret := "Synthetic unsaved words kept outside all public exports"
	if err = journal.Capture(session, 1, secret, secret); err != nil {
		t.Fatal(err)
	}
	list, err := journal.List(ctx, projectID)
	if err != nil || len(list) != 1 {
		t.Fatalf("list: %v %v", list, err)
	}
	raw, _ := json.Marshal(list)
	if strings.Contains(string(raw), secret) {
		t.Fatal("metadata exposed the writer body")
	}
	second, err := Build(Paths{Config: cfg, Cache: filepath.Join(root, "cache")}, nopUI{}, nopUI{})
	if err != nil {
		t.Fatal(err)
	}
	defer second.Shutdown()
	if _, err = second.API.LoadWorkspace(ctx, sum.Dir); err != nil {
		t.Fatal(err)
	}
	for _, bound := range checkpointBindings(second, false) {
		if v, ok := bound.Instance().(*studio.WriterCheckpoints); ok {
			journal = v
		}
	}
	reviewed, err := journal.Review(ctx, projectID, session, 1)
	if err != nil || reviewed.Design == nil || reviewed.Design.Pages[0].Nodes[0].Prop("text") != secret {
		t.Fatalf("reopen/review: %v", err)
	}
	if after, err := os.ReadFile(primary); err != nil || string(initial) != string(after) {
		t.Fatal("review wrote the primary")
	}
	result, err := second.API.ExportAs(ctx, sum.Dir, "wordpress")
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Artifacts) < 2 {
		t.Fatal("WordPress content export unavailable")
	}
	for _, file := range result.Artifacts {
		archive, err := zip.OpenReader(file.Path)
		if err != nil {
			t.Fatal(err)
		}
		for _, entry := range archive.File {
			r, err := entry.Open()
			if err != nil {
				archive.Close()
				t.Fatal(err)
			}
			b, err := io.ReadAll(r)
			r.Close()
			if err != nil || strings.Contains(string(b), secret) {
				archive.Close()
				t.Fatalf("private words in output %s: %v", entry.Name, err)
			}
		}
		archive.Close()
	}
}
