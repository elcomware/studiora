# Build a page in Studiora

The permanent ribbon tabs are **General** (site defaults), **Container**
(layouts and sections), **Content** (pages, fields, elements and widgets),
**Menu** (navigation) and **Regions**. **File** holds project, save, preview,
export and preference tools.

- Use **Container** for stacked, horizontal or constrained groups, and for
  equal or custom-weight columns. Ordinary boxes can nest inside the
  header, content or footer. Inserting a box does not replace a template.
- Open **Regions** from the ribbon or **Page regions** in the outline.
  Body, Header, Footer, Sidebar and Slideshow have their own tools.
  Tools also become available when the selection is inside the matching
  region. Editing a shared template part affects every page using that
  part; adding content to one page does not change its siblings.
- The **Format**, **Editor** and **Table** groups describe the selection
  they work on. Use **Ctrl+K** to find commands and **Ctrl+F1** to fold or
  expand the ribbon.
- Read the selected type, layout kind, selection path and measured canvas
  size from the Inspector. **Content** edits the item; **Layout** handles
  geometry, spacing and visibility; **Appearance** handles colours, text,
  border and background; **Motion** handles rotation and entrance effects.
  The current tab, breakpoint and expanded property groups stay open
  while comparing different elements. The values still belong to the
  selected element. **Page settings** groups page details, layout,
  language and search settings in its own dialog.

## Insert a hero

On an ordinary page, choose **Container → Hero patterns…**. Cinematic,
split image and text, and editorial are editable sections, not a different
theme or a slideshow. There is also a separate blank hero command. A
pattern goes at the start of the current page without removing existing
content. Its width follows the page's available content area.

Cinematic and split patterns copy small local sample media into the
project. Replace the sample text and artwork in the ordinary Inspector.
Cinematic uses a still image when reduced motion is requested or the
background video cannot load. The existing decorative-video renderer has
no visitor-facing pause switch; use a still or a regular video with player
controls where visitors must be able to pause motion. If no other
published page exists in the same language, wire the sample button before
publishing.

Pattern insertion is a single undo step. The result is ordinary Studiora
design nodes backed by the existing HTML and WordPress exporters. It
does not add a schema version, a separate renderer or a media service.
