package wordpress

import (
	"studiora/internal/adapters/targets/capabilitycatalog"
	"studiora/internal/ports"
)

const galleryFallbackNote = "Photos and captions stay in editable WordPress Image blocks. Eligible published photo-only sections can use the native Gallery viewer; other sections retain their existing blocks. Crops carry over, and the native Gallery keeps the number of columns; masonry, mosaic and slider layouts do not carry over."

const gridFallbackNote = "Each grid cell exports as an editable Group in a vertical stack in reading order. Vertical spacing carries over. Horizontal gaps and the grid layout do not carry over."

const dividerFallbackNote = "Dividers use native Separator or Spacer blocks. Center text, images and icons stay available as separate content; edge shapes and decorative compositions are simplified, Spacer height is not responsive, and separator semantics follow the destination."

const richListEditingNote = "Details become editable core blocks inside native list items. In WordPress, the normal inserter cannot add another detail Group to those items; add new rich items in Studiora."

const cardFilterEditingNote = "The generated theme adds the filter buttons to the editable native group. Labels are class names on its blocks; change them in Studiora and export again."

const choiceEditingNote = "The question is an editable native Paragraph and its options an editable native List; the generated theme shows them as radio buttons to visitors."

const tabsEditingNote = "Each tab is an editable native Details block; the generated theme shows them as tabs to visitors. The WordPress editor lists them one under the other."

const visitorListEditingNote = "The generated theme adds the visitor controls to the editable native list. Manage the list’s control settings and category labels in Studiora."

const publishedPageListOmission = "The published-page list is not included in WordPress or WooCommerce output. Use Static HTML for this collection."

func capabilities() []ports.Capability {
	explicit := []ports.Capability{
		{Feature: "node.published-page-list", Support: ports.CapabilityNone, Note: publishedPageListOmission},
		{Feature: "element.visitorList", Support: ports.CapabilityEmulated, Note: visitorListEditingNote},
		{Feature: "element.nestedList", Support: ports.CapabilityNative},
		{Feature: "element.richListItem", Support: ports.CapabilityEmulated, Note: richListEditingNote},
		{Feature: "element.inlineList", Support: ports.CapabilityEmulated, Note: "The exported theme renders inline separators; items remain native editable list blocks."},
		{Feature: "element.listColumns", Support: ports.CapabilityEmulated, Note: "Native lists remain editable. The exported theme carries their responsive columns through CSS."},
		{Feature: "container.grid", Support: ports.CapabilityEmulated, Note: gridFallbackNote},
		{Feature: "container.background", Support: ports.CapabilityEmulated, Note: backgroundEditingNote},
		{Feature: "container.filter", Support: ports.CapabilityEmulated, Note: cardFilterEditingNote},
		{Feature: "container.photoViewer", Support: ports.CapabilityEmulated, Note: "The theme's script opens the photos of the editable native group, with the words beside each. New photos added in WordPress open too."},
		{Feature: "style.rowGap", Support: ports.CapabilityEmulated, Note: "The theme carries vertical grid spacing as CSS between stacked, editable Groups."},
		{Feature: "style.columnGap", Support: ports.CapabilityEmulated, Note: "Grid cells export in one vertical stack, so their horizontal gap has no visible effect."},
		{Feature: "element.dividerGallery", Support: ports.CapabilityEmulated, Note: dividerFallbackNote},
		{Feature: "section.gallery", Support: ports.CapabilityEmulated, Note: galleryFallbackNote},
		{Feature: "site.language", Support: ports.CapabilityNone, Note: "Visitors see the language set on the live site. Set the language in WordPress Settings → General → Site Language."},
		{Feature: "site.direction", Support: ports.CapabilityNone, Note: "The live site's language sets the text direction. Choose a language with the intended direction in WordPress Settings → General."},
		{Feature: "site.locales", Support: ports.CapabilityCompanion, Companion: "Polylang", Note: "Each language is imported as pages of its own, in its language and reading direction, linked by the language switcher. Addresses such as /fr/ need Polylang: import the pages, then assign their languages and translations."},
		{Feature: "site.icon", Support: ports.CapabilityNative},
		{Feature: "site.thumbnail", Support: ports.CapabilityNative},
		{Feature: "site.customCss", Support: ports.CapabilityNative},
		{Feature: "site.customJs", Support: ports.CapabilityNative},
		{Feature: "site.seo", Support: ports.CapabilityEmulated, Note: "The export carries the search and sharing defaults but uses the destination site's URL. Check that address before publishing."},
		{Feature: "site.scrollbar", Support: ports.CapabilityEmulated, Note: "Optional visitor scrollbar colours. Native controls are retained; incomplete or low-contrast choices and browser accessibility preferences fall back to browser colours."},
		{Feature: "site.storefront", Support: ports.CapabilityNone, Note: "The export uses ordinary page layouts, not the authored store layouts. Choose a target with storefront layout support."},
		{Feature: "tokens.scrollToTop", Support: ports.CapabilityNative},
		{Feature: "tokens.scrollToTopStyle", Support: ports.CapabilityEmulated, Note: "The theme stylesheet preserves the chosen appearance; it is not a separate WordPress editor setting."},
		{Feature: "node.language-switcher", Support: ports.CapabilityNative, Note: "Links the published versions of the imported page. Where Polylang runs, it decides the links."},
		{Feature: "node.download-list", Support: ports.CapabilityEmulated, Note: "The portable site content includes published page downloads as editable lists and local attachments. Draft-only files, theme regions and live previews do not publish them."},
		{Feature: "node.form", Support: ports.CapabilityCompanion, Companion: "Studiora Contact", Since: "6.6", Note: formEditingNote},
		{Feature: "node.choice", Support: ports.CapabilityEmulated, Note: choiceEditingNote},
		{Feature: "node.tabs", Support: ports.CapabilityEmulated, Note: tabsEditingNote},
		{Feature: "node.contact-form", Support: ports.CapabilityCompanion, Companion: "Studiora Contact", Since: "6.6", Note: "Visitors see a form placeholder until the optional companion is installed and delivery is enabled."},
	}
	for _, kind := range []string{"heading", "paragraph", "button", "image", "columns", "column", "list", "list-item", "separator", "table", "table-row", "table-cell", "site-title", "site-logo", "site-tagline", "page-title"} {
		explicit = append(explicit, ports.Capability{Feature: "node." + kind, Support: ports.CapabilityNative})
	}
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Nodes(ports.CapabilityEmulated, "It becomes the closest WordPress blocks or generated markup, so its controls in the WordPress editor can differ."))
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Styles(ports.CapabilityEmulated, "The theme carries the styling through generated CSS where the selected block supports it."))
	return capabilitycatalog.Add(explicit, capabilitycatalog.Tokens(ports.CapabilityNative, ""))
}
