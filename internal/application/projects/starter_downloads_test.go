package projects

import (
	"bytes"
	"encoding/json"
	"errors"
	"io/fs"
	"os"
	"path/filepath"
	"testing"
	"testing/fstest"

	"studiora/internal/adapters/starters"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	embedded "studiora/starters"
)

func starterFixture(t *testing.T, files fstest.MapFS) fstest.MapFS {
	t.Helper()
	raw, e := fs.ReadFile(embedded.Designs, "designs/simple.json")
	if e != nil {
		t.Fatal(e)
	}
	var d design.Document
	if e = json.Unmarshal(raw, &d); e != nil {
		t.Fatal(e)
	}
	d.Schema = 13
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["series.pdf"]`}})
	raw, e = json.Marshal(d)
	if e != nil {
		t.Fatal(e)
	}
	files["designs/simple.json"] = &fstest.MapFile{Data: raw}
	files["designs/simple/starter.json"] = &fstest.MapFile{Data: []byte(`{"name":"Simple business"}`)}
	return files
}

func TestManagedStarterDownloadsIndependentAndValidated(t *testing.T) {
	pdf := []byte("%PDF-1.4\n1 0 obj\n<<>>\nendobj\nxref\n0 1\n0000000000 65535 f\ntrailer\n<< /Size 1 >>\nstartxref\n29\n%%EOF\n")
	// Derive xref location from the same payload, not a magic unrelated offset.
	idx := bytes.Index(pdf, []byte("\nxref")) + 1
	if idx != 29 {
		t.Fatalf("fixture offset %d", idx)
	}
	for _, tc := range []struct {
		name string
		have fstest.MapFS
		want bool
	}{
		{"private seeds", fstest.MapFS{"designs/simple/downloads/series.pdf": {Data: pdf}}, true},
		{"missing selected", fstest.MapFS{}, false},
		{"malformed file", fstest.MapFS{"designs/simple/downloads/series.pdf": {Data: []byte("<html>")}}, false},
		{"unreferenced file", fstest.MapFS{"designs/simple/downloads/series.pdf": {Data: pdf}, "designs/simple/downloads/other.pdf": {Data: pdf}}, false},
		{"subfolder", fstest.MapFS{"designs/simple/downloads/sub/series.pdf": {Data: pdf}}, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			s, _ := newService()
			s.Starters = starters.New(starterFixture(t, tc.have), embedded.Plugins)
			parent := t.TempDir()
			req := CreateRequest{Kind: project.KindSite, Name: "My first fixture", Target: "html", StarterID: "simple", ParentDir: parent}
			a, e := s.Create(ctx, req)
			if (e == nil) != tc.want {
				t.Fatalf("create got %v, want success %v", e, tc.want)
			}
			if !tc.want {
				if _, e := fs.Stat(os.DirFS(parent), "my-first-fixture"); !errors.Is(e, fs.ErrNotExist) {
					t.Fatalf("unexpected project directory: %v", e)
				}
				return
			}
			req.Name = "Second fixture"
			b, e := s.Create(ctx, req)
			if e != nil {
				t.Fatal(e)
			}
			first, second := filepath.Join(a.Dir, "design/downloads/series.pdf"), filepath.Join(b.Dir, "design/downloads/series.pdf")
			verifyStarterPDF(t, first, pdf)
			verifyStarterPDF(t, second, pdf)
			if e = os.WriteFile(first, []byte("independent"), 0600); e != nil {
				t.Fatal(e)
			}
			verifyStarterPDF(t, second, pdf)
		})
	}
}
func verifyStarterPDF(t *testing.T, path string, want []byte) {
	t.Helper()
	raw, e := os.ReadFile(path)
	if e != nil || !bytes.Equal(raw, want) {
		t.Fatalf("managed bytes %v, equal: %v", e, bytes.Equal(raw, want))
	}
	f, e := os.Stat(path)
	if e != nil || f.Mode().Perm() != 0600 {
		t.Fatalf("not private: %v", e)
	}
}
