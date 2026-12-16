package design

import (
	"slices"
	"strings"
)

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

// FAQMode opts an actual FAQ section into a disclosure behavior without
// changing legacy groups or unrelated editable details.
func (n Node) FAQMode() string {
	category, _ := n.SectionLayout()
	if mode := n.Prop("faqMode"); category == "faq" && (mode == "single" || mode == "multiple") {
		return mode
	}
	return ""
}

// FAQAnswer extracts the authored words of a text-only answer. Do not emit
// incomplete structured data if an answer still has demo copy or embeds.
func (n Node) FAQAnswer() (question, answer string, ok bool) {
	if n.Type != NodeDetails || SectionSampleCopy(n) {
		return "", "", false
	}
	question = strings.TrimSpace(n.Prop("summary"))
	var parts []string
	var text func([]Node) bool
	text = func(nodes []Node) bool {
		for _, child := range nodes {
			if SectionSampleCopy(child) {
				return false
			}
			switch child.Type {
			case NodeParagraph, NodeHeading, NodeQuote, NodeListItem:
				if s := strings.TrimSpace(child.Prop("text")); s != "" {
					parts = append(parts, s)
				}
			case NodeList:
				if !text(child.Children) {
					return false
				}
			default:
				return false
			}
		}
		return true
	}
	if question != "" && text(n.Children) && len(parts) > 0 {
		return question, strings.Join(parts, "\n"), true
	}
	return "", "", false
}
