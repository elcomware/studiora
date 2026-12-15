package html

import "studiora/internal/ports"

func capabilities() []ports.Capability {
	return []ports.Capability{
		{Feature: "site.language", Support: ports.CapabilityNative},
		{Feature: "site.locales", Support: ports.CapabilityNative},
		{Feature: "site.direction", Support: ports.CapabilityNative},
		{Feature: "site.icon", Support: ports.CapabilityNative},
		{Feature: "site.thumbnail", Support: ports.CapabilityNative},
		{Feature: "site.customCss", Support: ports.CapabilityNative},
		{Feature: "site.customJs", Support: ports.CapabilityNative},
		{Feature: "site.seo", Support: ports.CapabilityNative},
		{Feature: "site.storefront", Support: ports.CapabilityNone, Note: "The exported pages do not assign shop, product, cart or checkout layouts. Use a destination with storefront layout support."},
		{Feature: "tokens.scrollToTop", Support: ports.CapabilityNative},
	}
}
