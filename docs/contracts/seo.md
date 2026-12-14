# Site and page discovery metadata (M4, first slice)

Studiora projects optionally set a public website URL, a default sharing
image and, per page, a search title, search description, sharing image
and search exclusion. Core page titles stay unchanged. Sharing pictures
must be local JPEG, PNG or WebP assets. Studiora never contacts an external
service to read, write, or preview these settings.

The static target emits escaped metadata, canonical links and a sitemap
on export when the public website URL is explicitly set. Draft and
search-excluded pages are not listed. The public base can include a
deployment subdirectory. The canvas never publishes a sitemap or
promotes its temporary preview address into search metadata.

WordPress uses its actual installation address and native canonical URL
and sitemap. Page metadata travels with the WordPress content records
and with the disposable companion preview. Activating the exported
theme cannot silently add page SEO to older unrelated content with the
same slug. The theme default sharing image can apply to eligible public
pages; per-page settings require the imported content. A noindex flag
excludes a published page from the sitemap, not from public access.

This slice does not implement translation catalogs, localized page sets,
remote font services, analytics or a full SEO plugin.
