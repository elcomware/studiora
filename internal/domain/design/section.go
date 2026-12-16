package design

import "slices"

var sectionCategories = []string{"", "hero", "image-text", "features", "cards", "gallery", "testimonials", "pricing", "team", "logos", "steps", "faq", "contact", "cta", "blog", "events", "footer"}
var sectionFrames = []string{"", "stack", "center", "left", "right", "panel", "band", "compact", "editorial"}
var sectionSlots = []string{"", "lead", "body", "action"}

// SectionLayout returns only portable preset identifiers. Legacy groups and
// incomplete metadata remain ordinary content; no children are inferred or dropped.
func (n Node) SectionLayout() (category, frame string) {
	if n.Type != NodeGroup {
		return "", ""
	}
	category, frame = n.Prop("sectionCategory"), n.Prop("sectionFrame")
	if category == "" || frame == "" || !slices.Contains(sectionCategories, category) || !slices.Contains(sectionFrames, frame) {
		return "", ""
	}
	return category, frame
}

func (n Node) SectionSlot() string {
	if s := n.Prop("sectionSlot"); n.Type == NodeGroup && slices.Contains(sectionSlots, s) {
		return s
	}
	return ""
}
