package design

import "slices"

// Image framing (schema 28). A photo can fill a fixed box or keep one shape:
// imageFit says whether it is cropped (cover), shown whole (contain) or
// stretched (fill), imageRatio gives the box a shape, and imagePosition says
// which part of the photo stays visible. "natural" undoes the shape an earlier
// device set. The stored file never changes.

// ImageFrameProp reports whether base is one of the framing properties.
func ImageFrameProp(base string) bool {
	return base == "imageFit" || base == "imageRatio" || base == "imagePosition"
}

// HasImageFrame reports authored framing at any screen size.
func (n Node) HasImageFrame() bool {
	if n.Type != NodeImage {
		return false
	}
	for key, value := range n.Props {
		if base, _ := SplitProp(key); value != "" && ImageFrameProp(base) {
			return true
		}
	}
	return false
}

// VariesPerDevice reports whether a prop has an override at any screen size.
func (n Node) VariesPerDevice(props ...string) bool {
	for key, value := range n.Props {
		if base, device := SplitProp(key); device != "" && value != "" && slices.Contains(props, base) {
			return true
		}
	}
	return false
}
