# Handoff: where Studiora stands and what comes next

_2026-12-14. Updated for the agent that continues this work online. Read
[AGENTS.md](../AGENTS.md), [STATUS](STATUS.md), the [roadmap](ROADMAP.md), the
[architecture](ARCHITECTURE.md), the [contracts](contracts/README.md) and the
[atlas audit](STUDIO-ATLAS-AUDIT.md) before changing anything._

## The goal

The owner's standing goal: Studio must look, feel and work like the
TemplateToaster reference atlas (a desktop ribbon of region tabs; FILE is a
drop-down), with every button working, or something better. **M1 is not
done while [the audit](STUDIO-ATLAS-AUDIT.md) has a Gap row.** The atlas
PDF itself is git-ignored (`docs/reference/`, publisher screenshots are not
ours to publish); the audit records what each of its screens 1–43 holds and
how Studiora answers it, so work from the audit.

## State of `main`

- Schema batches S1–S7 are on main, compiled by both targets (static HTML
  for the canvas and export, WordPress block themes), and switched on in
  Studio. X7 and S7 authoring passed all five hosted jobs before merging.
- Studio: all region tabs (General, Body, Container, Header, Menu,
  Slideshow, Content, Sidebar, Footer, Widget areas, Elements) plus the
  contextual Format, Editor and Table tabs; File drop-down with Recent,
  Live preview, History (keep, compare, restore, delete versions), Project
  info, Preferences, Help, About; the "?" at the end of the tab row opens
  Help; Library of saved sections; copy and paste; rulers and guides;
  foldable outline and inspector; device widths.
- Brand: used quietly (owner's instruction: do not force it). Cobalt
  Indigo `#1a237e` for the FILE tab, primary buttons and focus; slate
  neutrals for hover and pressed; the monochrome mark
  (`frontend/src/assets/studiora-mark.png`) in the title bar and the
  monochrome lockup (`studiora-logo.png`) where icon and name show
  together. The OS app icon and favicon are the brand app icon. The kit
  is in `docs/studiora_brand_assets/` (tokens in `brand_profile/`). The
  strong blue band on the canvas is the starter site's own colour, not
  the app's.
- All gates passed at the handoff commit: `wails3 task check` and
  `go test -tags e2e ./tests/e2e/` (the whole Studio flow in Chromium).

## What landed

- [#1](https://github.com/elcomware/studiora/pull/1): WordPress and HTML compile S7; the local WordPress preview's post permalinks and three-level menu validation are fixed.
- [#2](https://github.com/elcomware/studiora/pull/2): S7 is enabled in Studio with tested post templates, sample post pages, dates, breadcrumbs, mega menus and post and widget styles.
- [#3](https://github.com/elcomware/studiora/pull/3): a site exports a separate [WordPress content bundle](contracts/wordpress-content.md). Stock WordPress imports pages, drafts, navigation and media without the companion.
- [#4](https://github.com/elcomware/studiora/pull/4) is the open M4 search, sharing and sitemap change; verify its exact revision before calling it shipped.

## Next steps, in order

1. Finish M4: per-page SEO and sitemaps (row 35), then interface translation, localized content and font sources (row 27). Keep unsupported controls labeled rather than activating a stub.
2. Finish contact forms on the home CMS (M6, rows 13, 14, 34), WooCommerce on export (M7, row 26) and the Drupal target (M8, row 37). Use the roadmap for later scope.
3. Record the live preview in the native desktop window (`wails3 dev`), distinct from compiling the binary or exercising the Chromium bridge. It is not an automated gate.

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
