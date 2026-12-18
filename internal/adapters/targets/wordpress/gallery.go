package wordpress

import (
	"fmt"
	"net/url"

	"studiora/internal/domain/design"
)

const galleryNativeViewerNote = "This published photo-only section becomes an editable native Gallery. WordPress 7.0 and later offer grouped enlargement; Studio layouts and crops do not carry over."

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

func (w *blockWriter) nativeGallery(photos []design.Node, sources []string) {
	w.open("gallery", map[string]any{"columns": 3, "imageCrop": false, "linkTo": "none"})
	w.raw(`<figure class="wp-block-gallery has-nested-images columns-3">`)
	for i, photo := range photos {
		w.open("image", map[string]any{"linkDestination": "none", "lightbox": map[string]bool{"enabled": true}})
		w.raw(fmt.Sprintf(`<figure class="wp-block-image"><img src="%s" alt="%s"/>`, esc(sources[i]), esc(photo.Prop("alt"))))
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
