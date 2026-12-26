# Roadmap

Each milestone has exit criteria. A milestone closes only when every
criterion has evidence in [STATUS](STATUS.md). CMS targets are added one at a
time, each with a fresh-install check like `tests/fresh`.

## M0: Foundation ✅
Repository, layering, checks, project kinds (site, theme, plugin), export,
and a fresh-WordPress verification harness.

## M0.5: CMS-neutral core ✅ (ADR 0008)
- [x] Neutral design document (`design/site.json`) with vocabulary and validation; node paths shared by issues and preview
- [x] `Target` port; WordPress target (block theme, plugin) and static HTML target; planned targets listed with milestones
- [x] New Project picks kind → name → home CMS → starter → folder; starters filtered by kind and CMS
- [x] One frontend: launcher and a Studio window per project (canvas from `/preview/`, click-to-select, inspector from the vocabulary, autosave with revision checks, undo, device widths)
- [x] "Export as…" any usable target, with a compatibility report first; plugins only to their CMS
- [x] Live preview wiring: compile into `.studiora/build`, Playground mounts, rebuild on save
- [x] `verify:fresh`: compiled themes (Blank, Simple) and the plugin starter install and render on stock WordPress 7.2, every template block parses

## M1: First desktop test
**New Project → name → WordPress → template or blank → folder → build pages
and the menu in Studio → live preview → export → verify on a fresh
WordPress.**
- [x] Runtime without a local Node.js: Playground runs in Docker when Node 24.18+ is missing; `@wp-playground/cli` pinned to 3.1.68 (`verify:live`)
- [x] Studio exercised in a real browser engine against the real Go services (Playwright/Chromium, bindings over an HTTP bridge): wizard, click-to-select on the canvas, edit, autosave, validation, add page + undo, device width, export dialog and both zips (`verify:e2e`)
- [x] Pages and menu built in Studio work on the live site: a website's pages are synced into the running WordPress (live content, contract 6); edits, new and removed pages follow on save (`verify:live`)
- [x] Whole path on the real app binary in the browser shell (Wails server mode, real runtime and bindings, real live WordPress, exports, nothing left running after quit) (`verify:server`, ADR 0009)
- [ ] Manual run of the whole path in the desktop window (WebKitGTK), recorded in STATUS _(one uninterrupted automated Linux desktop run, including fresh WordPress import of its exact exports, is recorded in STATUS; manual acceptance remains open)_
- [x] Live preview boots, a saved change shows after refresh, leaving Studio stops the site, quitting leaves nothing running (`verify:live`, `verify:server`; one window since ADR 0010)
- [x] Runtime failure (port in use, offline first boot) shows useful guidance and the log tail. Busy port and warm/cold offline cases have runtime proof; the cold offline error panel was verified in the browser shell, not the native window.
  - [x] 2026-12-13 X2 runtime check (`verify:live-offline`). A cold offline boot explains the missing download, and a warm offline boot serves imported pages. Startup tracks progress with an idle deadline and a hard cap. The next check below covers the offline error panel.
  - [x] 2026-12-13 X2 Studio browser-shell check. With cold caches and networking disabled, the error panel displayed the guidance and the saved npm DNS log tail in the same tab.

## M2: Studio editing depth
- [ ] Menu editor (add, nest, reorder, link pages or URLs)
- [ ] Header, footer and template editing on the canvas (the parts list already selects them)
- [ ] Styles: fonts, sizes, spacing scale; colours beyond the palette editor
  - [x] Existing design token styles agree on the Studio canvas and live WordPress at desktop and mobile widths (`verify:fidelity`, ADR 0011)
- [ ] Image assets: upload into `design/assets/`; the WordPress target ships them in the theme (removes today's compatibility issue)
- [ ] Drag and drop on the canvas; keyboard navigation of the node tree
- [ ] Responsive props per breakpoint, mobile first (props gain breakpoint variants; targets emit media queries or the CMS equivalent)

## M2b: WordPress plugin building
- [ ] Blocks panel for plugin projects: list, add from templates, edit block.json
- [ ] Watch `plugin/` and rebuild the live site without a restart
- [ ] Optional JS build step (`@wordpress/scripts`) run by Go
- [ ] `verify:fresh` checks every block in the exported plugin registers and renders

## M3: Content export
- [x] WordPress: pages, menus and media as WXR + media zip, separate from the theme; `verify:fresh` imports it
- [x] Static HTML packages its published pages and local design assets
  - [x] Serve starter exports at a site root and subfolder, including a fixture for local image delivery, and check links and accessibility in Chromium (`verify:static`)

## M4: Cross-cutting foundations (every target must answer each one)
Each is a neutral setting in the design plus a compatibility check in every
target, so a CMS that cannot express it says so.
- [ ] Target translation catalogs and text domains across all targets
  - [x] English/French Studio interface selection, independent of the site's content language
- [ ] Localisation across every target
  - [x] Static multilingual pages, switcher, alternate URLs and draft exclusion
  - [x] WordPress multilingual page import and public switcher with optional Polylang
- [ ] SEO across every target
  - [x] Per-page search title and description, social metadata, canonical URLs and sitemap in static and WordPress exports
- [ ] Accessibility: validator warnings (alt text, heading order, contrast, link text); skip links already emitted
- [ ] Privacy: consent settings, no third-party requests by default
- [ ] Analytics: provider settings compiled per target, gated by consent
- [ ] Security: escaping enforced in every compiler (tested); CSP and security headers for static exports

## M5: Icon system
- [ ] One shared icon set (SVG, licence-clean) available to sites, themes and plugins
- [ ] `icon` node; targets emit inline SVG or the CMS's icon mechanism

## M6: CMS essentials (fixing each CMS's weak spots)
Optional companion plugins or configuration built with Studiora, never
required by exported themes.
- [x] Optional WordPress contact delivery with stock-install verification
- [ ] WordPress media library folders: folders and subfolders, move, rename, remove, search
- [ ] Catalogue of weaknesses per CMS, each with its fix and a fresh-install check

## M7: WooCommerce target
- [x] Export theme layouts for the product, catalog, cart and checkout; choose native single-product fields; verify a live guest cart and checkout on fresh stock WooCommerce. No order or payment is placed.

## M8: Drupal target
- [x] Export a Drupal 11 theme (`*.info.yml`, Twig templates, regions and libraries) and verify it on stock Drupal. 
- [x] Export a whole website: pages, menus, shared parts, files and translations as Drupal's own content, on every supported Drupal (11.4, 11.5, 12.0). See [DRUPAL-EXPORT](DRUPAL-EXPORT.md).
- [ ] Live preview on a real Drupal, and Drupal as a home CMS in New project
- [ ] Articles

## M9: Joomla target
- [ ] Template (`templateDetails.xml`, `index.php`, positions) from the design; fresh Joomla install check

## M10: Neutral app model
Plugins built visually and compiled per CMS: content types, fields, forms,
roles and permissions, settings, routes and APIs, scheduled tasks and blocks,
all declarative. Hand-written code stays per CMS as an escape hatch.
- [ ] Model and validation in `domain/app`; WordPress compiler first
- [ ] Worked example: a school management system (students, classes, grades, roles) on WordPress, then on a second CMS

## M11: Distribution
- [ ] Bundle or provision runtimes (Node, or native PHP + SQLite behind `SiteRuntime`)
- [ ] Signed packages for Linux, macOS and Windows; first-run checks
- [ ] Web-hosted Studio reusing the frontend, with compilers as WebAssembly
