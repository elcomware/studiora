package html

import (
	"studiora/internal/adapters/targets/capabilitycatalog"
	"studiora/internal/ports"
)

func capabilities() []ports.Capability {
	explicit := []ports.Capability{
		{Feature: "node.published-page-list", Support: ports.CapabilityNative, Note: "The list is projected from matching published site pages at export; it does not keep syncing after export."},
		{Feature: "element.visitorList", Support: ports.CapabilityNative, Note: "Native lists stay readable without JavaScript. The visitor controls run locally on published pages with an unambiguous anchor."},
		{Feature: "element.nestedList", Support: ports.CapabilityNative},
		{Feature: "element.richListItem", Support: ports.CapabilityNative},
		{Feature: "element.listColumns", Support: ports.CapabilityNative},
		{Feature: "element.inlineList", Support: ports.CapabilityNative},
		{Feature: "container.grid", Support: ports.CapabilityNative},
		{Feature: "node.form", Support: ports.CapabilityEmulated, Note: FormDeliveryNote},
		{Feature: "node.choice", Support: ports.CapabilityNative, Note: "Native radio buttons. Adding the answers to a button's link needs JavaScript; without it the link still opens."},
		{Feature: "node.tabs", Support: ports.CapabilityNative, Note: "Without JavaScript the tabs are expandable sections, one under the other."},
		{Feature: "container.background", Support: ports.CapabilityNative, Note: "Without JavaScript a video and moving colours still play, but without the pause button, and a slideshow stays on its first picture."},
		{Feature: "container.filter", Support: ports.CapabilityNative, Note: "Every element stays visible without JavaScript. The filter buttons run locally on published pages."},
		{Feature: "container.photoViewer", Support: ports.CapabilityNative, Note: "Photos open large on published pages. Without JavaScript they stay as they are."},
		{Feature: "element.dividerGallery", Support: ports.CapabilityNative},
		{Feature: "section.gallery", Support: ports.CapabilityNative},
		{Feature: "site.language", Support: ports.CapabilityNative},
		{Feature: "site.locales", Support: ports.CapabilityNative},
		{Feature: "site.direction", Support: ports.CapabilityNative},
		{Feature: "site.icon", Support: ports.CapabilityNative},
		{Feature: "site.thumbnail", Support: ports.CapabilityNative},
		{Feature: "site.customCss", Support: ports.CapabilityNative},
		{Feature: "site.customJs", Support: ports.CapabilityNative},
		{Feature: "site.seo", Support: ports.CapabilityNative},
		{Feature: "site.scrollbar", Support: ports.CapabilityNative, Note: "Optional visitor scrollbar colours. Native controls are retained; incomplete or low-contrast choices and browser accessibility preferences fall back to browser colours."},
		{Feature: "site.storefront", Support: ports.CapabilityNone, Note: "The exported pages do not assign shop, product, cart or checkout layouts. Use a destination with storefront layout support."},
		{Feature: "node.contact-form", Support: ports.CapabilityNone, Note: "The static page does not deliver contact messages. Use a separate contact service or a destination with delivery support."},
		{Feature: "tokens.scrollToTop", Support: ports.CapabilityNative},
		{Feature: "tokens.scrollToTopStyle", Support: ports.CapabilityNative},
	}
	for _, kind := range []string{"post-list", "post-title", "post-date", "post-author", "post-categories", "post-excerpt", "post-image", "post-read-more", "pagination"} {
		explicit = append(explicit, ports.Capability{Feature: "node." + kind, Support: ports.CapabilityNone,
			Note: "The editor can preview sample posts, but this export does not publish a post collection. Choose a destination with published posts."})
	}
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Nodes(ports.CapabilityNative, ""))
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Styles(ports.CapabilityNative, ""))
	return capabilitycatalog.Add(explicit, capabilitycatalog.Tokens(ports.CapabilityNative, ""))
}
