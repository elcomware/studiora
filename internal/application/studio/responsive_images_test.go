package studio

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestStaticExportPublishesIntrinsicAndResponsiveImageSizes(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	picture := image.NewRGBA(image.Rect(0, 0, 1920, 1200))
	for y := range 1200 {
		for x := range 1920 {
			picture.SetRGBA(x, y, color.RGBA{R: uint8(x / 12), G: uint8(y / 7), B: uint8((x + y) / 16), A: 255})
		}
	}
	var raw bytes.Buffer
	if err := jpeg.Encode(&raw, picture, &jpeg.Options{Quality: 92}); err != nil {
		t.Fatal(err)
	}
	if _, err := e.studio.AddAsset(ctx, dir, "landscape.jpg", raw.Bytes()); err != nil {
		t.Fatal(err)
	}
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	for i := range w.Design.Pages {
		if !w.Design.Pages[i].Home {
			continue
		}
		w.Design.Pages[i].Nodes = []design.Node{
			{Type: design.NodeGroup, Children: []design.Node{{Type: design.NodeImage,
				Props: map[string]string{"src": "assets/landscape.jpg", "alt": "Above the fold"}}}},
			{Type: design.NodeGroup, Children: []design.Node{{Type: design.NodeImage,
				Props: map[string]string{"src": "assets/landscape.jpg", "alt": "Further down the page"}}}},
		}
	}
	if _, err := e.studio.SaveDesign(ctx, dir, *w.Design); err != nil {
		t.Fatal(err)
	}
	spy := &countedCanvasStore{ProjectStore: e.studio.Store}
	e.studio.Store = spy
	result, err := e.studio.ExportTo(ctx, dir, "html", ExportOptions{Folder: true})
	if err != nil || len(result.Artifacts) != 1 {
		t.Fatalf("static export: %+v, %v", result, err)
	}
	root := result.Artifacts[0].Path
	page, err := os.ReadFile(filepath.Join(root, "index.html"))
	if err != nil {
		t.Fatal(err)
	}
	for _, label := range []string{"Above the fold", "Further down the page"} {
		tag := regexp.MustCompile(`<img[^>]*alt="` + label + `"[^>]*>`).Find(page)
		for _, attr := range []string{`width="1920"`, `height="1200"`, `decoding="async"`, `srcset="`, `sizes="`} {
			if !strings.Contains(string(tag), attr) {
				t.Errorf("%q missing %s: %s", label, attr, tag)
			}
		}
		if got := strings.Contains(string(tag), `loading="lazy"`); got != (label != "Above the fold") {
			t.Errorf("unexpected lazy loading for %q: %s", label, tag)
		}
		for _, variant := range []struct {
			descriptor string
			width      int
		}{{"480w", 480}, {"960w", 960}, {"1600w", 1600}} {
			entry := regexp.MustCompile(`(assets/studiora-images/[^ ",]+) ` + variant.descriptor).FindSubmatch(tag)
			if len(entry) != 2 {
				t.Errorf("%q missing %s rendition: %s", label, variant.descriptor, tag)
				continue
			}
			f, err := os.Open(filepath.Join(root, filepath.FromSlash(string(entry[1]))))
			if err != nil {
				t.Fatal(err)
			}
			conf, err := jpeg.DecodeConfig(f)
			_ = f.Close()
			if err != nil || conf.Width != variant.width || conf.Width*1200 != conf.Height*1920 {
				t.Errorf("%q rendition got %dx%d: %v", label, conf.Width, conf.Height, err)
			}
		}
	}
	if spy.reads != 0 || spy.opens != 2 {
		t.Fatalf("first export should open the source once for preparation and once to publish the original; got %d opens, %d tree reads", spy.opens, spy.reads)
	}
	if _, err := e.studio.ExportAs(ctx, dir, "html"); err != nil {
		t.Fatal(err)
	}
	if spy.reads != 0 || spy.opens != 3 {
		t.Fatalf("second export should reuse the derivatives and open only the original; got %d opens, %d tree reads", spy.opens, spy.reads)
	}

	source, err := os.ReadFile(filepath.Join((project.Layout{Root: dir}).Assets(), "landscape.jpg"))
	if err != nil || !bytes.Equal(source, raw.Bytes()) {
		t.Fatalf("original project bytes changed: %v", err)
	}
}
