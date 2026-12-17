# DEV-LST-08: balanced native list columns

> **For agentic workers:** Execute this plan test-first. Do not open a product PR ahead of the queued sheet, grid/table, writer and saved-library changes.

**Goal:** A selected list can flow across two, three or four balanced columns where there is room, while narrow phone canvases recombine to one column without splitting an item or reordering its content.

**Architecture:** Store one bounded, optional list presentation prop; emit the normal native list plus a known class only when specified. Use CSS multicolumn, not per-column list fragments or DOM reordering. Preserve existing marker appearance, nested markup, start and reversal, identifiers, and links. A Drupal theme does not import authored pages; tell the user specifically that the list layout is omitted.

**Tech stack:** Studiora’s React property fields, Go design model and exporters, CSS, Playwright, native WordPress block editor.

**Spec:** docs/USER-STORIES.md, DEV-LST-08. Keep the existing keyboard-editing and layout rules.

## Global constraints
- No dependencies, new dialog, CSS input, user data collection or export scripts. No edits to WordPress Core.
- Usual exact release/native/browser/fresh native CMS gates; Drupal watched changes require fresh actual Drupal runs, but never claim authored Drupal content.
- Current repaired future library tree 84cd2bb4a380860e8311d9cc29777c71e3841c78. Last exact library startup 179712/180000 bytes gzip; do not raise cap.
- One list node, native UL/OL, direct LI items, nested list stays in its containing LI. Keyboard and screen-reader reading order is unchanged.

## Implementation tasks
1. **Typed model plus export.** Red test in internal/domain/design for empty or 2/3/4 only on list; reject 0, 1 (canonical default is empty), 5, injected CSS and placing prop on a different node. Add `listColumns` to frontend list schema and Go NodeList prop enum. Implement a shared bounded `ListColumnsClass(n design.Node) string` and `ListColumnsCSS() string` in stylecss; class empty on untouched list, `studiora-list-columns-N` otherwise. Keep existing list padding and marker position and apply balanced normal-flow CSS to the class, 11rem min column width, 2.5rem gap, direct list items only `break-inside:avoid-column`, rule at 599.98px and narrower restores one column. Do not use scripts, list flattening, flex or grid duplicates. HTML markup gets class alongside current style classes; WordPress/Woo must serialize matching markup/className and style registration without reordering existing helper-generated classes. Unit/render tests pin authored order, exactly one list, nested LI/list, direct-child selector, exact disabled behavior on default and preserved ordered start/reversal, inherited existing marker choices. Go design/stylecss, HTML/WordPress adapter and target coverage tests must pass. Add distinct Drupal theme-only compatibility note and unit witness.
2. **Small, native control.** Reuse existing selected List property select, same label/field shape as “Number style” and “Reverse numbering”, no new modal, panel or palette. Use `List columns` / `Colonnes de la liste` and `1 column` / `1 colonne`, `2 columns` / `2 colonnes` etc through 4. Default is 1, only changes selected list and one Undo restores it; no new global workspace preferences. Register actual browser spec with editor change, one Undo/Redo, reopen/save, alternate UI language without site changes, and scriptless guest export. Use a wrapped nested list, 12 unique links, RTL and LTR, 1000px desktop with four columns, 500px interior pane with two actual columns and 430px viewport with one; test 2/3/4 requested counts and direct child non-fragmentation, exact source and keyboard sequence. No CSS position claims solely on computed column-count: verify actual item geometry.
3. **Native CMS.** Extend existing fresh WordPress editor roundtrip with an exact real Go fixture; with official stock editor assess native valid List, enough text for real layout, set widths, change a LI, save, reopen, then inspect guest desktop/phone and nested/two-direction behavior. Keep visual marker treatment and ensure no duplicate native node changed or stripped. Woo inherits WordPress implementation; verify genuine earlier Woo guest workflow, no order. Final gate exact Linux/Windows/native as applicable. If marker counts regress, preserve native semantics and revisit CSS with a targeted isolated experiment before publishing.

## Review focus
- Parent width, not just viewport, reduces the number of columns for narrow panes; phone directly forces one.
- Wrapped nested links stay together and coherent; no visual or keyboard source reorder in RTL.
- Markers must not disappear or collide, including large Roman/cross/optical markers; desktop four-digit decimal already has exploratory pixel proof, not product proof.
- Default and incompatible props must not leak CSS classes/attributes; do not change old list output or adapter compatibility claims.
- Native editable block must keep the new class and its existing setting after actual WordPress editor save; anonymous guest and hosted build checks remain independent.

Exploration 07:32–07:34 UTC: actual Chromium 158 16 combinations including same-direction baselines, 12 four-digit reversed markers each, 4/2/1 geometry, no split; marker-ink ratios 94.2–106.1% against same-direction/style baselines. Outside preserved. Earlier actual WebKit 27.2 verified 2/3/4 and one phone column, no split and keyboard source order, not marker pixels. This is a plan and isolated proof, not a product implementation.
