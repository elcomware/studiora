package studio

import (
	"archive/zip"
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestDownloadUploadStaysOutOfLegacyAssetsPreviewAndBothExports(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	input := pngBytes(t)
	ordinary, err := e.studio.AddAsset(ctx, dir, "proof.png", input)
	if err != nil {
		t.Fatal(err)
	}
	if ordinary.Name != "proof.png" {
		t.Fatal(ordinary)
	}
	one, err := e.studio.AddDownloadFile(ctx, dir, "Proof.PNG", input)
	if err != nil || one.Name != "proof.png" || one.MIME != "image/png" || one.Size != int64(len(input)) || one.Modified.IsZero() {
		t.Fatalf("private upload=%+v error=%v", one, err)
	}
	img := image.NewNRGBA(image.Rect(0, 0, 3, 2))
	img.Set(0, 0, color.RGBA{R: 226, A: 255})
	var b bytes.Buffer
	if err := jpeg.Encode(&b, img, nil); err != nil {
		t.Fatal(err)
	}
	two, err := e.studio.AddDownloadFile(ctx, dir, "Private fixture.JPG", b.Bytes())
	if err != nil || two.Name != "private-fixture.jpg" || two.MIME != "image/jpeg" || two.Size != int64(b.Len()) {
		t.Fatalf("private upload=%+v error=%v", two, err)
	}
	again, err := e.studio.AddDownloadFile(ctx, dir, "Proof.PNG", input)
	if err != nil || again.Name != "proof-2.png" {
		t.Fatalf("unique private upload=%+v error=%v", again, err)
	}
	if got, err := os.ReadFile(filepath.Join(dir, "design", "downloads", two.Name)); err != nil || !bytes.Equal(got, b.Bytes()) {
		t.Fatalf("original download bytes changed: %v", err)
	}
	if got, err := os.Stat(filepath.Join(dir, "design", "downloads", two.Name)); err != nil || (runtime.GOOS != "windows" && got.Mode().Perm()&0077 != 0) {
		t.Fatalf("private file permissions=%v error=%v", got, err)
	}
	all, err := e.studio.Assets(ctx, dir)
	if err != nil || len(all) != 1 || all[0].Name != "proof.png" {
		t.Fatalf("ordinary media contaminated: %+v %v", all, err)
	}
	list, err := e.studio.DownloadFiles(ctx, dir)
	if err != nil || len(list) != 3 || list[0].Name != "private-fixture.jpg" {
		t.Fatalf("private list=%+v %v", list, err)
	}
	for _, loc := range []string{"downloads/private-fixture.jpg", "assets/private-fixture.jpg"} {
		if _, err := e.studio.PreviewFile(ctx, w.Manifest.ID, loc); !IsNotFound(err) {
			t.Fatalf("ordinary preview opened private path %q: %v", loc, err)
		}
	}
	for _, target := range []string{"html", "wordpress"} {
		out, err := e.studio.ExportTo(ctx, dir, target, ExportOptions{})
		if err != nil {
			t.Fatal(err)
		}
		if len(out.Artifacts) == 0 {
			t.Fatalf("no %s export", target)
		}
		for _, a := range out.Artifacts {
			z, err := zip.OpenReader(a.Path)
			if err != nil {
				t.Fatal(err)
			}
			for _, f := range z.File {
				if strings.Contains(f.Name, "private-fixture") || strings.Contains(f.Name, "proof-2.png") {
					t.Errorf("%s leaked %s", target, f.Name)
				}
			}
			z.Close()
		}
	}
}

func TestDownloadUploadRefusesWrongFormatTruncationAndPath(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	good := pngBytes(t)
	for _, tc := range []struct {
		name string
		data []byte
	}{
		{"x.jpg", good}, {"truncated.png", good[:len(good)-5]}, {"wrong.svg", good}, {"../notice.png", good}, {".png", good},
		{"tail.png", append(append([]byte{}, good...), 3, 1, 4)}, {"bad.png", []byte("Not a raster image")},
	} {
		if _, err := e.studio.AddDownloadFile(ctx, dir, tc.name, tc.data); !errors.Is(err, ErrDownloadType) {
			t.Errorf("%s: %v", tc.name, err)
		}
	}
	if _, err := os.Stat(filepath.Join(dir, "design", "downloads")); !os.IsNotExist(err) {
		t.Fatalf("invalid upload changed project: %v", err)
	}
	if _, err := e.studio.AddDownloadFile(ctx, dir, "valid.png", good); err != nil {
		t.Fatalf("valid upload after rejected input: %v", err)
	}
}

func TestSelectedStaticDownloadExportsOnlyRenderedPublishedRows(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	initial, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	data := pngBytes(t)
	for _, name := range []string{"selected.png", "unselected.png", "draft-only.png", "unused-part.png"} {
		if _, err := e.studio.AddDownloadFile(ctx, dir, name, data); err != nil {
			t.Fatal(err)
		}
	}
	makeNode := func(name string) design.Node {
		return design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["` + name + `"]`}}
	}
	doc := *initial.Design
	doc.Pages = append(doc.Pages,
		design.Page{ID: "resources", Slug: "resources", Title: "Resources", Status: design.PagePublished, Nodes: []design.Node{makeNode("selected.png")}},
		design.Page{ID: "hidden", Slug: "hidden", Title: "Hidden", Status: design.PageDraft, Nodes: []design.Node{makeNode("draft-only.png")}})
	doc.Parts = append(doc.Parts, design.Part{ID: "never-mounted", Name: "Unused part", Area: design.AreaGeneral, Nodes: []design.Node{makeNode("unused-part.png")}})
	if saved, err := e.studio.SaveDesign(ctx, dir, doc); err != nil || saved.Design.Schema != design.DownloadListSchemaVersion {
		t.Fatalf("save schema: %+v %v", saved, err)
	}
	res, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{})
	if err != nil || len(res.Artifacts) != 1 {
		t.Fatalf("compile: %+v %v", res, err)
	}
	z, err := zip.OpenReader(res.Artifacts[0].Path)
	if err != nil {
		t.Fatal(err)
	}
	defer z.Close()
	var html string
	var attached []byte
	for _, f := range z.File {
		for _, bad := range []string{"unselected.png", "draft-only.png", "unused-part.png", "/hidden/index.html"} {
			if strings.HasSuffix(f.Name, bad) {
				t.Errorf("unrendered file shipped: %s", f.Name)
			}
		}
		if strings.HasSuffix(f.Name, "/resources/index.html") || strings.HasSuffix(f.Name, "/downloads/selected.png") {
			src, err := f.Open()
			if err != nil {
				t.Fatal(err)
			}
			b, err := io.ReadAll(src)
			src.Close()
			if err != nil {
				t.Fatal(err)
			}
			if strings.HasSuffix(f.Name, "/resources/index.html") {
				html = string(b)
			} else {
				attached = b
			}
		}
	}
	if !bytes.Equal(attached, data) {
		t.Fatal("the exact selected download was not published")
	}
	for _, marker := range []string{`href="../downloads/selected.png" download`, "<time datetime=", "PNG"} {
		if !strings.Contains(html, marker) {
			t.Errorf("rendered download lacks %q", marker)
		}
	}
}

func TestPortableWordPressDownloadsUseSeparateAttachmentsAndKeepDraftsPrivate(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	original, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	resource := pngBytes(t)
	if _, err := e.studio.AddAsset(ctx, dir, "download-map.png", resource); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"map.png", "unselected.png", "draft-only.png", "part-only.png"} {
		if _, err := e.studio.AddDownloadFile(ctx, dir, name, resource); err != nil {
			t.Fatal(err)
		}
	}
	node := func(name string) design.Node {
		return design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["` + name + `"]`}}
	}
	doc := *original.Design
	doc.Pages = append(doc.Pages,
		design.Page{ID: "published-downloads", Slug: "published-downloads", Title: "Published downloads", Status: design.PagePublished, Nodes: []design.Node{node("map.png")}},
		design.Page{ID: "staged-downloads", Slug: "staged-downloads", Title: "Staged downloads", Status: design.PageDraft, Nodes: []design.Node{node("draft-only.png")}})
	doc.Parts = append(doc.Parts, design.Part{ID: "unmounted", Name: "Unmounted", Area: design.AreaGeneral, Nodes: []design.Node{node("part-only.png")}})
	if _, err := e.studio.SaveDesign(ctx, dir, doc); err != nil {
		t.Fatal(err)
	}
	result, err := e.studio.ExportTo(ctx, dir, "wordpress", ExportOptions{})
	if err != nil || len(result.Artifacts) < 2 {
		t.Fatalf("portable output %+v: %v", result, err)
	}
	var manifest string
	var file, normal []byte
	for _, a := range result.Artifacts {
		if witness := os.Getenv("STUDIORA_DOWNLOAD_WITNESS"); witness != "" {
			data, err := os.ReadFile(a.Path)
			if err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(witness, string(a.Kind)+".zip"), data, 0600); err != nil {
				t.Fatal(err)
			}
		}
		if a.Kind != "content" {
			continue
		}
		z, err := zip.OpenReader(a.Path)
		if err != nil {
			t.Fatal(err)
		}
		for _, f := range z.File {
			for _, private := range []string{"draft-only.png", "unselected.png", "part-only.png"} {
				if strings.HasSuffix(f.Name, private) {
					t.Errorf("unauthorized attachment %q", f.Name)
				}
			}
			rd, err := f.Open()
			if err != nil {
				t.Fatal(err)
			}
			b, err := io.ReadAll(rd)
			rd.Close()
			if err != nil {
				t.Fatal(err)
			}
			switch {
			case strings.HasSuffix(f.Name, "/content.xml"):
				manifest = string(b)
			case strings.HasSuffix(f.Name, "/media/download-map.png"):
				normal = b
			case strings.HasSuffix(f.Name, "/media/download-2-map.png"):
				file = b
			}
		}
		z.Close()
	}
	if !bytes.Equal(file, resource) || !bytes.Equal(normal, resource) {
		t.Fatal("selected download required its own stable collision-free attachment alongside ordinary media")
	}
	for _, want := range []string{`download="map.png"`, `wp:list-item`, `https://studiora.invalid/media/download-2-map.png`, `<time datetime=`, `<wp:status>draft</wp:status>`} {
		if !strings.Contains(manifest, want) {
			t.Errorf("WXR missing %s", want)
		}
	}
	for _, private := range []string{"draft-only.png", "unselected.png", "part-only.png"} {
		if strings.Contains(manifest, private) {
			t.Errorf("unauthorized reference appeared in WXR: %s", private)
		}
	}
}

func TestSelectedFilePlacedOutsideTheUploaderMustPassExportValidation(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	p := filepath.Join(dir, "design", "downloads")
	if err := os.MkdirAll(p, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(p, "manually-placed.png"), []byte("not an image"), 0600); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	w.Design.Pages[0].Nodes = append(w.Design.Pages[0].Nodes, design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["manually-placed.png"]`}})
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{}); !errors.Is(err, ErrDownloadType) {
		t.Fatalf("export accepted an unvalidated file before publication: %v", err)
	}
}

func TestDownloadCanvasShowsSelectedMetadataWithoutAFileBecomingPublic(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	loaded, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.AddDownloadFile(ctx, dir, "canvas-only.png", pngBytes(t)); err != nil {
		t.Fatal(err)
	}
	p := &loaded.Design.Pages[0]
	p.Nodes = append(p.Nodes, design.Node{Type: design.NodeDownloadList, Props: map[string]string{"downloadSelection": `["canvas-only.png"]`}})
	view, err := e.studio.RenderCanvas(ctx, loaded.Manifest.ID, *loaded.Design, p.ID, "", "")
	if err != nil || !strings.Contains(view.Body, "canvas-only.png") || !strings.Contains(view.Body, "PNG") || strings.Contains(view.Body, "downloads/canvas-only.png") {
		t.Fatalf("canvas should show permitted metadata but no public file URL, err=%v", err)
	}
	if _, err := e.studio.CanvasAsset(ctx, loaded.Manifest.ID, "canvas-only.png"); !IsNotFound(err) {
		t.Fatalf("private file escaped through regular canvas media: %v", err)
	}
}
