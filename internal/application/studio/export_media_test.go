package studio

import (
	"archive/zip"
	"bytes"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestExportCompatibilityDoesNotReadOrdinaryMedia(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	media := pngBytes(t)
	if _, err := e.studio.AddAsset(ctx, dir, "ordinary.png", media); err != nil {
		t.Fatal(err)
	}
	spy := &countedCanvasStore{ProjectStore: e.studio.Store}
	e.studio.Store = spy
	for _, target := range []string{"html", "wordpress"} {
		if _, err := e.studio.Compatibility(ctx, dir, target); err != nil {
			t.Fatal(err)
		}
	}
	if spy.reads != 0 || spy.opens != 0 {
		t.Fatalf("compatibility read %d complete trees and opened %d files; ordinary media should not be read", spy.reads, spy.opens)
	}
}

func TestWordPressExportPreparesOnlyRequestedSiteArtwork(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	data := pngBytes(t)
	for _, name := range []string{"ordinary.png", "site.png"} {
		if _, err := e.studio.AddAsset(ctx, dir, name, data); err != nil {
			t.Fatal(err)
		}
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	if w.Design.Site == nil {
		w.Design.Site = &design.Site{}
	}
	w.Design.Site.Icon = "assets/site.png"
	w.Design.Site.Thumbnail = "assets/site.png"
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	spy := &countedCanvasStore{ProjectStore: e.studio.Store}
	e.studio.Store = spy
	issues, err := e.studio.Compatibility(ctx, dir, "wordpress")
	if err != nil {
		t.Fatal(err)
	}
	for _, issue := range issues {
		if issue.Path == "site.icon" || issue.Path == "site.thumbnail" {
			t.Errorf("valid artwork reported unavailable: %v", issue)
		}
	}
	if spy.reads != 0 || spy.opens != 1 {
		t.Fatalf("compatibility opened %d files, read %d trees; want one shared icon/thumbnail only", spy.opens, spy.reads)
	}
	out, err := e.studio.ExportTo(ctx, dir, "wordpress", ExportOptions{Folder: true})
	if err != nil || len(out.Artifacts) < 1 {
		t.Fatalf("export failed: %+v, %v", out, err)
	}
	assertExportedMedia(t, filepath.Join(out.Artifacts[0].Path, "screenshot.png"), data)
	assertExportedMedia(t, filepath.Join(out.Artifacts[0].Path, "assets", "site.png"), data)
}

func TestExportStreamsOrdinaryMediaIntoSiteThemeAndContent(t *testing.T) {
	for _, tc := range []struct {
		name, target string
		folder       bool
		suffixes     []string
	}{
		{"html zip", "html", false, []string{"/assets/ordinary.png"}},
		{"html folder", "html", true, []string{"/assets/ordinary.png"}},
		{"WordPress theme and content zip", "wordpress", false, []string{"/assets/ordinary.png", "/media/ordinary.png"}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			e := newEnv()
			dir := e.create(t, project.KindSite, "simple")
			data := pngBytes(t)
			if _, err := e.studio.AddAsset(ctx, dir, "ordinary.png", data); err != nil {
				t.Fatal(err)
			}
			spy := &countedCanvasStore{ProjectStore: e.studio.Store}
			e.studio.Store = spy
			got, err := e.studio.ExportTo(ctx, dir, tc.target, ExportOptions{Folder: tc.folder})
			if err != nil {
				t.Fatal(err)
			}
			found := map[string]bool{}
			for _, artifact := range got.Artifacts {
				if tc.folder {
					assertExportedMedia(t, filepath.Join(artifact.Path, "assets", "ordinary.png"), data)
					found["/assets/ordinary.png"] = true
					continue
				}
				z, err := zip.OpenReader(artifact.Path)
				if err != nil {
					t.Fatal(err)
				}
				defer z.Close()
				for _, f := range z.File {
					for _, suffix := range tc.suffixes {
						if !strings.HasSuffix(f.Name, suffix) {
							continue
						}
						src, err := f.Open()
						if err != nil {
							t.Fatal(err)
						}
						got, err := io.ReadAll(src)
						_ = src.Close()
						if err != nil || !bytes.Equal(got, data) {
							t.Fatalf("archive %s has wrong asset contents: %v", f.Name, err)
						}
						found[suffix] = true
					}
				}
			}
			if len(found) != len(tc.suffixes) || spy.reads != 0 || spy.opens != len(tc.suffixes) {
				t.Fatalf("published %v with %d tree reads and %d asset opens; want files %v with zero tree reads and one open per artifact",
					found, spy.reads, spy.opens, tc.suffixes)
			}
		})
	}
}

func assertExportedMedia(t *testing.T, dest string, want []byte) {
	t.Helper()
	got, err := os.ReadFile(dest)
	if err != nil || !bytes.Equal(got, want) {
		t.Fatalf("exported %s: wrong asset contents: %v", dest, err)
	}
}
