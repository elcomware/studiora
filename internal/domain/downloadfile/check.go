// Package downloadfile validates bounded, managed portable file data.
package downloadfile

import (
	"bytes"
	"errors"
	"image"
	_ "image/jpeg"
	_ "image/png"
	"path"
	"strings"
)

const MaxBytes = 5 << 20
const maxPixels = 8 << 20

var ErrType = errors.New("downloads accept PNG and JPEG images or standard PDF documents")
var ErrSize = errors.New("a file can use at most 5 MiB, and an image at most 8 megapixels")

func Format(name string) string {
	switch strings.ToLower(path.Ext(name)) {
	case ".png":
		return "png"
	case ".jpg", ".jpeg":
		return "jpeg"
	case ".pdf":
		return "pdf"
	default:
		return ""
	}
}

func Check(name string, data []byte) (string, error) {
	format := Format(name)
	if format == "" || strings.ContainsAny(name, "/\\:\x00\r\n\t") ||
		strings.Trim(strings.TrimSuffix(name, path.Ext(name)), ". ") == "" || len(name) > 512 {
		return "", ErrType
	}
	if len(data) > MaxBytes {
		return "", ErrSize
	}
	switch format {
	case "pdf":
		if validManagedPDF(data) {
			return format, nil
		}
		return "", ErrType
	case "png":
		if !bytes.HasSuffix(data, []byte{0x00, 0x00, 0x00, 0x00, 'I', 'E', 'N', 'D', 0xae, 0x42, 0x60, 0x82}) {
			return "", ErrType
		}
	case "jpeg":
		if !bytes.HasSuffix(data, []byte{0xff, 0xd9}) {
			return "", ErrType
		}
	}
	config, got, err := image.DecodeConfig(bytes.NewReader(data))
	if err != nil || got != format || config.Width < 1 || config.Height < 1 {
		return "", ErrType
	}
	if config.Width > maxPixels/config.Height {
		return "", ErrSize
	}
	// Validate complete pixel data before retaining the original upload bytes.
	// DecodeConfig alone would accept an image with corrupt or missing pixels.
	if _, got, err := image.Decode(bytes.NewReader(data)); err != nil || got != format {
		return "", ErrType
	}
	return format, nil
}
