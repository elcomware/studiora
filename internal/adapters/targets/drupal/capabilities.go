package drupal

import (
	"studiora/internal/adapters/targets/capabilitycatalog"
	"studiora/internal/ports"
)

const galleryOmissionNote = "Drupal theme export does not install this gallery, its photo content, or its viewer."

const nestedListOmissionNote = "The Drupal theme does not install this authored nested list or its indicator choices."

const listColumnsOmissionNote = "The Drupal theme does not install this authored list or its responsive column layout."

const listInlineOmissionNote = "The Drupal theme does not install this authored list or its inline separators."

const backgroundOmissionNote = "The Drupal theme does not install this authored group, its elements or the background behind them."

const cardFilterOmissionNote = "The Drupal theme does not install this authored group, its elements or their filter buttons."
const gridOmissionNote = "The Drupal theme does not install this authored grid or the content in its cells."

const dividerOmissionNote = "Drupal theme export does not install this authored divider or spacer."

const richListOmissionNote = "The Drupal theme does not install this authored list item or its rich details."

const publishedPageListOmission = "Drupal theme export does not install the published-page list or its authored content. Use Static HTML for this collection."

func capabilities() []ports.Capability {
	explicit := []ports.Capability{
		{Feature: "node.published-page-list", Support: ports.CapabilityNone, Note: publishedPageListOmission},
		{Feature: "element.visitorList", Support: ports.CapabilityNone, Note: "Drupal theme export does not install this authored list or its visitor controls."},
		{Feature: "element.nestedList", Support: ports.CapabilityNone, Note: nestedListOmissionNote},
		{Feature: "element.richListItem", Support: ports.CapabilityNone, Note: richListOmissionNote},
		{Feature: "element.inlineList", Support: ports.CapabilityNone, Note: listInlineOmissionNote},
		{Feature: "element.listColumns", Support: ports.CapabilityNone, Note: listColumnsOmissionNote},
		{Feature: "container.grid", Support: ports.CapabilityNone, Note: gridOmissionNote},
		{Feature: "container.background", Support: ports.CapabilityNone, Note: backgroundOmissionNote},
		{Feature: "container.filter", Support: ports.CapabilityNone, Note: cardFilterOmissionNote},
		{Feature: "element.dividerGallery", Support: ports.CapabilityNone, Note: dividerOmissionNote},
		{Feature: "section.gallery", Support: ports.CapabilityNone, Note: galleryOmissionNote},
		{Feature: "site.language", Support: ports.CapabilityNone, Note: "Visitors will see the language configured in Drupal. Set the site's language in Drupal after installing the theme."},
		{Feature: "site.direction", Support: ports.CapabilityNone, Note: "Drupal uses the text direction of the active language. Set that language's direction in Drupal; the theme cannot set it for the site."},
		{Feature: "site.icon", Support: ports.CapabilityNone, Note: "The design's browser tab icon is not activated by this theme. Set the favicon in Drupal's theme settings after installation."},
		{Feature: "site.thumbnail", Support: ports.CapabilityNone, Note: "The design's preview image is not installed as the theme thumbnail. Add a preview image to the installed theme if you want it shown in the theme picker."},
		{Feature: "site.locales", Support: ports.CapabilityNone, Note: "The theme does not install translated pages or navigation. Set up languages and link the published translations in Drupal."},
		{Feature: "site.customCss", Support: ports.CapabilityNone, Note: "Custom website styles are not applied by this theme. Add the styles to the installed Drupal theme if the site needs them."},
		{Feature: "site.customJs", Support: ports.CapabilityNone, Note: "Custom website scripts do not run after installation. Review and install any scripts the site needs separately in Drupal."},
		{Feature: "site.seo", Support: ports.CapabilityNone, Note: "The theme does not set the live site's search and sharing defaults. Set the public site address and metadata in Drupal."},
		{Feature: "site.scrollbar", Support: ports.CapabilityEmulated, Note: "Optional visitor scrollbar colours. Native controls are retained; incomplete or low-contrast choices and browser accessibility preferences fall back to browser colours."},
		{Feature: "site.storefront", Support: ports.CapabilityNone, Note: "Shop, product, cart and checkout layouts are not assigned by this theme. Configure them in the destination's commerce tools."},
		{Feature: "tokens.scrollToTop", Support: ports.CapabilityNone, Note: "The exported theme does not add a back-to-top link. Add one in your Drupal layout if visitors should be able to return to the top of the page."},
		{Feature: "tokens.scrollToTopStyle", Support: ports.CapabilityNone, Note: "This appearance is not installed because the exported theme does not include a back-to-top link."},
	}
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Nodes(ports.CapabilityNone, "The theme does not install authored content or regions. Recreate these in the destination's page or block editor."))
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Styles(ports.CapabilityNone, "Styles for authored elements are not applied to existing Drupal content. Add the content and configure its layout after installation."))
	return capabilitycatalog.Add(explicit, capabilitycatalog.Tokens(ports.CapabilityEmulated, "The theme carries these settings as generated CSS, not editable CMS settings."))
}
