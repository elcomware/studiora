package design

import "slices"

var galleryLayouts = []string{"", "grid", "masonry", "mosaic", "slider", "filmstrip"}
var galleryCrops = []string{"", "natural", "square", "portrait", "landscape"}

// GalleryLayout opts an actual Gallery preset into a portable display mode.
// No mode is inferred for old sections.
func (n Node) GalleryLayout() string {
	category, _ := n.SectionLayout()
	if layout := n.Prop("galleryLayout"); category == "gallery" && slices.Contains(galleryLayouts, layout) {
		return layout
	}
	return ""
}

// GalleryBody is the ordinary editable body containing the section's images.
// It never promotes a nested or unrelated image into the gallery.
func (n Node) GalleryBody() (int, bool) {
	if n.GalleryLayout() != "" {
		for i, child := range n.Children {
			if child.SectionSlot() == "body" {
				return i, true
			}
		}
	}
	return 0, false
}
