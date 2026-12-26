package studio

import (
	"bytes"
	"encoding/json"
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/drupal"
	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/registry"
	"studiora/internal/adapters/targets/woocommerce"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestEditorTrayPersistsPrivatelyButNeverEntersExportOrCanvas(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	e.studio.Targets = registry.New().Add(html.Target{}, nil).Add(wordpress.Target{}, e.rt).Add(woocommerce.Target{}, nil).Add(drupal.Target{}, nil)
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	const secret = "Private held body 73916 must stay in Studio"
	pageID := w.Design.Pages[0].ID
	w.Design.EditorTray = []design.HeldSectionContent{{
		ID: "held-original", PageID: pageID,
		Body: design.Node{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"},
			Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": secret}}}},
	}}
	saved, err := e.studio.SaveDesign(ctx, dir, *w.Design)
	if err != nil || saved.Design.Schema != design.EditorTraySchemaVersion {
		t.Fatalf("save private tray = schema %d, %v", saved.Design.Schema, err)
	}
	reopen, err := e.studio.Load(ctx, dir)
	if err != nil || len(reopen.Design.EditorTray) != 1 {
		t.Fatalf("reopen renderer document lost private contents: %v", err)
	}
	snapshot, err := e.studio.SaveVersion(ctx, dir, "Keep private design")
	if err != nil {
		t.Fatal(err)
	}
	version, err := e.studio.ReadVersion(ctx, dir, snapshot.ID)
	raw, marshalErr := json.Marshal(version)
	if err != nil || marshalErr != nil || !strings.Contains(string(raw), secret) {
		t.Fatalf("private history lost the held text: %v / %v", err, marshalErr)
	}
	before, err := os.ReadFile((project.Layout{Root: dir}).Design())
	if err != nil {
		t.Fatal(err)
	}
	unsafe := saved.Design
	unsafe.EditorTray = append([]design.HeldSectionContent(nil), unsafe.EditorTray...)
	unsafe.EditorTray[0].Body.Children = append([]design.Node(nil), unsafe.EditorTray[0].Body.Children...)
	unsafe.EditorTray[0].Body.Children = append(unsafe.EditorTray[0].Body.Children,
		design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/held.png"}})
	if _, err := e.studio.SaveDesign(ctx, dir, unsafe); err == nil {
		t.Fatal("a local asset could enter the saved private tray")
	}
	if after, err := os.ReadFile((project.Layout{Root: dir}).Design()); err != nil || !bytes.Equal(before, after) {
		t.Fatalf("rejecting an unsafe tray changed the saved design: %v", err)
	}
	preview, err := e.studio.PreviewFile(ctx, w.Manifest.ID, "index.html")
	if err != nil || strings.Contains(string(preview), secret) || !strings.Contains(string(preview), "What we do") {
		t.Fatalf("preview emitted private tray content or failed: %v", err)
	}
	canvas, err := e.studio.RenderCanvas(ctx, w.Manifest.ID, *reopen.Design, pageID, "", "")
	raw, marshalErr = json.Marshal(canvas)
	if err != nil || marshalErr != nil || strings.Contains(string(raw), secret) {
		t.Fatalf("canvas emitted private content or failed: %v / %v", err, marshalErr)
	}
	assertPublicFiles := func(label, dir string) {
		t.Helper()
		err := filepath.WalkDir(dir, func(path string, entry fs.DirEntry, err error) error {
			if err != nil || entry.IsDir() {
				return err
			}
			data, err := os.ReadFile(path)
			if strings.Contains(string(data), secret) || strings.Contains(string(data), "editorTray") {
				t.Errorf("%s emitted private tray data in %s", label, filepath.Base(path))
			}
			return err
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	for _, target := range []string{"html", "wordpress", "woocommerce", "drupal"} {
		out, err := e.studio.ExportTo(ctx, dir, target, ExportOptions{Folder: true, Dest: t.TempDir()})
		if err != nil || len(out.Artifacts) == 0 {
			t.Fatalf("export %s: %v", target, err)
		}
		for _, artifact := range out.Artifacts {
			assertPublicFiles(target, artifact.Path)
		}
	}
	if _, err := e.studio.StartLive(ctx, dir); err != nil || len(e.rt.started) != 1 {
		t.Fatalf("could not produce a live build in the disposable runtime: %v", err)
	}
	assertPublicFiles("live build", e.rt.started[0].BuildDir)
}
