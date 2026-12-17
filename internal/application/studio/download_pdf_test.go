package studio

import (
	"archive/zip"
	"bytes"
	"encoding/base64"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func managedPDFFixture(t *testing.T) []byte {
	t.Helper()
	encoded, err := os.ReadFile("testdata/managed-download.pdf.b64")
	if err != nil {
		t.Fatal(err)
	}
	data, err := base64.StdEncoding.DecodeString(strings.TrimSpace(string(encoded)))
	if err != nil {
		t.Fatal(err)
	}
	return data
}

func TestManagedPDFIsPrivateAndPublishedOnlyWhenSelected(t *testing.T) {
	pdf := managedPDFFixture(t)
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	before, err := e.studio.AddDownloadFile(ctx, dir, "Guide.PDF", pdf)
	if err != nil || before.Name != "guide.pdf" || before.MIME != "application/pdf" || before.Size != int64(len(pdf)) {
		t.Fatalf("valid PDF was not retained privately: %+v %v", before, err)
	}
	if _, err := e.studio.AddDownloadFile(ctx, dir, "Unselected paper.pdf", pdf); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.AddAsset(ctx, dir, "not-ordinary.pdf", pdf); !errors.Is(err, ErrAssetType) {
		t.Fatalf("private PDF expanded the ordinary asset allowlist: %v", err)
	}
	all, err := e.studio.DownloadFiles(ctx, dir)
	if err != nil || len(all) != 2 || all[0].MIME != "application/pdf" {
		t.Fatalf("private MIME metadata lost: %+v %v", all, err)
	}
	if _, err := e.studio.PreviewFile(ctx, w.Manifest.ID, "downloads/guide.pdf"); !IsNotFound(err) {
		t.Fatalf("preview served a private PDF: %v", err)
	}
	for _, selected := range []bool{false, true} {
		if selected {
			doc := *w.Design
			doc.Pages = append(doc.Pages, design.Page{ID: "resources", Slug: "resources", Title: "Resources", Status: design.PagePublished, Nodes: []design.Node{{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["guide.pdf"]`}}}})
			r, err := e.studio.SaveDesign(ctx, dir, doc)
			if err != nil || r.Design.Schema != 13 {
				t.Fatalf("PDF protection missing: %v", err)
			}
		}
		for _, target := range []string{"html", "wordpress"} {
			r, err := e.studio.ExportTo(ctx, dir, target, ExportOptions{})
			if err != nil {
				t.Fatal(err)
			}
			found := false
			for _, a := range r.Artifacts {
				z, err := zip.OpenReader(a.Path)
				if err != nil {
					t.Fatal(err)
				}
				for _, f := range z.File {
					if strings.Contains(f.Name, "unselected-paper.pdf") {
						t.Fatalf("%s published an unselected PDF", target)
					}
					if !strings.HasSuffix(f.Name, "/guide.pdf") && !strings.HasSuffix(f.Name, "/download-guide.pdf") {
						continue
					}
					reader, err := f.Open()
					if err != nil {
						t.Fatal(err)
					}
					data, err := io.ReadAll(reader)
					reader.Close()
					if err != nil || !bytes.Equal(data, pdf) {
						t.Fatalf("%s changed published PDF bytes: %v", target, err)
					}
					found = true
				}
				z.Close()
			}
			if found != selected {
				t.Fatalf("%s: PDF publication=%t but selection=%t", target, found, selected)
			}
		}
	}
}

func TestManagedPDFRejectsMismatchesWithoutParsingOrPreviewingDocuments(t *testing.T) {
	good := managedPDFFixture(t)
	cases := [][]byte{
		[]byte("Not a PDF"), pngBytes(t), good[:len(good)-6],
		append(append([]byte{}, good...), []byte("unexpected tail")...),
		bytes.Replace(good, []byte("startxref"), []byte("start????"), 1),
		bytes.Replace(good, []byte("xref\n0 6"), []byte("xxxx\n0 6"), 1),
	}
	for i, b := range cases {
		if _, err := checkDownloadUpload("guide.pdf", b); !errors.Is(err, ErrDownloadType) {
			t.Errorf("mismatch %d accepted: %v", i, err)
		}
	}
	if _, err := checkDownloadUpload("../example.pdf", good); !errors.Is(err, ErrDownloadType) {
		t.Errorf("path accepted: %v", err)
	}
	got, err := checkDownloadUpload("guide.pdf", good)
	if got != "pdf" || err != nil {
		t.Fatalf("strict PDF signature check rejected valid input: %q %v", got, err)
	}
}

func TestExternallyPlacedPDFIsCheckedAgainBeforeExport(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	store := filepath.Join(dir, "design", "downloads")
	if err := os.MkdirAll(store, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(store, "corrupt.pdf"), []byte("%PDF-1.4\nnot a sheet"), 0600); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	w.Design.Pages[0].Nodes = append(w.Design.Pages[0].Nodes, design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["corrupt.pdf"]`}})
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{}); !errors.Is(err, ErrDownloadType) {
		t.Fatalf("externally placed incomplete PDF passed export: %v", err)
	}
}
