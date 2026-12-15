# Studiora authoring: what's supported in the draft

The visual editor maps a curated vocabulary to native HTML and supported CMS
blocks. The [MDN HTML element reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements)
and [CSS property reference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties)
are audit references, not a claim that every entry has a control.

| Area | Available in the draft | Boundary |
|---|---|---|
| Elements | Headings, paragraphs, buttons, images, video, lists, quotes, dividers, spacers and icons. Region-specific elements appear in context. | Only supported element types are offered. |
| Insert | Tables, expandable sections, contact forms and embeds; four editable vector marks; hero and slideshow patterns; header/footer layouts, parts and saved sections. | The Wave is a decorative shape, not a full-width section edge. The shapes are presets, not a freeform drawing tool. |
| Container | Add a semantic Section, stacked/row/constrained Group or columns with even and custom ratios, inside a compatible container or beside the current selection. Select a row without inserting anything. | HTML tag and layout are separate. A Group's tag can be chosen from div, header, footer, main, section, aside and nav; arbitrary tags and coordinate-based placement are not supported. |
| Properties | Layout, Content, Appearance and Motion are selection-aware. Use numeric dimensions, alignment, gap, separate horizontal/vertical and per-edge padding/margin, and Mobile/Tablet/Desktop overrides. | These are normal document-flow controls, not arbitrary CSS Grid authoring, free placement, absolute insets or a z-index stack. Unsupported properties aren't advertised per element. |
| Source | Inspector → View source shows generated element HTML and page-wide CSS. General → Custom CSS / Custom JavaScript edits site code. | Raw element HTML is read-only. Custom JavaScript is intentionally inactive in the editing canvas; target compatibility still applies. |
| Images and writing | Upload or use a direct image URL before insertion; captions are separate from alt text. Edit headings and paragraphs on canvas or use the expanded formatted editor. | Button and menu labels remain plain fields. Existing broken media are repaired by choosing a new source, not by silently deleting the old node. |
| Workspace | Ribbon collapse is at the lower-right of the open ribbon; the folded ribbon leaves no empty row. Overflow uses compact nested groups. File uses a circular back arrow. Key settings use stable dialog sizing. | Stable sizing is deliberately used for the dialogs that need it. Different tasks can still open different-sized dialogs. |

The browser suite checks layout and source handling in the real Go-backed
editor. Site export support is by target: native WordPress/HTML evidence does
not imply Drupal imports authored page content.
