package design

import "slices"

// HasSlideshowNavigation reports an authored, versioned control preference.
func (n Node) HasSlideshowNavigation() bool {
	return n.Type == NodeSlideshow && (n.Prop("arrowPlacement") != "" ||
		n.Prop("arrowAppearance") != "" || n.Prop("indicatorStyle") != "")
}

// SlideshowNavigation exposes only validated option values to the renderers,
// including callers that render a detached node outside the normal validation.
func (n Node) SlideshowNavigation() (placement, appearance, indicators string) {
	if n.Type != NodeSlideshow {
		return "", "", ""
	}
	valid := func(key string) string {
		value := n.Prop(key)
		if slices.Contains(Vocabulary[NodeSlideshow].Allowed[key], value) {
			return value
		}
		return ""
	}
	return valid("arrowPlacement"), valid("arrowAppearance"), valid("indicatorStyle")
}

// SlideshowStyleProp reports a style property only a slideshow can take.
func SlideshowStyleProp(base string) bool { return base == "slidesShown" || base == "slideGap" }

// ShowsSeveralSlides reports a slideshow with more than one slide in view at
// some screen size. Such a row slides; it cannot fade.
func (n Node) ShowsSeveralSlides() bool {
	for key, value := range n.Props {
		if base, _ := SplitProp(key); n.Type == NodeSlideshow && base == "slidesShown" && value != "" && value != "1" {
			return true
		}
	}
	return false
}
