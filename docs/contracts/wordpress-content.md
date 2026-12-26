# WordPress content export (M3)

A site export produces an installable, companion-free theme and a separate
content folder or ZIP. A theme or plugin project does not produce this content
bundle. Live preview continues to use its local pages.json API, never WXR.

The portable bundle contains a WordPress eXtended RSS 1.2 file (content.xml),
a media/ folder for files stock WordPress accepts, and README.md with the
import steps and any fallbacks. Pages retain their published or draft state;
post templates and the editor's sample posts do not become live content.
Each authored menu is exported as a native Navigation record with nested
links. The companion plugin is optional and is not used to import the bundle.
Editor-only state, versions, users, credentials, and live CMS posts do not
ship. The theme remains independently installable and has its own default
inline menus and theme assets.

The synthetic source host is https://studiora.invalid. Import with the
official WordPress Importer / WP-CLI using the extracted media folder as its
attachment source and URL rewriting for local links. The exporter never
contacts that host. In current WordPress, normal core upload rules apply.
Unsupported native imports, such as SVG, stay in the companion-free theme;
the importer does not enable unsafe MIME types. WordPress XML cannot set
Reading options or connect the imported menu to an existing template; do
this explicitly in WordPress after reviewing the content. Do not overwrite
existing posts, menus, or Reading options on theme activation.

### Media in the live preview

pages.json lists the website's own files under `media`: `file` (in the theme,
relative to wp-content), `title`, `alt` and `stamp`, which changes with the
file. The companion plugin keeps one Media Library item for each, a copy in
the uploads folder, in the order the pages show them. It takes the same file
types as the portable content, so the library shows what an import brings. It
makes the small versions of pictures when the library first shows them, for a
few seconds in each request. Pages in the preview still read their pictures
from the theme. A file that leaves the design leaves the library; media added
in WordPress is not touched. The field is additive: an older companion plugin
ignores it.

### Published photo-only galleries

A managed gallery on a published site page can import as an editable native
Gallery with image enlargement, caption and alternative text. This requires
a simple body with only supported photos and intact media URLs. A mixed,
customized, incomplete, older unspecified or draft gallery keeps the regular
editable Group/Image output. Theme templates and live preview also keep the
regular blocks. WordPress 7.0 and later provide grouped browsing for the
native viewer; older core can offer individual enlargement instead. No
Studiora crop or special layout carries over, and no theme-wide image
enlargement setting is changed. Images are still present without scripts.

### Optional multilingual content

Multilingual exports keep the same ordinary native page records and add
a stable per-page import marker. The content bundle includes a versioned
language manifest and an opt-in WP-CLI handoff for Polylang. In preview
mode it never mutates pages; the explicit apply step refuses missing or
ambiguous records and conflicting memberships before it changes any
language. It does not activate Polylang, edit menus, change reading
settings, translate text, or publish drafts. Without it, each imported page
still carries its language, its reading direction and whether it translates
the home page. The theme then sets `lang`, `dir`, WordPress's own
right-to-left state and the home layout for that page, and leaves all four to
Polylang or WPML where one knows the page's language. The theme switcher only
renders where Polylang has linked visible translations.

### Optional published-page link preflight

A portable **WordPress Site** content pack with an existing multilingual
locale plan can also include `published-page-preflight.json` and
`preview-published-pages.php` for top-level collections on published pages.
This is a report, not an import extension or an editable list. Run it on
staging after importing the WXR and assigning the imported pages in
Polylang, using the command in the pack's README and a WordPress
administrator. It checks the exact project-scoped import identity and GUID,
publication and language, and gets the installed same-origin permalink
from WordPress. A missing, conflicting, unpublished or unverified page
receives a status without a guessed link. The script never applies changes
and does not generate or update a block. Monolingual portable content,
live preview, WooCommerce and Drupal do not include this report.

### Editable pricing and the visitor billing choice

When an authored pricing comparison has two distinguishable period rows,
the generated WordPress or WooCommerce theme adds a visitor-only choice.
Both periods, their prices and the shared features remain in one native Table.
The choice uses the authored labels and never stores a payment or preference.
Without JavaScript, in print, or if an editor changes a period label so it
no longer matches uniquely, both price rows remain visible. No option hides
a mismatched or unmarked ordinary table. The WordPress editor itself keeps
both rows available to edit.
