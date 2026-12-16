package studio

import (
	"bytes"
	"image"
	"image/jpeg"
	"math/rand/v2"
	"testing"
)

func TestMediaPreviewBudgetForEightyFourBusyImages(t *testing.T) {
	source := image.NewRGBA(image.Rect(0, 0, 640, 480))
	random := rand.New(rand.NewPCG(42, 66))
	total := 0
	for range 84 {
		for i := 0; i < len(source.Pix); i += 4 {
			bits := random.Uint32()
			source.Pix[i] = byte(bits)
			source.Pix[i+1] = byte(bits >> 8)
			source.Pix[i+2] = byte(bits >> 16)
			source.Pix[i+3] = 255
		}
		var raw bytes.Buffer
		if err := jpeg.Encode(&raw, source, &jpeg.Options{Quality: 95}); err != nil {
			t.Fatal(err)
		}
		data, err := makeThumbnail(raw.Bytes())
		if err != nil {
			t.Fatal(err)
		}
		cfg, err := jpeg.DecodeConfig(bytes.NewReader(data))
		if err != nil || cfg.Width > 320 || cfg.Height > 320 {
			t.Fatalf("thumbnail size %dx%d, error %v", cfg.Width, cfg.Height, err)
		}
		total += len(data)
	}
	if total >= 3_000_000 {
		t.Fatalf("84 thumbnails total %d bytes, want under 3 MB", total)
	}
	t.Logf("84 high-entropy fixtures: %d thumbnail bytes", total)
}
