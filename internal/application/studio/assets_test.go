package studio

import (
	"bytes"
	"errors"
	"image"
	"image/color"
	"image/png"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func pngBytes(t *testing.T) []byte {
	t.Helper()
	img := image.NewRGBA(image.Rect(0, 0, 2, 2))
	img.Set(0, 0, color.RGBA{R: 255, A: 255})
	var b bytes.Buffer
	if err := png.Encode(&b, img); err != nil {
		t.Fatal(err)
	}
	return b.Bytes()
}

func TestAssetName(t *testing.T) {
	for _, c := range []struct{ in, want string }{
		{"My Logo.PNG", "my-logo.png"},
		{`C:\Users\me\hero image.jpeg`, "hero-image.jpeg"},
		{"../../etc/x.svg", "x.svg"},
		{"..png", "image.png"},
		{"été.webp", "t.webp"},
	} {
		got, err := AssetName(c.in, nil)
		if err != nil || got != c.want {
			t.Errorf("AssetName(%q) = %q, %v; want %q", c.in, got, err, c.want)
		}
	}
	if got, _ := AssetName("logo.png", []string{"logo.png", "logo-2.png"}); got != "logo-3.png" {
		t.Errorf("unique name = %q", got)
	}
	for _, bad := range []string{"notes.txt", "page.html", "x.svgz", "noext"} {
		if _, err := AssetName(bad, nil); !errors.Is(err, ErrAssetType) {
			t.Errorf("AssetName(%q) err = %v, want ErrAssetType", bad, err)
		}
	}
}

func TestCheckImage(t *testing.T) {
	good := pngBytes(t)
	if err := checkAsset(".png", good); err != nil {
		t.Fatalf("real PNG refused: %v", err)
	}
	if err := checkAsset(".jpg", good); !errors.Is(err, ErrAssetType) {
		t.Errorf("PNG named .jpg: %v", err)
	}
	if err := checkAsset(".png", []byte("<html>")); !errors.Is(err, ErrAssetType) {
		t.Errorf("HTML named .png: %v", err)
	}
	if err := checkAsset(".png", make([]byte, MaxAssetSize+1)); !errors.Is(err, ErrAssetSize) {
		t.Errorf("oversized: %v", err)
	}
	avif := append([]byte{0, 0, 0, 0x1c}, []byte("ftypavif")...)
	if err := checkAsset(".avif", append(avif, 0, 0, 0, 0)); err != nil {
		t.Errorf("AVIF refused: %v", err)
	}
	okSVG := `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="red"/></svg>`
	if err := checkAsset(".svg", []byte(okSVG)); err != nil {
		t.Errorf("plain SVG refused: %v", err)
	}
	for _, bad := range []string{
		`<svg><script>alert(1)</script></svg>`,
		`<svg onload="alert(1)"></svg>`,
		`<svg><a href="javascript:alert(1)">x</a></svg>`,
		`<svg><foreignObject><div/></foreignObject></svg>`,
		"<svg\nONCLICK = 'x'></svg>",
	} {
		if err := checkAsset(".svg", []byte(bad)); !errors.Is(err, ErrAssetUnsafe) {
			t.Errorf("unsafe SVG %q: %v", bad, err)
		}
	}
	if err := checkAsset(".svg", []byte("not an svg")); !errors.Is(err, ErrAssetType) {
		t.Errorf("non-SVG named .svg: %v", err)
	}
}

// Videos (the video element's file) are MP4 or WebM, sniffed like images,
// with their own size cap.
func TestCheckVideo(t *testing.T) {
	mp4 := append([]byte{0, 0, 0, 0x18}, []byte("ftypisom\x00\x00\x02\x00isommp41")...)
	webm := []byte("\x1a\x45\xdf\xa3\x9f\x42\x86\x81\x01webm")
	if err := checkAsset(".mp4", mp4); err != nil {
		t.Errorf("MP4 refused: %v", err)
	}
	if err := checkAsset(".webm", webm); err != nil {
		t.Errorf("WebM refused: %v", err)
	}
	// S5: OGV videos and ICO favicons, sniffed like the rest.
	if err := checkAsset(".ogv", []byte("OggS\x00\x02\x00\x00\x00\x00\x00\x00")); err != nil {
		t.Errorf("OGV refused: %v", err)
	}
	if err := checkAsset(".ogv", webm); !errors.Is(err, ErrAssetType) {
		t.Errorf("WebM named .ogv: %v", err)
	}
	if err := checkAsset(".ico", []byte("\x00\x00\x01\x00\x01\x00\x10\x10\x00\x00")); err != nil {
		t.Errorf("ICO refused: %v", err)
	}
	if err := checkAsset(".ico", pngBytes(t)); !errors.Is(err, ErrAssetType) {
		t.Errorf("PNG named .ico: %v", err)
	}
	if err := checkAsset(".mp4", pngBytes(t)); !errors.Is(err, ErrAssetType) {
		t.Errorf("PNG named .mp4: %v", err)
	}
	if err := checkAsset(".webm", append(webm, make([]byte, MaxVideoSize)...)); !errors.Is(err, ErrVideoSize) {
		t.Errorf("oversized video: %v", err)
	}
	if err := checkAsset(".webm", append(webm, make([]byte, MaxAssetSize)...)); err != nil {
		t.Errorf("a video may be bigger than an image: %v", err)
	}
	name, err := AssetName("Hero Clip.MP4", nil)
	if err != nil || name != "hero-clip.mp4" || assetKind(name) != "video" || assetKind("a.png") != "image" || assetKind("a.mov") != "" {
		t.Errorf("name %q kind %q err %v", name, assetKind(name), err)
	}
}

// Adding, using and removing an image, through the real store and the
// canvas preview.
func TestAssetsLifecycle(t *testing.T) {
	e := newEnv()
	dir := e.create(t, project.KindSite, "simple")
	w, err := e.studio.Load(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	id := w.Manifest.ID
	// Render once, so the preview cache is warm before the upload.
	if _, err := e.studio.PreviewFile(ctx, id, "index.html"); err != nil {
		t.Fatal(err)
	}

	a, err := e.studio.AddAsset(ctx, dir, "Shop Front.PNG", pngBytes(t))
	if err != nil {
		t.Fatal(err)
	}
	if a.Name != "shop-front.png" {
		t.Fatalf("stored as %q", a.Name)
	}
	// The canvas serves it without a design save.
	if data, err := e.studio.PreviewFile(ctx, id, "assets/shop-front.png"); err != nil || !bytes.Equal(data, pngBytes(t)) {
		t.Fatalf("preview of the new asset: %v", err)
	}
	// The same picture again is the same file; another one keeps both.
	if same, err := e.studio.AddAsset(ctx, dir, "Shop front.png", pngBytes(t)); err != nil || same.Name != a.Name {
		t.Fatalf("the same upload = %q, %v", same.Name, err)
	}
	again, err := e.studio.AddAsset(ctx, dir, "shop-front.png", append(pngBytes(t), 0))
	if err != nil || again.Name != "shop-front-2.png" {
		t.Fatalf("second upload = %q, %v", again.Name, err)
	}

	// Use it in the design: it cannot be removed while used.
	d := *w.Design
	d.Pages[0].Nodes = append(d.Pages[0].Nodes, design.Node{Type: design.NodeImage, Props: map[string]string{"src": "assets/shop-front.png", "alt": "Shop"}})
	if res, err := e.studio.SaveDesign(ctx, dir, d); err != nil || res.Design.Revision != d.Revision+1 {
		t.Fatalf("save: %v %+v", err, res)
	}
	list, err := e.studio.Assets(ctx, dir)
	if err != nil || len(list) != 2 || list[0].Name != "shop-front-2.png" || list[1].Uses != 1 {
		t.Fatalf("Assets = %+v, %v", list, err)
	}
	if err := e.studio.RemoveAsset(ctx, dir, "shop-front.png"); !errors.Is(err, ErrAssetInUse) || !strings.Contains(err.Error(), "1 place") {
		t.Fatalf("removing a used asset: %v", err)
	}
	if err := e.studio.RemoveAsset(ctx, dir, "shop-front-2.png"); err != nil {
		t.Fatal(err)
	}
	if err := e.studio.RemoveAsset(ctx, dir, "nope.png"); !errors.Is(err, ErrAssetName) {
		t.Fatalf("removing a missing asset: %v", err)
	}
	if _, err := e.studio.PreviewFile(ctx, id, "assets/shop-front-2.png"); !IsNotFound(err) {
		t.Fatalf("removed asset still in preview: %v", err)
	}
	// Unsafe files never reach the folder.
	if _, err := e.studio.AddAsset(ctx, dir, "x.svg", []byte(`<svg onload="x()"/>`)); !errors.Is(err, ErrAssetUnsafe) {
		t.Fatalf("unsafe SVG: %v", err)
	}
	if list, _ := e.studio.Assets(ctx, dir); len(list) != 1 {
		t.Fatalf("after removal: %+v", list)
	}
}
