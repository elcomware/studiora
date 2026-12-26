# Studio ribbon plan

> **Earlier plan.** The order and names of the tabs are superseded by
> [ADR 0016](adr/0016-tool-led-ribbon.md). The schema batches and the
> definition of done below still apply.

What Studio's workspace must become, tab by tab, and how each tab gets
built. The visual reference is the TemplateToaster workspace (ribbon of
site-region tabs, page outline on the left, canvas with device tabs, File
menu). Studiora keeps that flow and adds what TemplateToaster lacks: one
design for every CMS, a live site that follows every save, honest export
reports, undo, and a command search.

A tab is **done** when every control in it changes the design, both
targets compile the change (or report it in `Compatibility`), and these
checks cover it:
- unit tests for the schema and the targets;
- `verify:fidelity`: canvas and WordPress match;
- `verify:e2e`: the control works in Studio;
- `verify:fresh`: the export installs on stock WordPress.

Until then the tab shows its unbuilt controls as unavailable, with the
milestone that brings them.

## Layout (both shells)
```
┌ title bar + quick actions (desktop only: Save state, Undo, Redo) ────────┐
│ FILE │ GENERAL │ BODY │ HEADER │ MENU │ SLIDESHOW │ CONTENT │ SIDEBAR │   │
│ FOOTER │ ELEMENTS │ [EDITOR] (contextual: shown when text is selected)  │
├ ribbon: groups of commands for the tab ──────────────────────────────────┤
│ Pages     │                                             │ Inspector      │
│ Templates │            canvas (iframe /preview/…)       │ (selection)    │
│ Parts     │                                             │                │
├───────────┴─────── Desktop │ Tablet │ Mobile ─────────────┴──────────────┤
```
The FILE tab drops down a menu (atlas screen 18): New, Open, Save,
Export…, Live preview, Find a command (Ctrl+K), Project info, Preferences;
recent projects on the right; Close project at the foot. The atlas audit,
screen by screen, is in [STUDIO-ATLAS-AUDIT](STUDIO-ATLAS-AUDIT.md).

## Tabs

Owners: **C** = Claude (schema, contract, validation, UI, API).
**X** = Codex (compiling in the HTML and WordPress targets, compatibility
reports, starters, fidelity/static/fresh checks).

| # | Tab | Commands | Schema additions (contract) | Owners |
|---|---|---|---|---|
| R0 | Shell | ribbon, backstage, outline, device tabs, inspector; existing features moved in | none | C |
| R1 | GENERAL | colour scheme, fonts and sizes, content and wide width, spacing scale, element defaults (buttons, links, headings) | `tokens.spacing`, `tokens.elements` (S1) | C + X |
| R2 | BODY | page background colour and image, text colour, scroll-to-top button | `tokens.body` (S1) | C + X |
| R3 | Box styles (FORMAT, contextual) | background colour and image, padding, margin, border, radius, shadow, min height, per device | box style props + `@tablet`/`@desktop` overrides (S1) | C + X |
| R4 | HEADER | presets, logo, site title and tagline, social icons, sticky header | `site-logo`, `site-tagline`, `social-links` nodes; part prop `sticky` (S2) | C + X |
| R5 | MENU | menu editor (add, nest, reorder, link pages or URLs), orientation, mobile overlay, submenu behaviour, item styles | menu node props `orientation`, `overlay`, `submenu` (S2) | C + X |
| R6 | CONTENT | page title, columns and cells, rows, page templates per page | column/columns props; `template` per page exists | C + X |
| R7 | FOOTER | presets, columns, copyright with year, credits | `copyright` node (S2) | C + X |
| R8 | ELEMENTS | insert: heading, paragraph, button, image, list, quote, separator, video, icon, table; element defaults | `list`, `quote`, `separator`, `video`, `icon` nodes (S3) | C + X |
| R9 | EDITOR (contextual) | bold, italic, link, inline code, line break in text | rich-text subset for `text` props (S3) | C + X |
| R10 | SIDEBAR | sidebar part, left/right/none per template, width | part area `sidebar` (S4) | C + X |
| R11 | SLIDESHOW | slides, transition, timing, arrows and dots | `slideshow` and `slide` nodes (S4); WordPress output decided by an ADR | C + X |
| R12 | Widget areas | named areas filled later in the CMS (WP template part, Drupal region, Joomla position) | `area` node (S4) | C + X |
| R13 | Assets | upload images into `design/assets/`, used by every image prop; WordPress theme ships them | assets in bundles | C + X |
| R14 | Templates gallery | start from a starter or blank, inside New Project and FILE | new starter designs | X |
| R15 | GENERAL › Site | custom CSS and JavaScript, favicon, theme thumbnail, site title, tagline, language, text direction (right-to-left) | `site.settings` (S5) | C + X |
| R16 | Region depth (every region tab) | gradient, texture, fixed background, background video, header over the slideshow, sidebar full height | box style props `gradient`, `texture`, `bgFixed`, `bgVideo`; part prop `position`; sidebar `fullHeight` (S5) | C + X |
| R17 | Region content (every region tab) | foreground image, text areas, logo, video, footer credit and social icons, slideshow position | none: inserts existing nodes into the region | C |
| R18 | ELEMENTS styles and EDITOR depth | styles for quote, line, paragraph, lists, table, form fields; underline, strike, sub/superscript, text colour, alignment; table rows and columns | `tokens.elements` additions; rich-text subset additions (S6) | C + X |
| R19 | Later regions | widget box styles, sidebar menu, mega menu, open on hover or click, menu position, posts and archives, widget area rows, contact form, pagination, breadcrumb, alert, badge | S7, after M2 | C + X |
| R20 | FILE depth | preferences dialog, help and about, export to a chosen folder | none (app settings) | C |
| R21 | One-page sites and embeds | sections with anchors that menu items link to; map; YouTube and Vimeo by link, loaded on consent | `anchor` prop; `map` and `embed` nodes (S6) | C + X |
| R22 | Design history | named snapshots of the design in the project, compare and restore | none (`.studiora/history/`) | C: keep, restore, delete built (File › History); compare to do |
| R23 | Clipboard and library | copy and paste elements between pages and projects; save a section to a library shared by projects and insert it later | none (app data) | C: built (copy, paste, Save to library, Library…) |
| R24 | Preview right to left | a canvas switch that shows the design right to left without changing it | none | C |

Schema batches S1…S4 are additive changes to `design/site.json` schema 1:
optional fields and new node types. Each batch is written in
`docs/contracts/` and implemented in `internal/domain/design` by Claude
before Codex compiles it. Codex starts a batch only after Claude's
"contract ready" message in `docs/agents/claude.md`.

## Progress
- **R0 done (2026-12-13).** `frontend/src/studio/Ribbon.tsx` (tabs,
  groups, command search), `tabs.ts` (every tab's commands; unbuilt ones
  carry the plan item they wait for), `Backstage.tsx` (File), `icons.tsx`
  (Studiora's own glyphs). The title bar with save state, undo and redo
  shows only in the desktop shell; in a browser those sit at the end of the
  tab row. Contextual tabs: **Format** while an element is selected
  (arrange: move, duplicate, delete, select parent; box styles wait for
  R3), **Editor** while a text element is selected (waits for R9).
  Working now: Site colours, Select header, site title, menu and footer,
  Add/Delete page, Page settings, inserting heading, paragraph, button,
  image, spacer, group and columns (after the selection, inside a selected
  container, or at the end of the page; only where the vocabulary allows).
  When a plan item lands, its `soon(...)` entries in `tabs.ts` become
  working commands, and `verify:e2e` gains a step for each.
- **R1 and R2, the parts on existing tokens (2026-12-13).** General ›
  Site colours (edit, rename, add, remove when unused), Fonts (body and
  heading font, line height, font families), Font sizes, Content width
  (content and wide), and Body › Colour and Text colour (the page's base
  colours) work now: these tokens were in schema 1 already and both
  targets compile them (ADR 0011). `frontend/src/studio/panels.tsx`.
  A token in use cannot be removed (`tokenUses`). Still waiting for X4
  (S1): spacing scale, element defaults, body background image.
- **R6, template per page (2026-12-13).** Content › Template and Page
  settings choose a page's template (automatic by default). Both targets
  already compile it: the HTML target renders with it, and the live site
  sets `_wp_page_template`, which the theme declares as a custom
  template. Page title and rows/cells still wait for R6's schema.
- **R5, menu editor (2026-12-13).** Menu › Menu items: pick or create a
  menu, rename it, add links to pages or web addresses, reorder, nest up
  to three levels (submenus) and unnest, add every published page that is
  missing, delete an unused menu (`menus.ts`, `MenuEditor.tsx`). Menus
  were already in schema 1 and both targets compile nested menus.
  Orientation, overlay and submenu behaviour wait for S2.
- **S2 schema landed (2026-12-13)**: contract §2.2. It is waiting for
  X5 (both targets) before R4, the rest of R5, and R7 get controls.
- **R13, Studio side (2026-12-13).** Elements › Images: upload PNG,
  JPEG, GIF, WebP, AVIF or SVG (10 MB at most; SVGs with script refused),
  insert, delete when unused. Every image field can pick a project image,
  upload one or take a web address. The canvas and static HTML show them.
  WordPress ships them too since X6 (ADR 0014).
- **S3 schema landed (2026-12-13)**: contract §2.3 (elements and rich
  text). It is waiting for X7 before the R8 Elements and R9 Editor
  controls switch on.
- **S4 schema landed (2026-12-13)**: contract §2.4. R10, R11 and R12
  wait for X8 and ADR 0013.
- **R3 editor built, switched off (2026-12-13).** `StyleEditor.tsx`
  edits every S1 style property for all sizes or from tablet or desktop
  up. Each section stays open across device switches, and inherited values
  show as placeholders. `styles.ts` mirrors `design.StyleProps`, and a test
  checks the two match. `ready.boxStyles` keeps it off until X4. It
  passed a temporary e2e probe: padding saved per device, an invalid value
  refused, a per-device background saved. Switching it on goes with a
  permanent e2e step that checks the canvas.

- **S1 compiled; R1, R2 and R3 working (2026-12-13).** Both targets
  compile every style property with tablet (600px) and desktop (1024px)
  overrides, the spacing scale, `tokens.body` and `tokens.elements`
  through one shared package, `internal/adapters/targets/stylecss`. A
  styled node carries a class named after a hash of its style. The rules
  go into `studiora.css` (HTML, in cascade layers so node style beats
  element defaults, which beat the built-in look) and theme.json
  `styles.css` (WordPress; no plugin needed). In preview a hidden node is
  drawn, dimmed, only while it or something in it is selected. WordPress cannot point
  custom CSS at design assets: background images from `assets/` are left
  out of theme.json there and go to a theme stylesheet instead (X6, ADR 0014). Working now:
  Format › Box (each command opens its field) and Per device, General ›
  Spacing scale and Element defaults (buttons, links and menus, headings
  and site title, hover states), Body › Image. The canvas now lays out
  Desktop at 1280px, Tablet at 820px and Mobile at 390px, scaled to fit, so
  each device shows its own styles. Scroll-to-top still needs schema (R2).

- **S2 compiled; R4, R5 and R7 working (2026-12-13).** Header › Logo,
  Tagline (edits the site description, then shows it), Social icons and
  Sticky header; Menu › Orientation, Overlay on phones and Submenus (open
  the menu's field), and Item styles (menu element defaults); Footer ›
  Copyright (with the build year) and Footer columns. On the canvas and in
  static sites the menu collapses behind a details toggle and opens
  submenus on click without script; social services show Studiora's own
  monogram badges. WordPress uses core blocks: an image linked home, plain
  paragraphs, core social links (WordPress draws the icons), navigation
  `overlayMenu`, vertical layout and `openSubmenusOnClick`, and a sticky
  group around the header part. Header and footer presets wait for
  starters (X3).

- **S3 compiled; R8 and R9 working (2026-12-13).**
  - **Elements.** Elements › Video, List, Quote, Separator, Icon and Table
    insert after the selection.
  - **Editor.** The Text field of a heading, paragraph, list item, quote or
    table cell is a rich-text field (`richtext.tsx`). Editor › Bold, Italic,
    Link (an inline address field), Code and Line break act on the selected
    words. The field keeps only the inline subset, and `text` holds the same
    words.
  - **HTML.** Both targets parse `rich` and write it again; they never copy
    it.
  - **WordPress.** It uses core list, quote, separator, video and table
    blocks, and a core HTML block for Studiora's icons. Asset videos go
    through theme patterns, like images. Styles on table rows and cells are
    reported in Compatibility (core tables keep no classes there).
  - **Gap.** Video upload is not offered yet: Images accepts images only,
    so a video takes a web address.

- **S4 compiled; R10, R11 and R12 working (2026-12-13).**
  - **Sidebar.** Sidebar › Add sidebar gives the template of the page on
    screen a sidebar part. Left, Right and Width (the Sidebar panel) place
    it. Edit sidebar selects the part's first element. The canvas and
    static sites show it beside the content from 782px wide, and below it
    on phones.
  - **Slideshow.** Slideshow › Add slideshow inserts two slides after the
    selection. Transition, Timing, and Arrows and dots open the slideshow's
    fields. Slides scroll-snap without script; `studiora-slideshow.js`
    (ADR 0013) adds autoplay and the fade. It ships only with pages that
    use it, and never in preview.
  - **Widget areas.** Sidebar › Widget area adds a named area to a part or
    template, never to a page. Its children are the default content.
  - **WordPress.** The sidebar is core columns holding the post content and
    an `aside` template part. A slideshow is core groups; the theme ships
    its CSS in theme.json and enqueues the script from `functions.php`.
    Each area is a template part the owner fills in the Site Editor.

- **R6 finished (2026-12-13).** Content › Page title shows or hides the
  page title in the template of the page on screen. The title goes right
  above the content slot, and the button shows whether it is there.
  Content › Rows and cells adds a row of two cells where the user is
  working. When the selection is already inside a row, the command reads
  Cells and selects that row. The row's inspector picks one of eight cell
  layouts: one to four equal cells, wide and narrow, narrow and wide,
  three quarters and one, and wide centre. When a layout drops cells, their
  elements move into the last cell kept. No schema change: rows are
  `columns` with `column` widths, which both targets already compile.

- **Header and footer presets (R4, R7) (2026-12-13).** Header › Presets
  and Footer › Presets open a gallery. Each button draws its layout from
  the preset itself.
  - **Header:** logo left with the menu right; centred; title and tagline
    with the menu right; logo, menu and social icons.
  - **Footer:** title and copyright; centred; three columns; one bar.
  A preset lays out the part again with the pieces it already has: the
  logo or title, the menu, tagline, social links and copyright. Missing
  pieces are made. Other elements move below. The wrapper keeps its
  colours and spacing, and undo restores the old layout. Presets combine
  existing nodes, so no target changes.

- **R2 finished: Scroll to top (2026-12-13).** Body › Scroll to top turns
  on `tokens.scrollToTop` (additive). Every page gets a "Back to top" link
  fixed in the corner, in the base text and background colours, with no
  script (shared `totop` package). On WordPress the theme's
  `functions.php` prints it in `wp_footer`, and its CSS goes into
  theme.json. With this, **every ribbon command is built**: a vitest walks
  every tab in four selection states and finds none unavailable, and e2e
  finds no "soon" on any region tab.
- **R14: template gallery (2026-12-13).** Codex's three X3 starters
  (Agency, Portfolio, Restaurant) are in the catalogue. A design starter's
  `designs/<id>/assets/` are copied into the new project's
  `design/assets/`. The catalogue test requires every asset a design
  names to ship with it, and every shipped file to be used. New Project's
  starter step is a gallery: each design starter is pictured as the
  canvas renders it, served from `/starter-preview/<id>/` under the
  canvas's no-script policy, and New project in File opens the same
  wizard.

- **Video upload (2026-12-13).** This closes the S3 gap.
  - Design assets accept MP4 and WebM. Each file must sniff as its
    extension claims, up to 50 MB (images stay at 10 MB). Assets now carry
    a `kind` of image or video.
  - The Video element's file field uploads, picks or links a video, and
    image fields never list videos.
  - Elements › Images shows video tiles and inserts a Video element for
    them.
  - The preview serves `.mp4` and `.webm` with their own types, whatever
    the system's MIME table has.
  - No target changes: both targets already ship asset videos (S3).

- **Atlas look (2026-12-13).** Container and Widget areas tabs; every
  region tab has Background, Layout and Effects after its first group,
  with small stacked commands. The UI is restyled from measurements of
  the reference atlas (`docs/reference`, kept local): light ribbon,
  purple FILE and backstage, flat 2px controls, light-blue hover and
  pressed states, grey captions, 12px Segoe-style font, sheet device tabs.
  `e2e/look.spec.ts` recaptures every tab for comparison.

- **R17 and the File menu (2026-12-13).** Every region tab adds the
  atlas's Image, Text area, Video (Logo on Slideshow and Menu) into its
  region; Footer adds Social icons and a Credit. File is a drop-down menu
  under the tab (atlas screen 18) with recent projects; the command finder
  is a Ctrl+K dialog. The screen-by-screen audit is
  [STUDIO-ATLAS-AUDIT](STUDIO-ATLAS-AUDIT.md).

## Order
R0 → S1 (R1, R2, R3) → S2 (R4, R5, R7) → R6 → S3 (R8, R9) → R13 → S4
(R10, R11, R12) → R14. Claude builds the UI for a batch while Codex
compiles it, and each tab closes when its checks pass on `main`.
