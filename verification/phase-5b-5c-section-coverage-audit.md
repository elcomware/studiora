# Phase 5B/5C scope audit, 17 Dec
The canonical docs include old “Missing” markers. Do not use the label as evidence of absence or mark the whole phase complete. Audited code and actual #78 exact Chromium run 154108163061 after the #77 source merge.

| Story | Verified current scope | Still open or narrower |
| --- | --- | --- |
| SEC-01 | All 16 named categories, eight shared frames, desktop and phone preview, keyboard use at laptop widths; scoped real browser. | Not eight specialized distinct recipes per category or hover phone previews. |
| SEC-02 | Real site tokens by default; Original colors uses a comparison palette and Georgia, not a saved site change. Code reuses site-logo only in recipes such as Footer when appropriate; real test proves comparison background and main unchanged. | Do not claim recipe-wide logo branding or full token comparison acceptance; no extra generic logo should leak into every insert. |
| SEC-03/04 | Actual seven image positions, layout strip including French/laptop keyboard, authored image and copy retained. | No unsupported CMS fidelity assumption. |
| SEC-05 | Existing discrete share steps and readable overlapping measure. | Free dragging still not proven. |
| SEC-06/07 | Actual behind-image overlay/scrim/frosted, editor readable controls, real outer-only bleed and scriptless RTL bleed. | No assumption every other adapter emits identical layout. |
| SEC-08 | Actual adjacent alternate run with Undo, and new section from opted-in run tail keeps alternating after reopening. | Separate DEV-ROW-17 explicit global/mobile run switch still open; existing mobile image-first default isn't a new switch. |
| SEC-09/10 | Actual hero form/slider/text-only plus badge and secondary action; existing arrangement retains authored body/heading/action. Explicit durable private Hero body parking and restore. | Smart general same-category slot mapping not done. Current tray validation intentionally accepts only authored Hero body with no media or local references; don't repurpose it to silently discard or stash arbitrary media. |
| SEC-11/16/22 | Actual editable pricing 2–5 and shared features, FAQ native single/open state survives save, Gallery 30 photos and keyboard viewer. | Static full variants versus WordPress/Woo editable fallbacks and Drupal theme-only remain as documented. |
| SEC-12–15,17,19–21,23,25,27 | Some generic category content exists. | Advanced feeds/collections, stocked bespoke recipes, animations, before/after, fixed/locked slots, page generator and team updates are not evidenced. |
| SEC-18/26/28 | Existing contact/form, template preview and copy-one, and placeholder clean-export checks. | Shared contact details across layouts, section-pick checkboxes and uniform placeholder review/export behaviour should be tracked separately; no blanket claim. |
| SEC-24 | Existing backend saves reusable local sections/media. New search/favourite/recent staged in e1c35be8…, not shipped. | Folders, reusable tags, automatic updated thumbnail previews remain. Existing Go WriteFile is deliberately exclusive; do not add destructive overwrite of Node/assets. Plan independently versioned metadata and an editor-safe preview with asset ownership and no mutation rather than inserting just to produce a picture. |

This audit does not change project code or main, close acceptance, or release an alpha.
