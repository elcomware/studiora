package drupal

import (
	"studiora/internal/adapters/targets/capabilitycatalog"
	"studiora/internal/ports"
)

const (
	postsNote    = "Articles are not part of the Drupal export yet. Layouts for a list of articles or a single article are left out; pages are complete."
	contactNote  = "Drupal's own contact form sends the messages to the site's email address. Set that address in Drupal under Configuration, Basic site settings. Drupal 12 needs the Contact module from drupal.org for it."
	pageListNote = "The list holds the pages that were published at the time of the export. Change it in Drupal by hand, or export again."
	resourceNote = "The list holds the menu's links at the time of the export. Later changes to the menu in Drupal do not change it."
	addressNote  = "Drupal uses the address it is installed at. A list of pages for search engines (sitemap) needs a module such as Simple XML Sitemap."
	codeNote     = "In Drupal this section is edited as code, because Drupal's text editor would change its markup."
)

func capabilities() []ports.Capability {
	native := func(feature, note string) ports.Capability {
		return ports.Capability{Feature: feature, Support: ports.CapabilityNative, Note: note}
	}
	emulated := func(feature, note string) ports.Capability {
		return ports.Capability{Feature: feature, Support: ports.CapabilityEmulated, Note: note}
	}
	explicit := []ports.Capability{
		emulated("node.published-page-list", pageListNote),
		native("element.visitorList", "The visitor controls run on pages with an unambiguous anchor. The list stays readable without JavaScript."),
		native("element.nestedList", ""),
		native("element.richListItem", ""),
		native("element.inlineList", ""),
		native("element.listColumns", ""),
		native("container.grid", ""),
		native("container.background", ""),
		native("container.filter", "Every element stays visible without JavaScript."),
		native("container.photoViewer", "Without JavaScript the photos stay as they are."),
		native("element.dividerGallery", ""),
		native("section.gallery", ""),
		native("site.language", "Becomes the language of a new Drupal site. A site that already has content keeps its own."),
		native("site.direction", "Set on the language in Drupal."),
		native("site.icon", ""),
		native("site.thumbnail", ""),
		native("site.locales", "Pages are ordinary Drupal translations. Menus and shared areas have one version for all languages."),
		native("site.customCss", ""),
		native("site.customJs", ""),
		native("site.seo", addressNote),
		native("site.scrollbar", "Optional visitor scrollbar colours. Native controls are retained; incomplete or low-contrast choices and browser accessibility preferences fall back to browser colours."),
		{Feature: "site.storefront", Support: ports.CapabilityNone, Note: "Shop, product, cart and checkout layouts are not assigned by this theme. Configure them in the destination's commerce tools."},
		native("tokens.scrollToTop", ""),
		native("tokens.scrollToTopStyle", ""),
		native("node.menu", "An ordinary Drupal menu, edited under Structure, Menus."),
		native("node.contact-form", contactNote),
		native("node.area", "Part of the shared area it is in, edited there."),
		emulated("node.form", codeNote),
		emulated("node.choice", codeNote),
		emulated("node.slideshow", codeNote),
		emulated("node.map", codeNote),
		emulated("node.embed", codeNote),
	}
	for _, kind := range []string{"post-list", "post-title", "post-date", "post-author", "post-categories", "post-excerpt", "post-image", "post-read-more", "pagination"} {
		explicit = append(explicit, ports.Capability{Feature: "node." + kind, Support: ports.CapabilityNone, Note: postsNote})
	}
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Nodes(ports.CapabilityNative, ""))
	explicit = capabilitycatalog.Add(explicit, capabilitycatalog.Styles(ports.CapabilityNative, ""))
	return capabilitycatalog.Add(explicit, capabilitycatalog.Tokens(ports.CapabilityEmulated, "The theme carries these settings as generated CSS, not editable CMS settings."))
}
