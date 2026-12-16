package studio

import (
	"bytes"
	"encoding/binary"
	"image"
	"image/color"
)

// jpegOrientation reads the optional IFD0 orientation so a portrait
// derivative and its published intrinsic size agree with the original.
func jpegOrientation(data []byte) int {
	if len(data) < 4 || data[0] != 0xff || data[1] != 0xd8 {
		return 1
	}
	prefix := []byte("Exif\x00\x00")
	for p := 2; p+4 <= len(data) && data[p] == 0xff; {
		marker := data[p+1]
		if marker == 0xff {
			p++
			continue
		}
		if marker == 0xda || marker == 0xd9 {
			break
		}
		length := int(binary.BigEndian.Uint16(data[p+2:]))
		end := p + length + 2
		if length < 2 || end > len(data) {
			break
		}
		if marker == 0xe1 && bytes.HasPrefix(data[p+4:end], prefix) {
			return tiffOrientation(data[p+4+len(prefix) : end])
		}
		p = end
	}
	return 1
}

func tiffOrientation(data []byte) int {
	if len(data) < 8 {
		return 1
	}
	var order binary.ByteOrder
	switch string(data[:2]) {
	case "II":
		order = binary.LittleEndian
	case "MM":
		order = binary.BigEndian
	default:
		return 1
	}
	if order.Uint16(data[2:]) != 42 {
		return 1
	}
	table := uint64(order.Uint32(data[4:]))
	if table+2 > uint64(len(data)) {
		return 1
	}
	n := order.Uint16(data[table:])
	for p := table + 2; n > 0 && p+12 <= uint64(len(data)); p, n = p+12, n-1 {
		if order.Uint16(data[p:]) == 0x0112 && order.Uint16(data[p+2:]) == 3 &&
			order.Uint32(data[p+4:]) == 1 {
			if orientation := int(order.Uint16(data[p+8:])); orientation >= 1 && orientation <= 8 {
				return orientation
			}
		}
	}
	return 1
}

type orientedImage struct {
	image.Image
	orientation int
}

func (im orientedImage) Bounds() image.Rectangle {
	b := im.Image.Bounds()
	if im.orientation >= 5 {
		return image.Rect(0, 0, b.Dy(), b.Dx())
	}
	return image.Rect(0, 0, b.Dx(), b.Dy())
}

func (im orientedImage) At(x, y int) color.Color {
	b := im.Image.Bounds()
	w, h := b.Dx(), b.Dy()
	switch im.orientation {
	case 2:
		x = w - 1 - x
	case 3:
		x, y = w-1-x, h-1-y
	case 4:
		y = h - 1 - y
	case 5:
		x, y = y, x
	case 6:
		x, y = y, h-1-x
	case 7:
		x, y = w-1-y, h-1-x
	case 8:
		x, y = w-1-y, x
	}
	return im.Image.At(x+b.Min.X, y+b.Min.Y)
}
