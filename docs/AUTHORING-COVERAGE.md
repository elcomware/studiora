# Studiora authoring: what's supported in the draft

The visual editor maps a curated vocabulary to native HTML and supported CMS
blocks. The [MDN HTML element reference](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements)
and [CSS property reference](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties)
are audit references, not a claim that every entry has a control.

| Area | Available in the draft | Boundary |
|---|---|---|
| Elements | Headings, paragraphs, buttons, images, video, lists, quotes, dividers, spacers and icons. Region-specific elements appear in context. | Only supported element types are offered. |
| Insert | Tables, expandable sections, contact forms and embeds; four editable vector marks, a full-width Wave divider; hero and slideshow patterns; header/footer layouts, parts and saved sections. | The small Wave icon is separate from the full-width divider. The shapes are presets, not a freeform drawing tool. |
| Container | Add a semantic Section, stacked/row/constrained Group or columns with even and custom ratios, inside a compatible container or beside the current selection. Select a row without inserting anything. | HTML tag and layout are separate. A Group's tag can be chosen from div, header, footer, main, section, aside and nav; arbitrary tags and coordinate-based placement are not supported. Layout → Box structure → Container width offers Default, Content, Wide and Full width for Groups and Columns. Full fills the available parent; nest a Content group inside a Full group for a readable inner width. WordPress exports Wide and Full as native block alignment. |
| Properties | Layout, Content, Appearance and Motion are selection-aware. Use numeric dimensions, alignment, gap, separate horizontal/vertical and per-edge padding/margin, and Mobile/Tablet/Desktop overrides. Layout also offers position modes, offsets, and stacking order. | Normal flow stays the default. Absolute placement follows the nearest positioned ancestor; there is no freehand placement or visual z-index layer panel. |
| Source | Inspector → View source shows generated element HTML and page-wide CSS. Appearance → Advanced CSS saves declarations on the selected element and breakpoint. General → Advanced code edits the site's full CSS/JavaScript. | Raw element HTML is read-only. Scoped CSS has no selectors, external references, or quoted values. Site JavaScript stays inactive in the editing canvas. There is no TypeScript or Tailwind compilation. |
| Images and writing | Upload or use a direct image URL before insertion; captions are separate from alt text. Resize a photo on the canvas per screen size, and choose its shape, fit and visible part. Edit headings and paragraphs on canvas or use the expanded formatted editor. | Button and menu labels remain plain fields. Existing broken media are repaired by choosing a new source, not by silently deleting the old node. |
| Icon library | Search in the Inspector or browse the full library by category. Import a pack of up to 50 loose static SVG files at a time; imported art uses local image assets. | No ZIP/online pack installer, and imported artwork keeps its own colours. |
| Shared menus | Find, move and reparent links in a tree; keep a section attached to its page; add optional decorative icons and a local image in top-level Mega panels. Exported HTML uses a submenu toggle separate from the parent link; Enter opens it and Escape closes it and returns focus. | The editing canvas previews panels without following links. Native WordPress exports keep editable links and hierarchy, and the exported theme draws icons and Mega panel images through style classes on the menu items; without that theme the plain menu remains. The export report names artwork a target cannot show. |
| Website settings | Stable Language, Branding, Search and sharing, Storefront and Code tabs; targeted ribbon shortcuts open the correct tab and field. | The site settings remain separate from page and selected-element properties. |
| Workspace | Ribbon collapse is at the lower-right of the open ribbon; the folded ribbon leaves no empty row. Overflow uses compact nested groups. File uses a circular back arrow. Key settings use stable dialog sizing. | Stable sizing is deliberately used for the dialogs that need it. Different tasks can still open different-sized dialogs. |

The browser suite checks layout and source handling in the real Go-backed
editor. Site export support is by target: native WordPress/HTML evidence does
not imply Drupal imports authored page content.
