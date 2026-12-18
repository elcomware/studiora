# DEV-SEC-26 Page Section Kits Implementation Plan

> Work test-first using the existing editor/browser harness. This is content assembly, not a page layout or CMS template override.

**Goal:** Give authors seven curated sets of existing editable sections, each with staged checkboxes, a real preview, and one reversible insert into the chosen page.

**Architecture:** Keep the existing layout gallery unchanged by default. Add a distinct “Section kits” view inside its lazy modal chunk, using the existing Canvas preview and ordinary typed section presets. A pure planner creates a transient current-page document and an Apply guard refuses a moved or changed page. No stored kit reference, schema change, site setting, or new export adapter.

**Spec:** docs/USER-STORIES.md, DEV-SEC-26, and existing authored-placeholder gate DEV-SEC-28.

## Global constraints

Keep all pre-existing blocks and project shell settings. Append only checked sections, in their listed order, on the selected ordinary page; explicitly say new content will be added, not replaced. Refuse no selection, unknown or duplicate choice IDs, absent or changed page. Ordinary app Undo and draft save apply; no fake confirmation. Use project tokens and target page language for defaults. Mark sample text using the existing gate, and don't add real contacts, fabricated case studies, URLs or extra media. Final review: source focus/keyboard, EN/FR, phone geometry, actual native editable CMS output, honest template-only Drupal behavior, current strict initial bundle ceiling.

## Tasks

1. Pure planner: write RED tests listing the seven kits; choose only checked sections in canonical order; retain both other pages and all existing content/style; preview no write; refuse no/missing/duplicate/unknown selections; stale-page fail-close; French page with English interface/settings generates French placeholders. Implement using the existing `makeSection` function and an immutable single-page array update. Reuse preview planner for Apply.
2. Expose in existing Template Library modal when an ordinary page is open. Before production UI, register a real browser case checking checkbox keyboard and label, preview controls, unchanged saved canvas while open, no source changes on cancel, one Apply, Undo/Redo, close/reopen and page isolation. Use existing compact gallery option layout and Canvas. Check no picker mount/loading cost before opening, focus return, and stale warning.
3. Verify actual saved project and source language, publish placeholder gate, no leaked staging data. After editing selected samples, render actual scriptless HTML plus native stock WP edit/save/reopen. Keep unsupported output explicit. Full local and exact hosted gates independently required before merge.

### Existing modal consistency checklist

Small addition to existing Template Library modal, not a standalone page.
- [x] Read reference: TemplateLibraryTool.tsx, TemplateGallery.tsx and template-gallery.css; compare SectionLibraryTool.tsx to match native controls, localized copy and error treatment.
- [ ] Build one modal subview using established `template-gallery-heading`, `template-gallery-workspace`, `template-gallery-choices`, and `template-gallery-apply`; avoid a new modal, global styles or larger panel. Use visibly labelled native select and checkboxes, existing viewport buttons, Canvas and `primary` confirmation. Keep layout default and leave its focus handling/choices as-is. English and French strings stay in existing lazy area.
- [ ] Author self-review: check 1024/1366 keyboard and visible action, narrow stack and no horizontal overflow, tablet/mobile canvas, zero selection, unchanged Cancel, explicit insertion location and sample text notice. Confirm real preview has the user's project tokens and target page language independent of UI locale, and no publish occurs. Own checks are not an independent reviewer nor final native acceptance.
