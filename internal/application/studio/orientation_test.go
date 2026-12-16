package studio

import (
	"image"
	"image/color"
	"testing"
)

func TestExifPortraitPreservesDisplayDimensionsAndOrientation(t *testing.T) {
	// EXIF IFD0, little endian, one SHORT orientation entry (6 = 90° CW).
	data := []byte{0xff, 0xd8, 0xff, 0xe1, 0, 34, 'E', 'x', 'i', 'f', 0, 0,
		'I', 'I', 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0,
		0, 0, 0, 0, 0xff, 0xd9}
	orientation := jpegOrientation(data)
	if orientation != 6 || jpegOrientation(data[:len(data)/2]) != 1 {
		t.Fatalf("expected portrait orientation or safe fallback: %d", orientation)
	}
	raw := image.NewRGBA(image.Rect(0, 0, 3, 2))
	red := color.RGBA{R: 255, A: 255}
	blue := color.RGBA{B: 255, A: 255}
	raw.SetRGBA(0, 1, red)
	raw.SetRGBA(2, 0, blue)
	oriented := orientedImage{Image: raw, orientation: orientation}
	if oriented.Bounds() != image.Rect(0, 0, 2, 3) || oriented.At(0, 0) != red || oriented.At(1, 2) != blue {
		t.Fatalf("wrong rotated corners or bounds: %v, %v, %v", oriented.Bounds(), oriented.At(0, 0), oriented.At(1, 2))
	}
}
