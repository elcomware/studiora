package design

import "strings"

// Schema 28 groups the authoring controls that shipped together: image
// framing, richer gradients, colours with opacity, slideshow counters and
// placement, gallery columns, and buttons that open a page at a section.

// needsAuthoringControls reports a style value only schema 28 understands.
func needsAuthoringControls(base, value string) bool {
	return value != "" && (ImageFrameProp(base) || needsGradientControls(base, value))
}

func propsNeedAuthoringControls(props map[string]string) bool {
	for key, value := range props {
		if base, _ := SplitProp(key); needsAuthoringControls(base, value) {
			return true
		}
	}
	return false
}

func (n Node) usesAuthoringControls() bool {
	if propsNeedAuthoringControls(n.Props) {
		return true
	}
	switch n.Type {
	case NodeButton:
		return n.Prop("pageAnchor") != ""
	case NodeGroup:
		return n.Prop("galleryColumns") != ""
	case NodeSlideshow:
		return n.Prop("indicatorStyle") == "fraction" || n.Prop("indicatorPlacement") != "" ||
			n.Prop("navigationTone") != "" || n.Prop("arrowBackground") != "" || n.Prop("arrowColor") != "" || n.Prop("loop") != ""
	}
	return false
}

func (t Tokens) usesAuthoringControls() bool {
	for _, color := range t.Colors {
		if translucentHex.MatchString(color.Value) {
			return true
		}
	}
	if propsNeedAuthoringControls(t.Body) {
		return true
	}
	for _, props := range t.Elements {
		if propsNeedAuthoringControls(props) {
			return true
		}
	}
	return false
}

// checkAuthoringControls validates the content props of schema 28.
func (v *validator) checkAuthoringControls(path string, n Node) {
	if anchor := n.Prop("pageAnchor"); n.Type == NodeButton && anchor != "" {
		if !slugRe.MatchString(anchor) {
			v.add(path, "a button's section must be an anchor like our-team, got %q", anchor)
		}
		if n.Prop("page") == "" {
			v.add(path, "a button's section needs a page")
		}
	}
	if n.Type == NodeGroup && n.Prop("galleryColumns") != "" && n.GalleryLayout() == "" {
		v.add(path, "galleryColumns belongs only to a configured gallery section")
	}
	if color := n.Prop("arrowColor"); n.Type == NodeSlideshow && color != "" {
		if _, ok := v.doc.Tokens.Color(color); !ok {
			v.add(path, "arrowColor must be a site palette token")
		}
	}
	if v.doc.Schema < AuthoringControlsSchemaVersion && n.usesAuthoringControls() {
		v.add(path, "these controls require schema %d", AuthoringControlsSchemaVersion)
	}
}

// OpaqueHex is a colour's #rrggbb part, without any opacity.
func OpaqueHex(value string) string {
	if translucentHex.MatchString(value) {
		return value[:7]
	}
	return strings.ToLower(value)
}
