# Build a page in Studiora

The permanent ribbon tabs are **General** (site design), **Container**
(layout boxes and nesting), **Elements** (text, media, lists and dividers),
**Components** (ready-made sections, reusable parts, tables and forms),
**Pages** (page settings, templates and parts), **Posts** (post views and
fields), **Menu** (navigation), **Regions**, and **View**. **File** opens a
full workspace with recent projects, New, Open, save, preview and export.

The ribbon stays one row high. As available space shrinks, individual groups
collapse to named menus while the remaining groups keep their commands visible.
At the narrowest widths, **More groups** opens the remaining named menus.
Flyouts fit their commands. Use the circled Back arrow or Escape to move up
a level, and the lower-right chevron or **Ctrl+F1** to fold the ribbon.

Settings, galleries, and quick actions use different dialog widths. The title
and Close button stay visible while the fields scroll. Page Settings keeps
page details and layout, menu placement, and search/sharing in separate tabs.
The window stays in place when switching tabs; only the fields change.
Use Left/Right or Home/End within those tabs.

- Use **Container** for stacked, horizontal or constrained groups, and for
  equal or custom-weight columns. Ordinary boxes can nest inside the
  header, content or footer. Inserting a box does not replace a template.
- Use **Elements → Dividers** for real separators, including the Wave
  divider. **Components → Shapes…** adds decorative icons, including a
  separate Wave shape.
- Select an element and use **Layout → Spacing**. **All edges** accepts CSS
  shorthand. **Axes** sets both horizontal or vertical edges (like px/py or
  mx/my); **Sides** sets edges separately, with an explicit side taking
  priority over an axis at the same device scope. Padding changes the inside
  and margin changes the space outside. Blank fields inherit or use the default.
  In a row or stack, **Position inside the parent box** aligns just the selected
  item; dragging or **Move to…** changes its order or parent instead of giving
  it fixed screen coordinates.

- Open **Regions** from the ribbon or **Page regions** in the outline.
  Body, Header, Footer, Sidebar and Slideshow have their own tools.
  Tools also become available when the selection is inside the matching
  region. Editing a shared template part affects every page using that
  part; adding content to one page does not change its siblings.
- **Format** handles arrangement and block styling; **Editor** handles rich text.
  Selecting a table or cell adds **Table Design** for headers, caption and appearance,
  and **Table Layout** for rows and columns. Use **Ctrl+K** to find commands and
  **Ctrl+F1** to fold or expand the ribbon. General’s **Advanced code** group keeps
  custom CSS and JavaScript separate from everyday site design.
- The Inspector’s compact selection indicator shows the element and rendered size;
  expand it for the page or region, layout kind and parent containers.
  **Content** edits text, media sources and links.
  **Layout** handles geometry, proportions, spacing and visibility.
  **Appearance** handles colours, typography, borders, list markers and
  controls such as slideshow arrows and dots. **Motion** handles rotation,
  entrance effects and media playback (autoplay, looping and transitions).
  A group marked **All sizes** edits the element itself. Responsive style
  fields follow the selected device scope. The ribbon opens the correct tab
  and expands the group before focusing its field. Tab, scope and expanded
  groups stay open while comparing elements, but values still belong to the
  selected element. **Page settings** groups page details, layout,
  language and search settings in its own dialog.


Use **Focus canvas** in the bottom bar to temporarily hide both side panels. It preserves the selection, guide positions and the panels’ prior open or folded state. With rulers on, the vertical ruler stays at the workspace edge and the horizontal ruler tracks the centered preview. Their units, grid and guides still correspond to pixels in the page.


**Canvas zoom** changes magnification without changing the Desktop, Tablet,
or Mobile layout width. Use **Fit** to see the whole width. To add a visible
guide, choose **View → Add vertical guide** or **Add horizontal guide**, or
click the matching ruler. **Guides** hides or shows existing guides without
deleting them. Drag a guide to move it or select it and use the arrow keys.

## Insert a hero

On an ordinary page, choose **Components → Hero patterns…**. They come with an
add-on; without it the command shows a lock and says which plans hold it. Cinematic,
split image and text, and editorial are editable sections, not a different
theme or a slideshow. There is also a separate blank hero command. A
pattern goes at the start of the current page without removing existing
content. Its width follows the page's available content area.

Cinematic and split patterns copy small local sample media into the
project. Replace the sample text and artwork in the ordinary Inspector.
Cinematic uses a still image when reduced motion is requested or the
background video cannot load, and gives visitors a play and pause button.
To put a slideshow, moving colours or a picture there instead, select the
section and use **Appearance → Picture, slideshow or video**. If no other
published page exists in the same language, wire the sample button before
publishing.

Pattern insertion is a single undo step. The result is ordinary Studiora
design nodes backed by the existing HTML and WordPress exporters. It
does not add a separate renderer or a media service.

## Preview a page layout without changing the site

Open **Pages → Template gallery…**, or choose **Template gallery** in
**Templates and parts**. Compare the layouts already in the project with
three adjustable suggestions: Landing canvas, Editorial page, and Page
with sidebar. The first view is a labelled structure sketch. Choose
**Preview actual page** for your real text, media and shared regions at
desktop or phone width. Preview is read-only and never saves the choice.

**Copy layout to this page** makes a separate, undoable template copy and
changes only the open page's assignment. It does not replace content,
colours, fonts or menus. Shared header/footer parts stay linked where the
chosen layout uses them, so editing a shared part can still affect other
pages. The Landing canvas omits the template title: give the main content a
heading of its own when using it.

## Add a page to navigation or style a list

In **Pages → Page settings → Navigation menus**, publish the page, choose
a menu, pick **Top level** or a published parent item, and confirm **Add to
menu**. The pane shows existing placements and avoids duplicate links in
the same menu. Add the menu itself to the site separately if it isn't
placed yet.

A List stays a List. In **Content**, choose bulleted or numbered and the
starting number. In **Appearance**, an unordered list can choose a dot,
ring, square, arrow, check, star or diamond. Switching to numbered use
keeps native numbers and remembers the unordered marker for later.

## Place an image with text

Choose **Components → Ready-made sections → Image with text**. Select the
picture placeholder to add a source and fill in its alternative text and
caption in the ordinary Inspector. The heading, copy and link are also
ordinary editable blocks. Select any item in the section to show its layout
strip. Use Left/Right to move across the seven drawings and Enter to apply
one. Size presets and the Image share slider are available for arrangements
that share the width. The layout changes without replacing either slot's
content; Undo restores the previous layout.
