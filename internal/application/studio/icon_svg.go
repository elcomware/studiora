package studio

import (
	"bytes"
	"encoding/xml"
	"io"
	"strings"
)

const svgNamespace = "http://www.w3.org/2000/svg"

// Imported icon files are deliberately limited to static geometry. In
// particular, referenced resources, styles, scripting and CSS are excluded.
func checkIconSVG(data []byte) error {
	if len(data) > 64<<10 {
		return ErrAssetSize
	}
	d := xml.NewDecoder(bytes.NewReader(data))
	depth, nodes := 0, 0
	for {
		token, err := d.Token()
		if err == io.EOF {
			break
		}
		if err != nil {
			return ErrAssetUnsafe
		}
		switch t := token.(type) {
		case xml.StartElement:
			if t.Name.Space != "" && t.Name.Space != svgNamespace {
				return ErrAssetUnsafe
			}
			if depth == 0 {
				if nodes > 0 || t.Name.Local != "svg" {
					return ErrAssetUnsafe
				}
			} else {
				switch t.Name.Local {
				case "g", "path", "rect", "circle", "ellipse", "line", "polyline", "polygon":
				default:
					return ErrAssetUnsafe
				}
			}
			for _, a := range t.Attr {
				if a.Name.Space == "" && a.Name.Local == "xmlns" && a.Value == svgNamespace {
					continue
				}
				if a.Name.Space != "" || len(a.Value) > 48<<10 || strings.ContainsAny(a.Value, "()\\") {
					return ErrAssetUnsafe
				}
				switch a.Name.Local {
				case "viewBox", "width", "height", "x", "y", "x1", "x2", "y1", "y2", "cx", "cy", "rx", "ry", "r", "points", "d", "fill", "fill-rule",
					"fill-opacity", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-opacity", "stroke-miterlimit", "stroke-dasharray", "stroke-dashoffset", "opacity", "clip-rule":
				default:
					return ErrAssetUnsafe
				}
			}
			nodes++
			depth++
			if nodes > 512 || depth > 24 {
				return ErrAssetUnsafe
			}
		case xml.EndElement:
			depth--
		case xml.CharData:
			if strings.TrimSpace(string(t)) != "" {
				return ErrAssetUnsafe
			}
		case xml.Comment:
		case xml.ProcInst:
			if t.Target != "xml" || nodes != 0 {
				return ErrAssetUnsafe
			}
		default:
			return ErrAssetUnsafe
		}
	}
	if depth != 0 || nodes < 2 {
		return ErrAssetUnsafe
	}
	return nil
}
