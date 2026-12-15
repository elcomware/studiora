# Handoff: where Studiora stands and what comes next

_2026-12-14. Updated for the agent that continues this work online. Read
[AGENTS.md](../AGENTS.md), [STATUS](STATUS.md), the [roadmap](ROADMAP.md), the
[architecture](ARCHITECTURE.md), the [contracts](contracts/README.md) and the
[atlas audit](STUDIO-ATLAS-AUDIT.md) before changing anything._

## The goal

> **Changed on 15 December 2026.** The ribbon now follows tools and the
> selection, not page regions ([ADR 0016](adr/0016-tool-led-ribbon.md)). The
> reference below is still a list of features, and no longer the layout to
> copy. Before building, read [USER-STORIES](USER-STORIES.md),
> [AUDIT-PERFORMANCE-MAINTENANCE](AUDIT-PERFORMANCE-MAINTENANCE.md) and
> [AUDIT-UI-UX](AUDIT-UI-UX.md).

The owner's earlier goal: Studio must look, feel and work like the
TemplateToaster reference atlas (a desktop ribbon of region tabs; FILE is a
drop-down), with every button working, or something better. A remaining
gap or deliberate difference should stay visible in the
[atlas audit](STUDIO-ATLAS-AUDIT.md). The atlas
PDF itself is git-ignored (`docs/reference/`, publisher screenshots are not
ours to publish); the audit records what each of its screens 1–43 holds and
how Studiora answers it, so work from the audit.

## State of `main`

- Schema batches S1–S7 are on main, compiled by both targets (static HTML
  for the canvas and export, WordPress block themes), and switched on in
  Studio. X7 and S7 authoring passed all five hosted jobs before merging.
- Studio: PR #19 is on main (see [STATUS](STATUS.md)). It adds the compact
  tool-led ribbon, one-screen setup, direct canvas writing, the searchable
  Outline, the Inspector and menu hierarchy changes, and responsive layout
  fixes. Regions is a ribbon tab; Add page remains beside Outline search.
  The later **Container**, **Elements**, **Components** vocabulary is the
  owner’s direction for the ribbon phase, not a claim of current labels.
  The canvas patches the live iframe for ordinary edits. Drupal and
  WooCommerce export with adapter-specific limits.
- Fix data safety before new authoring features. The
  [implementation log](https://github.com/elcomware/studiora/blob/docs/implementation-log/docs/IMPLEMENTATION-LOG.md)
  tracks red tests, decisions, and reviewer answers; the preview stays off
  during this work.
- Brand: used quietly (owner's instruction: do not force it). Cobalt
  Indigo `#1a237e` for the FILE tab, primary buttons and focus; slate
  neutrals for hover and pressed; the monochrome mark
  (`frontend/src/assets/studiora-mark.png`) in the title bar and the
  monochrome lockup (`studiora-logo.png`) where icon and name show
  together. The OS app icon and favicon are the brand app icon. The kit
  is in `docs/studiora_brand_assets/` (tokens in `brand_profile/`). The
  strong blue band on the canvas is the starter site's own colour, not
  the app's.
- Verification covers the browser Studio, native Linux desktop and real
  stock CMS installations. See the exact environments and results in
  [STATUS](STATUS.md).

## Handoff work

| Area | Delivered |
|---|---|
| Core authoring and WordPress content | S7 authoring in both targets; companion-free theme and separate native WordPress content/media import ([#1](https://github.com/elcomware/studiora/pull/1), [#2](https://github.com/elcomware/studiora/pull/2), [#3](https://github.com/elcomware/studiora/pull/3)). |
| Search, fonts and interface | SEO, social previews and sitemaps; local WOFF2 fonts; English/French Studio preferences separate from the site's content language ([#4](https://github.com/elcomware/studiora/pull/4), [#5](https://github.com/elcomware/studiora/pull/5), [#6](https://github.com/elcomware/studiora/pull/6)). |
| WordPress contact | Optional native contact delivery, off until configured ([#7](https://github.com/elcomware/studiora/pull/7)). |
| WooCommerce | [Storefront theme export](WOOCOMMERCE-EXPORT.md), native single-product fields and guest cart/checkout with actual WooCommerce. Product data and payments are managed in WooCommerce ([#8](https://github.com/elcomware/studiora/pull/8), [#13](https://github.com/elcomware/studiora/pull/13)). |
| Drupal | [Drupal 11 theme export](DRUPAL-EXPORT.md) with Twig, theme regions and local assets. Drupal manages its own content and menus ([#9](https://github.com/elcomware/studiora/pull/9)). |
| Site languages | Linked and published translations in static exports, and an optional, explicitly applied Polylang handoff for imported native WordPress pages ([#10](https://github.com/elcomware/studiora/pull/10), [#12](https://github.com/elcomware/studiora/pull/12)). |
| Native desktop | Repeatable Linux GTK4/WebKitGTK smoke test for the canvas and starting and stopping a real WordPress preview, in addition to the earlier native editing proof ([#11](https://github.com/elcomware/studiora/pull/11)). |

## Beyond this handoff

Joomla, a Drupal home CMS or content migration, payment setup, signed
distributions and native Windows/macOS verification remain outside this
handoff. Keep unbuilt controls explicit rather than activating a stub. See
the [roadmap](ROADMAP.md) for the remaining milestone criteria.

## How a feature lands (the pattern that kept main green)

1. Schema on a branch: domain types, validation and tests
   (`internal/domain/design`), the TypeScript mirror (`frontend/src/studio/doc.ts`,
   tested against the Go source), contract section and ADR if it decides
   something. The coverage guard (`tests/targetcoverage`) fails until a
   target compiles or reports every new prop, so the schema cannot go to
   main alone.
2. Targets on top: canvas/static HTML and WordPress compile it, or report it
   in `Compatibility()`; never drop it silently. `Target.Compile` stays pure.
3. Studio UI on a branch, gated by a `ready.ts` switch: while off, commands
   show as unavailable with the wave that brings them
   (`tabs.test.ts` enforces this; no control may silently do nothing).
4. Merge all three, switch on, add e2e steps, update the audit and STATUS.

## Working notes

- Verify: `wails3 task check` before every commit; e2e:
  `go test -tags e2e -count=1 ./tests/e2e/` (Docker, about 3 minutes);
  look capture: `STUDIORA_E2E_SPEC=e2e/look.spec.ts` with the same command,
  screenshots in `frontend/test-results/look/`.
- Format TypeScript with `bunx prettier --print-width 130 --write <files>`;
  never run prettier on `frontend/src/styles.css` (edit or append raw CSS).
- After changing `internal/presentation/desktop`, run `wails3 task bindings`.
- One window (ADR 0010); dialogs are in-app modals, never browser popups;
  the top title bar shows only in the desktop app.
- Icons are drawn for Studiora (`frontend/src/studio/icons.tsx`, each with
  its own colours); never copy another product's icons or screenshots.
- Leave Docker start and stop to the owner; stop only containers you started.
- Never write into a non-empty folder; never delete outside `.studiora/`
  without asking.
