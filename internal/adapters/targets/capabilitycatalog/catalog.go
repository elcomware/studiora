// Package capabilitycatalog lists the feature IDs proven by the shared
// vocabulary and export coverage. Adapters assign the destination support.
// This list is intentionally explicit so a new design field needs a decision.
package capabilitycatalog

import "studiora/internal/ports"

func Nodes(support ports.CapabilitySupport, note string) []ports.Capability {
	return group(support, note,
		"node.area",
		"node.breadcrumbs",
		"node.button",
		"node.column",
		"node.choice",
		"node.choice-option",
		"node.form",
		"node.form-field",
		"node.columns",
		"node.common.anchor",
		"node.common.filterLabels",
		"node.contact-form",
		"node.content",
		"node.copyright",
		"node.details",
		"node.description-list",
		"node.description-item",
		"node.download-list",
		"node.embed",
		"node.group",
		"node.heading",
		"node.icon",
		"node.image",
		"node.language-switcher",
		"node.list",
		"node.list-item",
		"node.map",
		"node.menu",
		"node.page-title",
		"node.pagination",
		"node.paragraph",
		"node.part",
		"node.post-author",
		"node.post-categories",
		"node.post-date",
		"node.post-excerpt",
		"node.post-image",
		"node.post-list",
		"node.post-read-more",
		"node.post-title",
		"node.quote",
		"node.separator",
		"node.site-logo",
		"node.site-tagline",
		"node.site-title",
		"node.slide",
		"node.slideshow",
		"node.social-link",
		"node.social-links",
		"node.spacer",
		"node.tab",
		"node.table",
		"node.table-cell",
		"node.table-row",
		"node.tabs",
		"node.video",
	)
}

func Styles(support ports.CapabilitySupport, note string) []ports.Capability {
	return group(support, note,
		"style.advancedCss",
		"style.animation",
		"style.animationDelay",
		"style.appears",
		"style.background",
		"style.backgroundAttachment",
		"style.backgroundImage",
		"style.backgroundOverlay",
		"style.backgroundOverlayOpacity",
		"style.backgroundPosition",
		"style.backgroundSize",
		"style.backgroundVideo",
		"style.borderColor",
		"style.borderRadius",
		"style.backgroundInset",
		"style.backgroundRepeat",
		"style.backgroundWidth",
		"style.borderSides",
		"style.slideGap",
		"style.slidesShown",
		"style.borderStyle",
		"style.borderWidth",
		"style.boxHeight",
		"style.boxWidth",
		"style.color",
		"style.columnGap",
		"style.fontFamily",
		"style.fontSize",
		"style.fontWeight",
		"style.gradientAngle",
		"style.gradientFrom",
		"style.gradientFromStop",
		"style.gradientTo",
		"style.gradientToStop",
		"style.gradientType",
		"style.gradientVia",
		"style.gradientViaStop",
		"style.hidden",
		"style.imageFit",
		"style.imagePosition",
		"style.imageRatio",
		"style.letterSpacing",
		"style.maxFontSize",
		"style.lineHeight",
		"style.margin",
		"style.marginBottom",
		"style.marginLeft",
		"style.marginRight",
		"style.marginTop",
		"style.marginX",
		"style.marginY",
		"style.maxHeight",
		"style.maxWidth",
		"style.minHeight",
		"style.minWidth",
		"style.offsetBottom",
		"style.offsetLeft",
		"style.offsetRight",
		"style.offsetTop",
		"style.padding",
		"style.paddingBottom",
		"style.paddingLeft",
		"style.paddingRight",
		"style.paddingTop",
		"style.paddingX",
		"style.paddingY",
		"style.position",
		"style.rotate",
		"style.rowGap",
		"style.shadow",
		"style.textAlign",
		"style.textDecoration",
		"style.textTransform",
		"style.textWrap",
		"style.texture",
		"style.textureOpacity",
		"style.textureTone",
		"style.zIndex",
	)
}

func Tokens(support ports.CapabilitySupport, note string) []ports.Capability {
	return group(support, note,
		"tokens.base",
		"tokens.body",
		"tokens.colors",
		"tokens.contentWidth",
		"tokens.elements",
		"tokens.fontSizes",
		"tokens.fonts",
		"tokens.spacing",
		"tokens.regionGap",
		"tokens.wideWidth",
	)
}

// Add appends the shared defaults, keeping explicit adapter decisions first.
// It never adds features not listed in a default group or adapter catalogue.
func Add(declared, defaults []ports.Capability) []ports.Capability {
	out := append([]ports.Capability(nil), declared...)
	seen := make(map[string]bool, len(out))
	for _, capability := range out {
		seen[capability.Feature] = true
	}
	for _, capability := range defaults {
		if !seen[capability.Feature] {
			out = append(out, capability)
			seen[capability.Feature] = true
		}
	}
	return out
}

func group(support ports.CapabilitySupport, note string, keys ...string) []ports.Capability {
	out := make([]ports.Capability, len(keys))
	for i, key := range keys {
		out[i] = ports.Capability{Feature: key, Support: support, Note: note}
	}
	return out
}
