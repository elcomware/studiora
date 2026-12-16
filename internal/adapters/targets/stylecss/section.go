package stylecss

import "studiora/internal/domain/design"

// SectionClasses supplies the same allowlisted identifiers to the canvas,
// the static site and native blocks. Ordinary groups keep their old class list.
func SectionClasses(n design.Node) string {
	if category, frame := n.SectionLayout(); frame != "" {
		return "studiora-section section-category-" + category + " section-frame-" + frame
	}
	if slot := n.SectionSlot(); slot != "" {
		return "section-slot-" + slot
	}
	return ""
}

func SectionCSS(d *design.Document) string {
	var used func([]design.Node) bool
	used = func(nodes []design.Node) bool {
		for _, n := range nodes {
			if _, f := n.SectionLayout(); f != "" || used(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Pages {
		if used(p.Nodes) {
			return sectionCSS
		}
	}
	for _, p := range d.Parts {
		if used(p.Nodes) {
			return sectionCSS
		}
	}
	for _, p := range d.Templates {
		if used(p.Nodes) {
			return sectionCSS
		}
	}
	return ""
}

// Items without known slots always take a full, ordinary row. The content
// only switches to columns when the actual section has room, not the viewport.
const sectionCSS = `
.studiora-section {
  --section-gap: clamp(.9rem,2.5vw,1.7rem);
  container: studiora-section / inline-size;
  display: grid; grid-template-columns: repeat(2,minmax(0,1fr));
  align-items: start; gap: var(--section-gap);
  padding-block: clamp(1.25rem,4vw,3.5rem);
}
.studiora-section > * { grid-column: 1 / -1; min-inline-size: 0; overflow-wrap: anywhere; }
.studiora-section > :is(.section-slot-lead,.section-slot-body,.section-slot-action) { margin-block: 0; }
.studiora-section figure { margin-inline: 0; }
.studiora-section img { max-inline-size: 100%; height: auto; }
.studiora-section.section-frame-center { text-align: center; }
.studiora-section.section-frame-center > :is(.section-slot-lead,.section-slot-body) { inline-size: min(100%,54rem); justify-self: center; }
.studiora-section.section-frame-panel {
  border: 1px solid color-mix(in srgb,currentColor 18%,transparent);
  padding-inline: clamp(1rem,3vw,2.5rem);
}
.studiora-section.section-frame-band {
  background: color-mix(in srgb,currentColor 7%,transparent);
  padding-inline: clamp(1rem,3vw,2.5rem);
}
.studiora-section.section-frame-compact { --section-gap: .75rem; padding-block: 1rem; }
.studiora-section.section-frame-editorial { grid-template-columns: minmax(0,2fr) minmax(0,3fr); }
.studiora-section.section-frame-editorial > .section-slot-lead { border-block-start: 2px solid currentColor; padding-block-start: .65rem; }
@container studiora-section (min-width: 44rem) {
  .studiora-section:is(.section-frame-left,.section-frame-right,.section-frame-editorial):has(> .section-slot-lead:first-child + .section-slot-body) > .section-slot-lead:first-child { grid-column: 1; grid-row: 1; }
  .studiora-section:is(.section-frame-left,.section-frame-right,.section-frame-editorial) > .section-slot-lead:first-child + .section-slot-body { grid-column: 2; grid-row: 1; }
  .studiora-section.section-frame-right:has(> .section-slot-lead:first-child + .section-slot-body) > .section-slot-lead:first-child { grid-column: 2; }
  .studiora-section.section-frame-right > .section-slot-lead:first-child + .section-slot-body { grid-column: 1; }
}
`
