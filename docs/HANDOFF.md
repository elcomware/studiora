# Handoff: where Studiora stands and what comes next

_2026-12-13. Written for the agent that continues this work online. Read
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

- Schema batches S1–S6b are on main, compiled by both targets (static HTML
  for the canvas and export, WordPress block themes), and switched on in
  Studio (`frontend/src/studio/ready.ts`: everything true except `s7`).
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

## Branches

| Branch | What | Next |
|---|---|---|
| `main` | Everything above | — |
| `claude/s7` | Schema batch S7 (ADR 0015, contract §2.8): post templates `single`/`archive`, `post-list` and post fields, `pagination`, `breadcrumbs`, menu `submenu: mega`, element keys for widgets, posts, breadcrumbs, pagination; `design.SamplePosts` and the canvas addresses `_posts/` and `_posts/<slug>/` | Merge after X7 |
| `claude/s7-ui` | Studio for S7, switched off: Content › Posts (Post templates, Posts page, One post), Post list, Pagination, Breadcrumbs, Post fields; Menu › Mega menu; Header › Add › Breadcrumbs; Elements › Posts and widgets; the canvas shows post templates with sample posts. Unit-tested | Merge after X7, then switch on |
| `codex/x7-rebased` | **Codex's latest X7** (use this one): both targets compile S7 (post templates, breadcrumbs, mega menus), rebased on main with the S7 schema; its newest notes are in `docs/agents/codex.md` on that branch | Finish, gate, merge |
| `codex/x7` | An older X7 checkpoint, before Codex rebased; everything in it is in `codex/x7-rebased` | Delete |

Old verification and handoff branches were pruned; their unmerged test
work is kept locally as `archive/*` tags.

## Next steps, in order

1. **Finish X7** on `codex/x7-rebased` against contract §2.8 on `claude/s7`
   (`59685a1`), including the preview-only `_posts/` pages that draw the
   archive and single templates from `design.SamplePosts`, with `post-image`
   as a request-free placeholder. Gates: `tests/targetcoverage` green,
   `wails3 task check`, `verify:fidelity`, `verify:static`, `verify:fresh`.
2. **Merge** X7, then `claude/s7-ui`; set `ready.s7 = true`; add e2e steps
   in `frontend/e2e/studio.spec.ts`: Content › Post templates creates
   both templates and shows the Posts page with sample posts; add a post
   date to the list; One post shows breadcrumbs and the post title; Menu ›
   Mega menu sets the header menu's submenus; Elements › Posts and widgets
   lists its seven keys. Close audit rows 08, 15, 17, 23, 24, 30, 32.
3. **Remaining gaps** (each a milestone of its own; see the roadmap):
   content export and import (M3, row 42); SEO per page, Open Graph and
   sitemap, interface language and font sources (M4, rows 27, 35); contact
   form sent by the CMS (M6, row 34); WooCommerce on export (M7, row 26);
   the Drupal target (M8, row 37). Each follows the pattern below.
4. **The owner's check**: the live preview in the native desktop window
   (`wails3 dev`), which no automated gate covers.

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
