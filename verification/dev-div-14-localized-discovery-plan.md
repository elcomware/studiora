# DEV-DIV-14: localised Divider gallery search

Phase 5D. This is a bounded existing-gallery improvement, not a new page or renderer. At the exact checked baseline the existing search box only matches a contiguous lowercased name/family string; French queries without accents, multiple words across a name and category, and tag-only queries such as “minimal” or “gold” are not covered. DEV-DIV-14 remains partial until the acceptance tests run.

## Existing UI checklist
- Reuse the existing ToolDialog, labelled Search field, same family filter, bilingual names, six specimen groups, single-active tabstop, arrow navigation, and sticky preview Apply/Cancel. No new panel, widget, style values, route, or second filter.
- Localised tag vocabulary belongs to the divider catalogue only. Accent-insensitive matching is appropriate for EN/FR; avoid other-language tag leaks or matching internal recipe IDs. Terms combine across labels and tags within the active family. Keep stable catalogue order.
- “Gold”/“doré” may describe a suitable decorative style. It must not hardcode a color on an inserted divider: the existing project palette owns its swatches and render output.
- A zero-match search keeps the existing localised empty state. Filtering is discovery only: no silent insertion, replacement, property or history changes.

## Implement and verify
1. In `frontend/src/studio/dividerCatalog.test.ts` and `frontend/e2e/divider-gallery.spec.ts`, add targeted bilingual tests for canonical name, unaccented French name, aesthetic tag, combined terms, family intersection and no matches. In the browser use the current Filter/Specimen controls, verify arrow movement between matching results and Cancel leaves the authored canvas unmodified. Preserve the existing 60+ specimen and explicit Apply checks. Verify the new assertions turn red for old matching, not setup failure.
2. In `frontend/src/studio/dividerCatalog.ts`, introduce a concise typed bilingual tag index and pure normalised matcher. In `frontend/src/studio/DividerGallery.tsx`, use it instead of the existing contiguous matcher while retaining family intersection, visible order, and preview behavior. No domain/update paths. Do not rewrite existing styles, recipes or accepted inputs.
3. Re-run the new real Go/Chromium scenario and whole divider spec, frontend checks and startup budget. Check the exact delta leaves persisted design, renderers, portable targets and fixtures untouched; use the normal exact hosted gates before any merge. No release or additional adapter claim from an authoring search change.

Plan prepared whilst #61 ran. Stage and test against the actual current source (revalidate after #61); do not open a second concurrent product draft.
