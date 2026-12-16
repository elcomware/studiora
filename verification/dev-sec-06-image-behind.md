# DEV-SEC-05/06 Image and text follow-up (16 Dec)

Base reviewed: `06aac9d759855c15452ff1c97c53154bb0e7f99c`. Do not change the seven existing arrangements, their source order, the contents of their standard media/copy groups, or the default look of older projects.

## Verified baseline
- DEV-SEC-03/04 already have seven positions and a keyboard layout strip. The picture, caption, heading and destination survive layout changes.
- DEV-SEC-05 already has the five presets and a 30–70 one-point range input. The [local pointer proof](dev-sec-05-pointer-proof.patch.txt) uses a real 10-move drag, one undo to the prior 59%, redo, and reload; exact main with the test-only addition passed both real Go-backed browser scenarios. Add this evidence to the permanent test without crediting it as a newly built feature.
- DEV-SEC-06 remains missing: the existing Image Behind presentation fixes panel opacity at approximately 95% and places copy at logical start, with no control for crop focal point.

## DEV-SEC-06 proposed narrow pass
- Only show a compact, labelled layout strip pane for *Image behind*, reusing the authoring strip's visual/focus conventions and translation system. Three small labelled choices: Copy panel opacity (default 95, safe tested range between 85–100), Text placement (start/center/end logical, preserve RTL), Image focal point (default does not crop; explicit finite framed crop points). No new backgrounds/colors or free-text CSS. Preserve settings when temporarily switching arrangements, ignore them outside Behind.
- Add narrowly allowlisted string props on valid CMS-neutral Image/Text Groups in vocabulary, design validation and contract docs. Do not serialize copies of children, images, URLs or text. Add table-driven invalid property tests and prove defaults and old fixtures unchanged.
- Compile validated values into finite CSS classes and variables using shared image/text renderer across canvas, static and preview/theme/native editable WordPress/Woo output. Target reports must honestly describe authored page content omitted by theme-only Drupal. Explicit crop affects only the photograph on large layouts, never captions or mobile stack. Keep text content and keyboard reading order identical.
- Use real browser check for missing controls, then new styling/values, undo/save/reload and language labels. Use actual asset to assert measurable crop/focal effect and readable overlay while all content survives. Verify bounded narrow layout, desktop/mobile and RTL. Fresh stock WP/Woo and fidelity/export checks must include the new semantic props or explicitly enforce the supported fallback; ensure no generated stylesheet leaks into unrelated docs. No test-only success claim.

Broader, separate stories: outer-edge bleed and alternating sides, and semantic preset replacement. DEV-SEC-10 already preserves authored slot nodes on a frame change. Semantic Hero body/composition changes are separate; do not overwrite authored images, links, forms or text to make the preset appear different.
