package desktop

import (
	"bytes"
	"image"
	"image/color"
	"image/jpeg"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestMediaPickerGetsBoundedContentAddressedThumbnail(t *testing.T) {
	a, _ := newAPI()
	dir := create(t, a)
	w, err := a.LoadWorkspace(ctx, dir)
	if err != nil {
		t.Fatal(err)
	}
	pic := image.NewRGBA(image.Rect(0, 0, 960, 600))
	for y := range 600 {
		for x := range 960 {
			pic.SetRGBA(x, y, color.RGBA{R: uint8(x * y), G: uint8(x / 4), B: uint8(y / 3), A: 255})
		}
	}
	var photo bytes.Buffer
	if err := jpeg.Encode(&photo, pic, &jpeg.Options{Quality: 90}); err != nil {
		t.Fatal(err)
	}
	if _, err := a.AddAsset(ctx, dir, "photo.jpg", photo.Bytes()); err != nil {
		t.Fatal(err)
	}
	probe := &readsPreviewStore{ProjectStore: a.Studio.Store}
	a.Studio.Store = probe
	h := PreviewHandler{Studio: a.Studio}
	get := func(url string) *httptest.ResponseRecorder {
		t.Helper()
		r := httptest.NewRecorder()
		h.ServeHTTP(r, httptest.NewRequest(http.MethodGet, url, nil))
		return r
	}
	list, err := a.Assets(ctx, dir)
	if err != nil || len(list) != 1 || len(list[0].ThumbnailKey) != 64 {
		t.Fatalf("asset thumbnail version missing: %v, %v", list, err)
	}
	route := PreviewURL(w.Manifest.ID, "thumbnails/photo.jpg") + "?v=" + list[0].ThumbnailKey
	first := get(route)
	cached := first.Header().Get("Location")
	if first.Code != http.StatusTemporaryRedirect || !strings.HasPrefix(cached, PreviewURL(w.Manifest.ID, "thumb-cache/")) ||
		!strings.Contains(first.Header().Get("Cache-Control"), "immutable") {
		t.Fatalf("expected a redirect to a project-local content address; got %d, %q", first.Code, cached)
	}
	preview := get(cached)
	cfg, err := jpeg.DecodeConfig(bytes.NewReader(preview.Body.Bytes()))
	if preview.Code != http.StatusOK || err != nil || cfg.Width != 320 || cfg.Height != 200 ||
		preview.Body.Len() > 32<<10 || !strings.Contains(preview.Header().Get("Cache-Control"), "immutable") ||
		!strings.Contains(preview.Header().Get("Content-Security-Policy"), "script-src 'none'") {
		t.Fatalf("thumbnail: %d, %v, %+v, %d bytes; headers %v", preview.Code, err, cfg, preview.Body.Len(), preview.Header())
	}
	second := get(route)
	if second.Header().Get("Location") != cached || len(probe.opened) != 1 || probe.bulkReads != 0 {
		t.Fatalf("reopening did not reuse the thumbnail: %q, opens %q, bulk reads %d",
			second.Header().Get("Location"), probe.opened, probe.bulkReads)
	}
	if _, err := a.AddAsset(ctx, dir, "unrelated.jpg", photo.Bytes()); err != nil {
		t.Fatal(err)
	}
	if after := get(route); after.Header().Get("Location") != cached || len(probe.opened) != 1 {
		t.Fatalf("unrelated upload invalidated the thumbnail: %d, opened %q", after.Code, probe.opened)
	}
	if err := a.RemoveAsset(ctx, dir, "photo.jpg"); err != nil {
		t.Fatal(err)
	}
	pic.SetRGBA(0, 0, color.RGBA{R: 255, A: 255})
	photo.Reset()
	if err := jpeg.Encode(&photo, pic, &jpeg.Options{Quality: 85}); err != nil {
		t.Fatal(err)
	}
	if _, err := a.AddAsset(ctx, dir, "photo.jpg", photo.Bytes()); err != nil {
		t.Fatal(err)
	}
	if after := get(route); after.Code != http.StatusNotFound {
		t.Fatalf("an obsolete thumbnail version resolved to new content: %d", after.Code)
	}
	after := get(PreviewURL(w.Manifest.ID, "thumbnails/photo.jpg"))
	if after.Code != http.StatusTemporaryRedirect || after.Header().Get("Location") == cached || len(probe.opened) != 2 {
		t.Fatalf("replacement did not create a new thumbnail: %d, %q, opened %q",
			after.Code, after.Header().Get("Location"), probe.opened)
	}

}
