package studio

import (
	"archive/zip"
	"context"
	"errors"
	"io"
	"os"
	"path/filepath"
	"reflect"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

func TestOrdinaryLibrarySectionsReturnOnlyPlainSectionsWithoutCopying(t *testing.T) {
	e := newEnv()
	e.studio.Library = t.TempDir()
	source := e.create(t, project.KindSite, "simple")
	dest := e.create(t, project.KindSite, "simple")
	if _, err := e.studio.AddAsset(ctx, source, "gap-logo.png", pngBytes(t)); err != nil {
		t.Fatal(err)
	}
	saved := design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section"},
		Children: []design.Node{{Type: design.NodeImage, Props: map[string]string{"src": "assets/gap-logo.png", "alt": "Logo"}}}}
	item, err := e.studio.SaveToLibrary(ctx, source, "Plain section", saved)
	if err != nil {
		t.Fatal(err)
	}
	for _, props := range []map[string]string{
		{"tag": "section", "sectionSlot": "body"}, {"tag": "section", "gridCell": "true"},
		{"tag": "footer"}, {"tag": "div"},
	} {
		if _, err := e.studio.SaveToLibrary(ctx, source, "Different structure", design.Node{Type: design.NodeGroup, Props: props}); err != nil {
			t.Fatal(err)
		}
	}
	before, err := e.studio.Assets(ctx, dest)
	if err != nil {
		t.Fatal(err)
	}
	items, err := e.studio.OrdinaryLibrarySections(ctx)
	if err != nil || len(items) != 1 || items[0].ID != item.ID || !reflect.DeepEqual(items[0].Assets, []string{"gap-logo.png"}) {
		t.Fatalf("bad read-only chooser inventory: %+v, %v", items, err)
	}
	all, err := e.studio.LibraryItems(ctx)
	if err != nil || len(all) != 5 {
		t.Fatalf("ordinary library changed: %+v, %v", all, err)
	}
	after, err := e.studio.Assets(ctx, dest)
	if err != nil || !reflect.DeepEqual(after, before) {
		t.Fatalf("library read changed destination assets: before=%+v after=%+v error=%v", before, after, err)
	}
}

func libraryGapFixture(t *testing.T) (env, string, LibraryItem, design.Document, []byte, []byte) {
	t.Helper()
	e := newEnv()
	e.studio.Library = t.TempDir()
	src := e.create(t, project.KindSite, "simple")
	dst := e.create(t, project.KindSite, "simple")
	logo := pngBytes(t)
	other := append(append([]byte{}, logo...), 0)
	if _, err := e.studio.AddAsset(ctx, src, "logo.png", logo); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.AddAsset(ctx, dst, "logo.png", other); err != nil {
		t.Fatal(err)
	}
	item, err := e.studio.SaveToLibrary(ctx, src, "Image section", design.Node{Type: design.NodeGroup,
		Props:    map[string]string{"tag": "section", "anchor": "inserted"},
		Children: []design.Node{{Type: design.NodeImage, Props: map[string]string{"src": "assets/logo.png", "alt": "Carried logo"}}}})
	if err != nil {
		t.Fatal(err)
	}
	layout := project.Layout{Root: dst}
	doc, err := e.studio.Designs.LoadDesign(ctx, layout)
	if err != nil {
		t.Fatal(err)
	}
	doc.Pages[0].Nodes = []design.Node{
		{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "anchor": "before-gap"}},
		{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "anchor": "after-gap"}},
	}
	saved, err := e.studio.SaveDesign(ctx, dst, doc)
	if err != nil {
		t.Fatal(err)
	}
	return e, dst, item, saved.Design, logo, other
}

func verifyGapLogo(t *testing.T, root string, doc design.Document, logo, other []byte) {
	t.Helper()
	nodes := doc.Pages[0].Nodes
	if len(nodes) != 3 || nodes[0].Prop("anchor") != "before-gap" || nodes[1].Prop("anchor") != "inserted" || nodes[2].Prop("anchor") != "after-gap" {
		t.Fatalf("wrong stored position: %+v", nodes)
	}
	name := strings.TrimPrefix(nodes[1].Children[0].Prop("src"), design.AssetPrefix)
	if name == "logo.png" {
		t.Fatal("carried logo was not renamed")
	}
	dir := (project.Layout{Root: root}).Assets()
	if got, err := os.ReadFile(filepath.Join(dir, name)); err != nil || string(got) != string(logo) {
		t.Fatalf("carried asset missing or altered: %v", err)
	}
	if got, err := os.ReadFile(filepath.Join(dir, "logo.png")); err != nil || string(got) != string(other) {
		t.Fatalf("destination original altered: %v", err)
	}
}

func TestLibrarySectionCommitCopiesMediaOnlyAtTheExactSavedGap(t *testing.T) {
	e, dst, item, before, logo, other := libraryGapFixture(t)
	_, err := e.studio.CommitLibrarySectionAtGap(ctx, dst, item.ID, before.Pages[0].ID, 1, before.Revision-1)
	if !errors.Is(err, ports.ErrConflict) {
		t.Fatalf("stale revision not refused: %v", err)
	}
	if _, err := e.studio.CommitLibrarySectionAtGap(ctx, dst, item.ID, "wrong-page", 1, before.Revision); err == nil {
		t.Fatal("wrong page was accepted")
	}
	if _, err := e.studio.CommitLibrarySectionAtGap(ctx, dst, item.ID, before.Pages[0].ID, 2, before.Revision); err == nil {
		t.Fatal("append was accepted")
	}
	if assets, err := e.studio.Assets(ctx, dst); err != nil || len(assets) != 1 {
		t.Fatalf("refused copy wrote assets: %+v %v", assets, err)
	}
	result, err := e.studio.CommitLibrarySectionAtGap(ctx, dst, item.ID, before.Pages[0].ID, 1, before.Revision)
	if err != nil || result.Design.Revision != before.Revision+1 {
		t.Fatalf("save = %+v, %v", result, err)
	}
	stored, err := e.studio.Designs.LoadDesign(ctx, project.Layout{Root: dst})
	if err != nil {
		t.Fatal(err)
	}
	verifyGapLogo(t, dst, stored, logo, other)
	exported, err := e.studio.ExportAs(ctx, dst, "html")
	if err != nil || len(exported.Artifacts) != 1 {
		t.Fatalf("static export = %+v, %v", exported, err)
	}
	z, err := zip.OpenReader(exported.Artifacts[0].Path)
	if err != nil {
		t.Fatal(err)
	}
	defer z.Close()
	renamed := stored.Pages[0].Nodes[1].Children[0].Prop("src")
	var htmlOK, assetOK bool
	for _, file := range z.File {
		if !strings.HasSuffix(file.Name, "/index.html") && !strings.HasSuffix(file.Name, "/"+renamed) {
			continue
		}
		r, err := file.Open()
		if err != nil {
			t.Fatal(err)
		}
		b, err := io.ReadAll(r)
		r.Close()
		if err != nil {
			t.Fatal(err)
		}
		if strings.HasSuffix(file.Name, "/"+renamed) {
			assetOK = string(b) == string(logo)
		} else {
			a := strings.Index(string(b), `id="before-gap"`)
			bb := strings.Index(string(b), `id="inserted"`)
			c := strings.Index(string(b), `id="after-gap"`)
			htmlOK = htmlOK || (a >= 0 && a < bb && bb < c && strings.Contains(string(b), renamed))
		}
	}
	if !htmlOK || !assetOK {
		t.Fatalf("static sibling order=%t, carried artifact=%t", htmlOK, assetOK)
	}
}

type gapSaveFault struct {
	ports.DesignStore
	publish bool
	err     error
}

func (f gapSaveFault) SaveDesign(ctx context.Context, l project.Layout, d design.Document) (design.Document, error) {
	if f.publish {
		if _, err := f.DesignStore.SaveDesign(ctx, l, d); err != nil {
			return design.Document{}, err
		}
	}
	return design.Document{}, f.err
}

func TestLibrarySectionCommitReconcilesNewAssetsOnSaveFailure(t *testing.T) {
	for _, tc := range []struct {
		name      string
		committed bool
	}{{"definite rejection", false}, {"acknowledgement lost", true}} {
		t.Run(tc.name, func(t *testing.T) {
			e, dst, item, before, logo, other := libraryGapFixture(t)
			orig := e.studio.Designs
			fault := errors.New(tc.name)
			e.studio.Designs = gapSaveFault{DesignStore: orig, publish: tc.committed, err: fault}
			if _, err := e.studio.CommitLibrarySectionAtGap(ctx, dst, item.ID, before.Pages[0].ID, 1, before.Revision); !errors.Is(err, fault) {
				t.Fatalf("could not observe failed save: %v", err)
			}
			stored, err := orig.LoadDesign(ctx, project.Layout{Root: dst})
			if err != nil {
				t.Fatal(err)
			}
			if tc.committed {
				verifyGapLogo(t, dst, stored, logo, other)
				return
			}
			if stored.Revision != before.Revision || len(stored.Pages[0].Nodes) != 2 {
				t.Fatal("rejected save changed the design")
			}
			if assets, err := e.studio.Assets(ctx, dst); err != nil || len(assets) != 1 {
				t.Fatalf("definite rejection left assets: %+v %v", assets, err)
			}
		})
	}
}

func TestLibrarySectionCommitRefusesMissingCarriedMedia(t *testing.T) {
	e, dst, item, before, _, _ := libraryGapFixture(t)
	if err := os.Remove(filepath.Join(e.studio.Library, "assets", item.ID, "logo.png")); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.CommitLibrarySectionAtGap(ctx, dst, item.ID, before.Pages[0].ID, 1, before.Revision); err == nil {
		t.Fatal("accepted substitute destination logo for missing carried media")
	}
	stored, err := e.studio.Designs.LoadDesign(ctx, project.Layout{Root: dst})
	if err != nil || stored.Revision != before.Revision {
		t.Fatalf("missing media changed the design: %v", err)
	}
	if assets, err := e.studio.Assets(ctx, dst); err != nil || len(assets) != 1 {
		t.Fatalf("missing media changed the assets: %+v %v", assets, err)
	}
}

type gapCopyFault struct {
	ports.ProjectStore
	dir    string
	writes int
	err    error
}

func (f *gapCopyFault) WriteFile(ctx context.Context, root, name string, data []byte) error {
	if root == f.dir && strings.HasPrefix(name, "design/assets/") {
		f.writes++
		if f.writes == 2 {
			return f.err
		}
	}
	return f.ProjectStore.WriteFile(ctx, root, name, data)
}

func TestLibrarySectionCommitUndoesPartialCopy(t *testing.T) {
	e, dst, _, before, logo, _ := libraryGapFixture(t)
	src := e.create(t, project.KindSite, "simple")
	section := design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section"}}
	for _, name := range []string{"first.png", "second.png"} {
		if _, err := e.studio.AddAsset(ctx, src, name, logo); err != nil {
			t.Fatal(err)
		}
		section.Children = append(section.Children, design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/" + name, "alt": name}})
	}
	item, err := e.studio.SaveToLibrary(ctx, src, "Two photos", section)
	if err != nil {
		t.Fatal(err)
	}
	fail := &gapCopyFault{ProjectStore: e.studio.Store, dir: dst, err: errors.New("second asset write failed")}
	e.studio.Store = fail
	if _, err := e.studio.CommitLibrarySectionAtGap(ctx, dst, item.ID, before.Pages[0].ID, 1, before.Revision); !errors.Is(err, fail.err) || fail.writes != 2 {
		t.Fatalf("copy was not tried twice: %d, error=%v", fail.writes, err)
	}
	if assets, err := e.studio.Assets(ctx, dst); err != nil || len(assets) != 1 {
		t.Fatalf("failed copy altered original media: %+v %v", assets, err)
	}
	stored, err := e.studio.Designs.LoadDesign(ctx, project.Layout{Root: dst})
	if err != nil || stored.Revision != before.Revision {
		t.Fatalf("failed copy changed the design: %v", err)
	}
}
