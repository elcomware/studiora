package wordpress

import (
	"fmt"
	"net/url"
	"strings"

	"studiora/internal/domain/design"
)

const galleryNativeViewerNote = "This published photo-only section becomes an editable native Gallery. WordPress 7.0 and later offer grouped enlargement; Crops carry over, and the native Gallery keeps the number of columns; masonry, mosaic and slider layouts do not carry over."

// WordPress stretches the photos of a short last row. Studio's grid keeps
// every photo the same size.
const (
	nativeGalleryClass = "studiora-photos"
	nativeGalleryCSS   = ":root .wp-block-gallery.has-nested-images." + nativeGalleryClass + " > figure.wp-block-image { flex-grow: 0; }\n"
)

// nativeGalleryBody only opts known photo-only bodies into the core viewer.
// Leave mixed, customized, incomplete or ambiguous editable content alone.
func nativeGalleryBody(n design.Node, assetURL func(string) string) (int, []string, bool) {
	idx, ok := n.GalleryBody()
	if !ok || assetURL == nil {
		return 0, nil, false
	}
	body := n.Children[idx]
	if body.Type != design.NodeGroup || len(body.Children) < 2 || len(body.Children) > 30 {
		return 0, nil, false
	}
	for i, child := range n.Children {
		if i != idx && child.SectionSlot() == "body" {
			return 0, nil, false
		}
	}
	sources := make([]string, len(body.Children))
	for i, photo := range body.Children {
		if photo.Type != design.NodeImage || len(photo.Children) != 0 {
			return 0, nil, false
		}
		for key := range photo.Props {
			switch key {
			case "src", "alt", "caption", "galleryCrop":
			default:
				return 0, nil, false
			}
		}
		src := photo.Prop("src")
		if name := themeAsset(src); name != "" {
			src = assetURL(name)
		}
		u, err := url.Parse(src)
		if err != nil || u.Hostname() == "" || (u.Scheme != "https" && u.Scheme != "http") || u.User != nil {
			return 0, nil, false
		}
		sources[i] = src
	}
	return idx, sources, true
}

// galleryShape carries a gallery photo's crop as the Image block's own shape.
func galleryShape(photo design.Node, attrs map[string]any) []string {
	ratio := map[string]string{"square": "1:1", "portrait": "3:4", "landscape": "4:3"}[photo.Prop("galleryCrop")]
	if ratio == "" || photo.HasImageFrame() {
		return nil
	}
	return imageShape(design.Node{Type: photo.Type, Props: map[string]string{"imageRatio": ratio}}, attrs)
}

func (w *blockWriter) nativeGallery(photos []design.Node, sources []string, columns string, viewer bool) {
	count := 3
	if columns != "" {
		count = atoi(columns)
	}
	w.open("gallery", map[string]any{"className": nativeGalleryClass, "columns": count, "imageCrop": false, "linkTo": "none"})
	w.raw(fmt.Sprintf(`<figure class="wp-block-gallery has-nested-images columns-%d %s">`, count, nativeGalleryClass))
	for i, photo := range photos {
		attrs := map[string]any{"linkDestination": "none", "lightbox": map[string]bool{"enabled": !viewer}}
		style := ""
		if shape := galleryShape(photo, attrs); len(shape) > 0 {
			style = ` style="` + strings.Join(shape, ";") + `"`
		}
		w.open("image", attrs)
		w.raw(fmt.Sprintf(`<figure class="wp-block-image"><img src="%s" alt="%s"%s/>`, esc(sources[i]), esc(photo.Prop("alt")), style))
		if caption := photo.Prop("caption"); caption != "" {
			w.raw(`<figcaption class="wp-element-caption">` + esc(caption) + `</figcaption>`)
		}
		w.raw("</figure>")
		w.close("image")
		w.raw("\n")
	}
	w.raw("</figure>")
	w.close("gallery")
}
