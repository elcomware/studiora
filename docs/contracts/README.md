# Contracts

Interfaces that separately built pieces depend on. Changes are additive, or
they bump the version and add a row to the history.

## 1. Project manifest: `studiora.json` schema 2
Defined in [PROJECT-FORMAT.md](../PROJECT-FORMAT.md) and
`internal/domain/project`.

**History location (additive).** Named snapshots now live in `design/history/`.
Older projects can still read the same design and manifest independently.
The current app imports readable legacy snapshots from `.studiora/history/`
without changing them, including keeps made on an older build after the first
import. It records explicit removals in the durable history. The app retains conflicting or corrupt files for review rather
than deleting them during migration.


## 2. Design document: `design/site.json` (schema 1 with protected extensions)
Defined in [PROJECT-FORMAT.md](../PROJECT-FORMAT.md) and
`internal/domain/design`. The node vocabulary is part of the contract. The
frontend mirror (`frontend/src/studio/doc.ts`) is tested against the Go list.
The existing `image` node accepts an optional plain-text `caption`, separate
from `alt`. A nonblank caption adds a selectable HTML figure and
`figcaption`, or the native WordPress Image block caption. An empty caption
keeps the existing image output. The `details` container stores a required
plain-text `summary`, optional `open: "true"` and ordinary nested content.
It uses HTML details/summary and the native WordPress Details block; the
authoring canvas opens it for editing without changing the site default.
Drupal keeps the choice as the page's Layout field.

**Photo caption placement (protected schema 20).** An Image can set
`captionPlacement: "overlay"` to put its existing caption at the bottom
of the visible photo and optionally set `captionTone` to `light` or
`blue`; omission keeps the dark label. The existing editable caption
remains separate from alt text and from the image file. Authoring either
preference protects the saved document at schema 20 even before caption
text is entered. An empty caption produces no visible label. The canvas
and Static HTML use a semantic figure, and installed WordPress uses the
native Image block and the exported theme's label styles. Keep an untouched
project copy before enabling this option on projects shared with older builds.

**Languages on the page (protected schema 29).** A node, page or menu item may
carry `translations`: an object by language tag, each with `words` and `from`
(ADR 0021). A project moves to schema 29 only when it uses them.

- `words` holds what the language says instead of the original. Node keys are
  the translatable props of its type, listed in
  `internal/domain/design/words.json` (Studio and Go read the same file);
  `rich` belongs to `text` and must hold the same words. Page keys: `title`,
  `slug`, `seoTitle`, `seoDescription`. Menu item keys: `label`, `description`,
  `groupTitle`, `panel.title`, `panel.intro`, `panel.link`, `panel.caption`.
- `from` holds the original each word was written from. When it differs from
  the original, the word is still used and is marked for another look.
- A word that is missing or empty shows the original.
- `font` on a `site.locales` entry names the `tokens.fonts` slug that every
  text in that language uses, and `headingLineHeight` (such as `1.25`) the
  spacing of its headings. Targets write both as `:lang()` rules, so they hold
  for a page made for the language and for one page that shows them all.
- **Sections for some languages (protected schema 30).** A direct child of a
  page may carry `languages`: the tags it shows in, and `original` for the
  page's own language. Without it, the section shows in all. The own words of a
  section that `original` does not show are in its first language, and need no
  translation there. `EachLanguage` leaves the others out before a target
  compiles, and `OriginPath` still leads to the section's real place. Deeper
  elements ignore the field. Where an add-on's plugin shows the languages,
  the WordPress target instead marks the section with the classes
  `studiora-only` and `studiora-in-<tag>`, and the theme hides the others.
- A `site.locales` entry with `onPage: true` lives on the pages: every page in
  the site's own language, unless a separate version (`translationOf`) exists.
  `hidden: true` keeps it out of exports; the canvas and previews show it.
- Translations for a tag that the site does not list are kept and not used.
- Targets never receive translations. `Document.EachLanguage` gives them one
  page for each language, with `language` and `translationOf`, and a layout,
  parts and menus of its own. `Page.Address` is its address within the
  language; `slug` is unique across languages. `Document.OriginPath` maps the
  paths a target reports back to the author's.
- The canvas request takes an optional `language`.

**Authoring controls (protected schema 28).** One version covers the controls
added together; a project moves to it only when it uses one of them, and
older builds then reject the project rather than drop the setting.

- *Photo framing.* `imageRatio` (`natural`, `1:1`, `4:3`, `3:2`, `16:9`,
  `21:9`, `3:4`, `2:3`, `9:16`), `imageFit` (`cover`, `contain`, `fill`) and
  `imagePosition` (`center`, an edge, or a corner such as `top left`) are style
  props of an `image` node only, per device like any other. A shape without a
  fit crops. The stored file is never changed. Dragging a photo on the canvas
  writes `boxWidth` and `boxHeight` for the screen size being edited; a photo's
  older `width` becomes its `boxWidth` in the same edit.
- *Words with their own style.* A `rich` span may carry `data-font` and
  `data-size` (token slugs) and `data-weight` (`100` to `900`) after
  `data-color`, in that order, at least one. Published pages use the
  `has-<slug>-font-family` and `has-<slug>-font-size` classes.
- *Text link buttons.* A button's `style: "text"` has no box and is underlined;
  `textDecoration` (`none`, `underline`) works on any text. Site-wide defaults:
  `tokens.elements` keys `button-text` and `button-text:hover`.
- *Menus.* `overlay: "tablet"` collapses below 1024px; `itemGap` is the space
  between top-level items.
- *Language switcher.* `languageNames: "code"` shows each language's code (EN,
  FR) instead of its name, which stays the link's accessible name.
- *Shortcuts.* `menuDisplay: "rows"` draws a menu as ruled rows and `"tiles"`
  as icons above their words, each at least 44px high; `activeColor` also
  colours their icons. A `details` may have a `labelIcon` before its summary.
- *Floating things.* `appears: "scrolled"` keeps an element away until the
  visitor has scrolled 500px, driven by CSS alone; browsers without scroll
  timelines show it at once. The back-to-top button does the same.
- *Columns.* `tabletColumns: "stack"` keeps a row stacked below 1024px.
  `cardHeights: "equal"` makes the only element of each column as tall as the
  row.
- *Download button.* A button's `download` names one project file instead of
  a `page` or `url`; `downloadOpen: "true"` opens it in a new tab. WordPress
  carries it on published pages only; the exported theme adds the attribute
  that saves the file.
- *Download list.* `downloadLabels` is a JSON object from file name to the
  words of its link (up to 200 characters); `downloadSize: "hide"` and
  `downloadDate: "hide"` drop those details.
- *Table lines.* `lines` (`rows`, `none`; empty is around every cell) and
  `lineColor`, a palette token. `captionPlacement: "above"` and `captionAlign`
  (`left`, `right`; empty is centred) place its caption.
- *Expandable section toggle.* `toggleStyle` (`fill`, `outline`) draws it as a
  button with the site-wide button defaults; `toggleMark` (`arrow`, `plus`,
  `play`, `none`) replaces the triangle; `toggleColor` is a palette token.
- *Line lengths.* `textWrap` (`wrap`, `balance`) evens out the lines of a text.
- *Mega panel placement.* `panelPlacement: "header"` opens a menu's Mega
  panels under the header around it instead of under the menu words;
  `"window"` also makes them as wide as that header, with their columns kept
  to the wide width. A menu outside a header keeps the usual place.
- *Slides in view.* `slidesShown` (`1` to `6`) and `slideGap` (a length) are
  style props of a `slideshow` only, per device. Several slides never fade,
  Next stops when the last slide enters, and the controls go when all fit.
  `arrowPlacement` also takes `above-start`, `above-center` and `above-end`,
  and `arrowAppearance: "words"` writes Previous and Next in the page language.
- *Background picture.* `backgroundWidth` (a length, over `backgroundSize`),
  `backgroundRepeat` (`no-repeat`, `repeat`, `repeat-x`, `repeat-y`), corners in
  `backgroundPosition`, and `backgroundInset`, the distance from the edges it
  names. They shape the picture, not a texture or gradient over it.
- *Border edges.* `borderSides: "all"` brings back every edge, and
  `borderWidth` takes one to four values, like padding.
- *Filter by label.* A `group` with `filterCards: "true"` gives visitors one
  button per label of its direct children, plus a first button (`filterAll`,
  or the page language's word). Any node may carry `filterLabels`: up to 8
  plain labels of 40 characters, separated by commas. Buttons need two
  different labels. Labels travel as class names; the generated script draws
  the buttons, so without it everything stays visible, and an element without
  a label is never hidden.
- *Filter buttons of your own.* A `button` with `filterShow` filters the
  nearest filtered group around it: a label shows its elements, `*` shows
  everything. Such buttons replace the drawn ones. The first `*` button (else
  the first button) starts chosen and lends the chosen look; the others lend
  the look at rest. In a `paragraph` with `filterCount: "true"` the first
  number shows how many labelled elements are visible. The nearest place
  around that holds two filtered groups belongs to neither.
  What a filter leaves keeps the space the whole group had between neighbours
  and above each line.
- *Photos that open.* `photoViewer` on a `group` (a Gallery section too) is
  `panel`, `wide`, `toolbar` or `simple`: a click on one of its photos opens
  it large, and the visitor goes on with arrows, arrow keys or a swipe,
  through the photos a filter leaves visible. `viewerSign: "true"` marks each
  photo with a small arrow, `viewerOriginal: "true"` adds a link to the file,
  and `viewerBackground`, `viewerColor`, `viewerAccent` and `viewerMat` are
  palette tokens. The words are not stored: the script reads them beside the
  photo (the largest text is the title, what follows describes it, else the
  alternative text), so translations and changes made in a CMS show. A photo
  that is a link keeps its link. Without JavaScript photos stay as they are.
  In WordPress it replaces the Gallery section's core lightbox.
- *Icon at the far edge.* `labelIconPosition: "edge"` also works on headings
  and paragraphs.
- *Choices.* `choice` holds only `choice-option` children, at least two. Its
  `text` is the question and `choiceName` the name of the answer in links: a
  letter, then up to 39 letters, digits, `-` or `_`, and none of the words
  websites read from addresses themselves (`page`, `year`, ...). An option has
  a `text`, an optional `value` sent instead of it, and `chosen: "true"` on at
  most one picked at first (none otherwise). `choiceStyle` is empty (joined),
  `separate` or `marks`; `choiceWidth` is empty or `full`; `choiceLabel` is
  empty or `hidden` (screen readers only); `choiceColor` is a palette token. A
  button with `sendChoices: "true"` gets `name=value` of every choice in the
  closest section around it that has any added to its web address, by the
  generated script. Name, value and native radio buttons are what a form field
  needs, so a form can hold the same element later. Static HTML writes a
  fieldset; WordPress keeps a Paragraph and a List that the theme's script
  turns into one; Drupal shows the static ones.
- *Forms.* `form` holds any content. Its `text` is the send button; `formName`
  the subject of the message (one line, 80 characters), `formThanks` what is
  shown after sending (300), `formEmail` the address a static site writes to,
  and `formStyle` is empty, `filled` or `line`. A `form-field` stands inside a
  form at any depth and nowhere else: `text` is its question, `fieldType` is
  empty (one line), `long`, `email`, `phone`, `number`, `date` or `agree`,
  with optional `fieldRequired: "true"` and `fieldHelp`. A `choice` inside a
  form is a question too. A form has at most 40 questions and never holds
  another form or a contact form. Static HTML writes a `mailto:` form with a
  short script; without `formEmail` it writes a note. WordPress keeps Group and
  Paragraph blocks, which the Studiora Contact plugin turns into fields; it
  signs what the page asks, so an answer to anything else is refused.
  `formEmail` never reaches a WordPress export. Drupal
  shows the static form.
- *Group background.* A `group` with `backgroundMode` (`picture`, `slideshow`,
  `colours`, `video`) says what lies behind its content. `backgroundImage` is
  the picture, the first slide, and the still shown before a video plays or
  when a visitor prefers less motion. `backgroundImage2` to `backgroundImage6`
  are the next slides, shown for `backgroundSeconds` (3 to 30, default 6).
  `colours` moves the group's gradient colours instead of tinting with them.
  What moves starts by itself, muted, with a play and pause button on the
  group's bottom edge: `backgroundButton` is empty (end), `center` or `start`.
  Settings of the other modes stay in the document. In WordPress the choice is
  the default of the block's Background panel, which stores a change in the
  Group block's `studioraBackground` attribute. A group without
  `backgroundMode` is drawn as before.
- *Tabs.* `tabs` holds only `tab` children, and at least one. A `tab` has a
  required `text`, its name, and any content; `open: "true"` marks the one
  shown first (otherwise the first). `tabsStyle` is empty (underlined), `pill`
  or `box`; `tabsPlacement` is empty, `center`, `end`, `stretch` or `side`
  (beside the content from 600px up); `tabsColor` is a palette token. Exports
  write native expandable sections that the generated script turns into tabs,
  so without it everything can still be opened. WordPress keeps each tab an
  editable Details block; Drupal shows the static ones.
- *Regions.* `tokens.regionGap` is the space between header, page and footer.
- *Icons.* Names added after the first 22 (`firstIcons` in `icons.go`).
- *Gradients.* `gradientType` (`linear`, `radial`), a middle colour
  `gradientVia`, positions `gradientFromStop`, `gradientViaStop` and
  `gradientToStop` (whole percentages), and any `gradientAngle` from 0 to 359.
- *Colours with opacity.* A palette colour may be `#rrggbbaa`. The page
  background and text colours stay opaque. Shared divider styles and photo
  labels use the opaque part.
- *Slideshow.* `indicatorStyle: "fraction"` ("1 / 4"), `indicatorPlacement`
  (`bottom-start`, `bottom-end`, `top-start`, `top-center`, `top-end`, `below`;
  empty is bottom centre), `navigationTone: "light"`,
  `arrowBackground: "none"` (the arrow alone), `arrowColor` (a palette token) and `loop: "false"`, which
  stops at the first and last slide.
- *Galleries.* `galleryColumns` (`2` to `6`) on a configured gallery is the most
  photos a row shows; narrow screens show fewer.
- *Menus.* `activeStyle` (`line` or `bold`) and `activeColor` (a palette token)
  mark the current page's item, the item whose submenu holds that page, and an
  open submenu with its arrow. The colour applies to the line when there is one,
  otherwise to the words. Resource links have no active item. The WordPress
  theme adds `aria-current` itself, since core needs a post ID for it.
- *Menu items.* `description` is a line under a link. In a Mega panel,
  `groupTitle` starts a named column with that link, and the top item's `panel`
  holds `title`, `intro`, `link` (the label of a link to the item's own
  destination) and `caption` for `panelImage`, which opens `captionPage`,
  `captionUrl` or the item's destination. Hover and click menus list the same
  links without columns. WordPress keeps all of it as core navigation blocks.
  The menu's `panelBackdrop: "dim"` shades the page beside and below the panel.
- *Pages.* `belongsTo` names the page whose menu item stands for this one. That
  item gets `aria-current="true"` and the active mark. Translations follow their
  primary page.
- *Borders.* `borderSides` (`top`, `right`, `bottom`, `left`, `top bottom`)
  limits a border to those edges. Corners are square unless `borderRadius` is set.
- *Buttons.* `pageAnchor` opens the button's `page` at a named section. It
  needs a page, and links nowhere while that page is a draft.

**Text label icons (protected schema 27).** Button, Heading and Paragraph
nodes may carry `labelIcon` (a built-in glyph or validated project SVG)
and optional `labelIconPosition: "end"` (otherwise before text). Schema 28 adds
`"edge"`, the far edge of a button, and the lengths `labelIconGap` and
`labelIconSize`. Built-in icons that point left or right mirror on
right-to-left pages; imported icons do not. The icon
is decorative; authored text and the button’s single link remain editable.
Canvas and Static HTML render the icon inside the label element. WordPress
keeps native blocks and puts the decoration in the theme stylesheet; install
that theme together with an exported content bundle for the icons. Drupal
shows the static ones.

**Slideshow navigation (protected schema 25).** Optional authored
`arrowPlacement`, `arrowAppearance` and `indicatorStyle` are closed
vocabularies for slideshow nodes. Empty values keep the historical arrows
and dots. Missing controls never remove the slide content from an export.
Updated active designs carry schema 25 in Static HTML and WordPress
(including WooCommerce) export paths; the WordPress renderer keeps native
Group blocks and progressively enhances their scroll track. Theme-only
exports do not install a slideshow authored in a page. Stored designs keep
their version if the last authored choice is removed; published data is
reduced to the schema that its remaining active content requires.

**Exact photo label background (protected schema 24).** Optional
`captionFixedBackground` is an opaque `#rrggbb` value. It overrides the
chosen preset only while the label is on the photo. Studio chooses black or
white text for contrast and keeps the visitor's forced-colours setting.
Selecting a preset clears the exact value in one edit. Setting an exact colour
upgrades the saved project to schema 24; older builds reject it rather than
changing the design. No image bytes, caption text, alt text, or native block
structure change. Drupal shows the static ones.

A `published-page-list` is a versioned page-only collection node: Static
HTML and canvas rebuild its native list from matching published pages.
WordPress and WooCommerce compatibility report omission, Drupal carries the
list as it was at the export; they do not translate the Static links or publish placeholders for them. An exported
snapshot does not track destination CMS edits.
A menu item can store a page ID with an optional slug-form `anchor` to link
to a section on that exact page. The page route is resolved at render or
export time, so a page slug rename keeps the link valid. Old `url: "#name"`
entries stay relative to the page that displays them. A missing section does
not block other design edits; the menu editor flags it and allows retargeting.
Per-element `position`, `offsetTop`/`offsetRight`/`offsetBottom`/`offsetLeft`,
and `zIndex` are additive responsive style keys. `advancedCss` stores declarations
only on a node, under the same optional breakpoint suffixes; the compiler
binds it to that node's generated selector. No script, stylesheet, selectors,
or fetchable resource references go into this field. Global custom CSS/JS remain
separate. Icons may reference a checked SVG project asset and render it as an
image, never as embedded project SVG markup.

**Gallery sections (additive, DEV-SEC-22).** An existing configured Gallery
preset Group can opt in with `galleryLayout`: `grid`, `masonry`, `mosaic`,
`slider`, or `filmstrip`. Its first direct body slot holds the ordered
editable `image` nodes, so no separate media list or positional captions
are serialized. An Image can carry an optional `galleryCrop`:
`natural` (also the default), `square`, `portrait`, or `landscape`.
This is a display crop only; it does not change the stored source image.
Old Gallery presets without the property remain unchanged. The canvas
shows the layout without scripts or writes from preview. Static HTML
keeps linked source media without JavaScript and progressively adds a
full-screen viewer in published output. The scoped `section.gallery`
destination capability reports WordPress/Woo editable ordered Image
blocks: crops and columns carry over, and a published photo-only gallery is a
native Gallery with its own viewer, but the Studio layouts are not kept; Drupal
shows the static one, viewer included.

**Visitor list tools (protected schema 12, DEV-LST-18 partial).** A
native List with its own existing `anchor` can opt in with
`visitorSearch`, `visitorCategories`, `visitorInitials` (each `"true"`)
or an initial `visitorBatch` (the canonical string `"1"` through `"50"`).
Direct List Items can store a stable `visitorCategoryKey` slug (maximum 32
characters) and an authored, paired `visitorCategoryLabel` (maximum 60 plain
characters). A category has one label within an active list. Dormant item
metadata is retained without generating controls or assets. Plain projects
keep their existing schema; opted-in documents keep their protected version
after removal of the feature. A copy retains list content and category labels
but does not duplicate its public anchor or enable share controls.
Static HTML adds local controls only to published pages that contain them.
The parameter names use the authored anchor and the `-q`, `-category`,
`-letter` or `-page` suffix. An ambiguous rendered ID disables its controls;
the native items remain in the document with or without JavaScript. Static
search uses direct item titles, not nested text or the whole site.
WordPress/WooCommerce keep native editable list items and anchors. Tagged
native blocks load the generated theme's local visitor controls only on
pages where those blocks are rendered. Title edits in the CMS remain
searchable; edit list controls and category labels in Studiora. A theme
switch or JavaScript off leaves the native list readable. Drupal
shows the static list and controls.

**Divider gallery (additive, DEV-DIV).** Existing Separator and Spacer
nodes keep their old behavior. An authored Separator can opt into
`dividerKind` (line, text, icon, image, shape, decorative) using the
matching typed style/content options; mixing incompatible center values
is rejected. Line styles are solid, dashed, dotted, double, groove and
fade. A line can hold an explicit opaque `dividerFixedColor` (`#RRGGBB`),
independent of site palette changes. Only authoring the optional value raises
the stored document to schema 17; old builds must not reopen that saved copy.
The generated Static and WordPress/WooCommerce theme styles use the fixed value
without replacing the native Separator. A built-in icon or named local raster
can occupy the center, with a
spacing token or CSS length gap and logical start/center/end alignment.
Edge shapes use neighboring authored background tokens where present.
New divider recipes are decorative unless `dividerTopic: "true"` makes
a structural separator. Gallery spacers store optional
`dividerSpace`, `dividerSpaceTablet` and `dividerSpaceMobile` lengths or
spacing tokens and are hatched only in preview. The canonical
`element.dividerGallery` feature declares Static HTML support, native
WordPress/Woo Separator and base Spacer plus separate center content
fallback, and the static divider in Drupal.

### 2.1 Batch S1: style properties, device overrides, spacing, body and element tokens (additive)
Defined in `internal/domain/design/style.go`. Plan: `docs/STUDIO-RIBBON.md` (R1-R3).

**Style properties.** Every node accepts them, as plain string props:

| Property | Value |
|---|---|
| `background`, `color`, `borderColor` | colour token slug |
| `backgroundImage` | safe URL or `assets/…`; no quotes, parentheses or backslashes |
| `backgroundSize` | `cover` `contain` `auto` |
| `backgroundPosition` | `center` `top` `bottom` `left` `right` |
| `padding`, `borderRadius` | 1–4 values, each a CSS length or a `tokens.spacing` slug (CSS shorthand order) |
| `margin` | as padding, plus `auto` and negative lengths |
| `borderWidth`, `boxWidth`, `boxHeight`, `minWidth`, `maxWidth`, `minHeight`, `maxHeight` | CSS length. Box dimensions are CSS overrides, separate from a column basis or a media size. |
| `letterSpacing` | CSS length, may be negative |
| `maxFontSize` | CSS length (schema 28): the largest `fontSize`, for one that grows with the window (`vw`). It does nothing without a `fontSize`, and holds for wider screen sizes too until one sets its own. |
| `borderStyle` | `none` `solid` `dashed` `dotted` |
| `shadow` | `none` `small` `medium` `large` (CSS values fixed in `design.Shadows`) |
| `fontSize` | `tokens.fontSizes` slug or CSS length |
| `fontFamily` | `tokens.fonts` slug |
| `fontWeight` | `100` … `900` |
| `lineHeight` | unitless number |
| `textDecoration` | `none` `underline` (schema 28) |
| `textWrap` | `wrap` `balance` (schema 28) |
| `textTransform` | `none` `uppercase` `lowercase` `capitalize` |
| `textAlign` | `left` `center` `right` |
| `hidden` | `true` `false` (hide the node, usually per device) |

**Device overrides.** The base (**All**) applies at every width.
`<prop>@mobile` applies only below 600px. `<prop>@tablet` applies from 600px
up and `<prop>@desktop` from 1024px up. A `@tablet` value applies on
desktop too unless `@desktop` overrides it; mobile never cascades upward.
Device suffixes are allowed on responsive style properties and on the
content props `gap`, `width`, `align`, `layout`, `justify`.

**List markers (additive).** A `list` node may store `marker`: unset
(theme default), `disc`, `circle`, `square`, `arrow`, `check`, `star` or
`diamond`. This is a whole-list visual choice at all sizes, not list content.
Unordered lists keep native `<ul>/<li>` semantics and show the chosen
marker. Ordered lists always keep native `<ol>` numbering and `start`;
a stored marker stays dormant until the list is unordered again. Canvas,
HTML and WordPress/WooCommerce use the same fixed styles (no external
icons or scripts). So does Drupal.

**Strict properties.** Each node type lists the content properties it
accepts (`Spec.Props`). Any other property is refused by validation, so no
target can drop one silently.

**Tokens (all optional):**
- `tokens.spacing`: `[{slug, name, value}]`, the spacing scale used by box
  values.
- `tokens.body`: style properties for the page itself (e.g. a background
  image). `base.background` and `base.text` stay where they are.
- `tokens.scrollToTop`: `true` adds a "back to top" button to every page
  (R2): a plain link to the top of the page, fixed in the corner, in the
  base text and background colours. It needs no script.
- `tokens.elements`: `{key: {style props}}`, where key is one of `link`,
  `link:hover`, `button`, `button:hover`, `button-outline`,
  `button-outline:hover`, `button-text`, `button-text:hover`, `heading`, `h1`…`h6`, `site-title`, `menu`. They
  override the ADR 0011 defaults for that element. Device suffixes are
  allowed.

**Targets.** Every S1 field is compiled, or listed in `Compatibility()` by
path, until it is. The canvas (HTML target) and WordPress must agree
(`verify:fidelity`).

**Editable layout and hero.** Header and footer parts are ordinary node
trees with reusable children. New empty rows and nested groups use the
existing `group`, `columns` and `column` nodes; custom column weights such as
`1:4` resolve to stored percentages (20% and 80%). No new format or
migration is required for these layouts. A non-slideshow hero is an ordinary
`group` with a `section` tag. Its media and text remain independently editable.
`backgroundOverlay` is a palette colour for a tint behind the content;
`backgroundOverlayOpacity` is a whole percentage (0–100). A configured
gradient takes precedence over a solid tint, with the same opacity control.
Without an override, existing gradients stay opaque and a new solid tint
defaults to 45%. Neither setting changes the opacity of text or links.

### 2.2 Batch S2: header, menu and footer (additive)
Defined in `internal/domain/design/vocabulary.go` and `validate.go`; tests
in `site_nodes_test.go`. Plan: `docs/STUDIO-RIBBON.md` (R4, R5, R7).

**New nodes** (allowed in pages, parts and templates):

| Node | Props | Output |
|---|---|---|
| `site-logo` | `src` (required: safe URL or `assets/…`), `alt`, `width` | the logo image, linked to the home page |
| `site-tagline` | `align` | the text of `meta.description`, which must not be empty |
| `social-links` | `justify` (`start` `center` `end`), `size` (`small` `normal` `large`) | a row of profile links; children must be `social-link` |
| `social-link` | `service` (required, one of `design.SocialServices`), `url` (required, safe URL), `label` | one profile link, only inside `social-links`. `mail` takes a `mailto:` URL, and no other service may. `link` means any other site. The label defaults to the service name. |
| `copyright` | `holder` (default `meta.name`), `from` (a year, e.g. `2019`) | `© 2019–2026 Holder`, or `© 2026 Holder` without `from` or when `from` is the current year |

**Menu node props:** `orientation` (`horizontal` default, `vertical`),
`overlay` (when the menu collapses behind a toggle button: `mobile`
default, `always`, `never`), `submenu` (`hover` default, `click`).
With `click` the label only opens the submenu. The item's own link is then
its first entry, unless the submenu already leads to that page.

**Part:** `sticky: true` keeps a header part at the top of the window
while the page scrolls. It is allowed on header parts only.

**Port:** `Source.Year` is the current year, which the application reads
from its clock. Targets use it for `copyright` and never read a clock
themselves, so `Compile` stays pure. A static export therefore shows the
year it was built. Where a target can compute the year at request time
instead (WordPress with PHP), it may do so, as long as the theme still
works without the companion plugin.

**Targets.** As in S1: compile each field, or list it in
`Compatibility()` by path until it is compiled. Studio offers none of these
nodes or props until the targets do one or the other (`pending` in
`frontend/src/studio/doc.ts`). Social icons must be drawn for Studiora or
come from the CMS, such as WordPress's `core/social-link`. Never copy
icons from another product.

### 2.3 Batch S3: content elements and rich text (additive)
Defined in `vocabulary.go`, `validate.go`, `inline.go` and `icons.go` in
`internal/domain/design`; tests in `content_nodes_test.go` and
`inline_test.go`. Plan: R8, R9.

| Node | Props | Notes |
|---|---|---|
| `list` | `ordered` (`true`), `start` (whole number ≥ 1) | children: `list-item` only |
| `list-item` | `text` (required), `rich` | only inside `list` |
| `quote` | `text` (required), `rich`, `cite`, `align` | |
| `separator` | `style` (`wide` `dots`) | a horizontal rule |
| `video` | `src` (required: `.mp4` `.webm` `.ogv`, safe URL or `assets/…`), `poster` (image), `loop`, `autoplay` (`true`) | autoplay always plays muted; video pages (YouTube…) are links, not `video` |
| `icon` | `name` (required, a key of `design.Icons`), `size` (CSS length), `label` | draw with `design.IconSVG(name, label)`; an empty label is decorative |
| `table` | `caption`, `header` (`true`: the first row is the header) | children: `table-row` only |
| `table-row` | — | only inside `table`; children: `table-cell` only |
| `table-cell` | `text`, `rich`, `align` | only inside `table-row` |

**Nesting rules** are now data (`Spec.Children`, `Spec.Parent`) and
checked for every type. This also covers `columns`/`column` and
`social-links`/`social-link`. A `column` outside `columns` is now refused;
no starter had one.

**Rich text** (`rich` on heading, paragraph, list-item, quote, table-cell)
is a strict inline subset: `<strong>`, `<em>`, `<code>`,
`<a href="…">` (safe URL, no link inside a link), `<br>`, and the entities
`&amp; &lt; &gt; &quot; &#34; &#39;`. Nothing else is accepted. `text` must
hold the same words (`InlinePlain`, compared after collapsing white space),
so anything that ignores `rich` still shows the right text. Targets
**never copy `rich` into output**: they `ParseInline` it and write
`InlineHTML`, or their own form of the tree.

**Targets.** As in S1 and S2. Studio offers none of these until a target
compiles it or reports it (`pending` in `frontend/src/studio/doc.ts`).

### 2.4 Batch S4: sidebar, slideshow, widget areas (additive)
Defined in `design.go`, `vocabulary.go` and `validate.go`; tests in
`layout_nodes_test.go`. Plan: R10, R11, R12.

**Sidebar.** Parts may have `area: "sidebar"`. A template may set
`sidebar: {part, side, width}`, where `part` is a sidebar part, `side` is
`left` or `right`, and `width` is a CSS length (targets default to 30%).
The sidebar sits beside the template's `content` slot, which the template
must have. On narrow screens it stacks below the content.

**Slideshow.** `slideshow` holds only `slide` children, and at least one.
Its props:
- `transition`: `slide` (the default) or `fade`;
- `interval`: whole seconds, 2–30 (the default is 5);
- `autoplay`: `true`;
- `arrows`: `hide`;
- `dots`: `hide`.

A `slide` is a container for any content. Its look comes from style
props, such as `backgroundImage` and `minHeight`. Motion is progressive:
without script, slides must still be reachable (for example with
scroll-snap). The canvas forbids script, so it shows them that way. Autoplay
respects `prefers-reduced-motion`. ADR 0013 (Codex) decides how WordPress
outputs it.

**Widget areas.** An `area` node (in templates and parts, never in pages)
is a named place the site owner fills in the CMS: a WordPress template
part or widget area, a Drupal region, a Joomla module position. `name` is a
slug that is unique in the design; `label` is what the CMS shows. Its
children are the default content, shown until the CMS fills the area. The
static HTML target shows the default content.

**Targets.** As in S1–S3; Studio offers none of it until it compiles or
is reported.

### 2.5 Batch S5: website settings and region depth (additive)
Defined in `design.go`, `style.go` and `validate.go`; tests in
`region_depth_test.go`. Plan: R15, R16; audit: `docs/STUDIO-ATLAS-AUDIT.md`.

**Website settings.** An optional `site` object:
- `language`: BCP 47 tag (`en`, `fr-CA`), the `lang` of every page;
- `direction`: `ltr` (default) or `rtl`, the `dir` of every page;
- `icon`: favicon, a `.png`, `.svg` or `.ico` under `assets/`;
- `thumbnail`: the theme's preview picture where the CMS shows one
  (WordPress `screenshot.png`), a `.png` or `.jpg` under `assets/`. Without
  one, WordPress exports carry a picture drawn from the home page
  (`screenshot.jpg`, ADR 0023);
- `customCss`: added after the generated styles on every page, at most
  64 KiB, never containing `</`;
- `customJs`: loaded on every page of the export (never on the canvas,
  which runs no script), at most 64 KiB, never containing `</script`.

**Style properties** (every node, with device overrides unless noted):

| Property | Value |
|---|---|
| `gradientFrom`, `gradientTo` | colour token slugs; a gradient needs both |
| `gradientAngle` | whole degrees `0` to `359` (default `180`: top to bottom); angles other than steps of 45 need schema 28 |
| `texture` | `dots` `grid` `lines` `diagonal` `cross` |
| `textureTone` | `dark` (default) or `light` |
| `textureOpacity` | whole percentage `0`–`100` for the texture marks only; absent retains 12% (dark) or 18% (light). Authoring requires schema 23. |
| `backgroundAttachment` | `scroll` or `fixed` |
| `backgroundVideo` | safe URL or `assets/…` ending `.mp4`, `.webm` or `.ogv`; containers and `tokens.body` only; no device overrides |

A texture on a shared parent container repeats continuously behind all its
child sections. Child sections with their own background may cover it.

Layers, top first: texture, gradient, `backgroundImage`, then
`backgroundVideo` behind the content, then `background`. Every target draws
textures and gradients with `design.TextureImage` and
`design.GradientImage`, so they look the same everywhere. A background
video plays muted, looped and inline, without controls, and is hidden for
`prefers-reduced-motion`. The background behind it stays visible while it
loads.

**Header over the page.** A header part may set `overlay: true`: it lies
over the top of what follows (a slideshow or a hero) and has no background
unless styled. It can also be `sticky`.

**Sidebar height.** `Template.sidebar.height`: `content` (default, as tall
as the content column) or `full` (at least the window's height).

**Targets.** As in S1–S4. Until a target compiles a field, its
`Compatibility()` lists it by path, and a test checks that every
`StyleProps` key and every `site` field is compiled or reported. Studio
offers none of it until both targets do.

### 2.6 Batch S6a: rich-text additions (additive)
Defined in `inline.go` and `validate.go`; tests in `inline_test.go`. Plan:
R18; audit row 14. (S6b, element styles, rotation, entrance animation,
anchors, map and video embeds, follows as its own contract-ready entry.)

`rich` also accepts `<u>`, `<s>`, `<sub>`, `<sup>`, `<mark>` (no
attributes) and `<span data-color="slug">`, where `slug` is a
`tokens.colors` slug (the validator checks it) and is the span's only
attribute. `InlinePlain` is unchanged: the new tags carry words like
`<strong>`.

`design.InlineRich` writes the canonical `rich` form, which parses back to
the same tree. `design.InlineHTML` writes site output: as before, plus a
colour span as `<span class="has-inline-color has-<slug>-color">`, the
colour preset class both targets already define. Targets that write rich
text with `InlineHTML` compile S6a with no change; a target may write its
own form (WordPress core writes inline colour as
`<mark class="has-inline-color has-<slug>-color">`).

### 2.7 Batch S6b: element defaults, motion, anchors and embeds (additive)
Defined in `vocabulary.go`, `style.go` and `validate.go`; tests in
`s6b_test.go` (`s6b(t)` is a full document). Plan: R18, R21; audit rows
13, 32, 33, 38, 39, 41.

**Element defaults.** `tokens.elements` also takes `paragraph`, `quote`,
`separator`, `list`, `table` and `table-header` (the header row's cells).

**Style properties** (every node, with device overrides):

| Property | Value |
|---|---|
| `rotate` | whole degrees, `-180` … `180` (CSS `rotate`) |
| `animation` | `fade` `rise` `zoom` `slide-left` `slide-right`: an entrance that plays once as the page opens |
| `animationDelay` | `0` `150` `300` `600` `1000` (milliseconds) |

Entrances never play with `prefers-reduced-motion: reduce`; the element is
then simply shown. Without script the element must still be visible (no
element may start hidden and wait for script).

**Anchors.** Every node accepts `anchor`, a slug unique within its scope
(a page, a part or a template), never per device. Targets write it as the
element's `id`, so `#anchor` links (menu items, buttons) jump to it: a
one-page site is a page whose menu links to its sections.

**`map`.** `lat` (−90…90) and `lng` (−180…180), required; `zoom` (1…19,
default 15); `label` (required: the place's name, also the accessible
name); `height` (CSS length). Nothing is loaded from another site until the
visitor asks: targets show a placeholder with the label, a link that opens
the place on openstreetmap.org, and, where script runs, a button that then
loads the OpenStreetMap embed. The canvas runs no script: placeholder and
link only.

**`embed`.** `provider` (`youtube` or `vimeo`), `video` (an ID, never a
link: 11 characters for YouTube, 6–12 digits for Vimeo), `title`
(required, the accessible name), `ratio` (`16:9` default, `4:3`, `1:1`,
`9:16`), `start` (whole seconds). As with the map, nothing loads until the
visitor asks: a placeholder with the title, a link to the video on its
site, and where script runs a play button that loads the player
(`youtube-nocookie.com` for YouTube, `player.vimeo.com` with `dnt=1`).

**`video.ratio`.** The same ratios; "" keeps the file's own shape.

**Targets.** As in S5: every new `StyleProps` key, element key, node type
and prop is compiled or reported in `Compatibility()`. Studio offers none
of it until both targets do (`ready.s6b`).

### 2.8 Batch S7: posts, breadcrumbs, mega menu, widget defaults (additive)
Decision: ADR 0015. Defined in `vocabulary.go`, `style.go` and
`validate.go`; tests in `s7_test.go` (`s7(t)` is a full document). Plan:
R19; audit rows 08, 15, 17, 23, 24, 30, 32.

**Templates.** `single` lays out one post, `archive` lists posts; `index`
stays the fallback (`design.PostTemplates`).

**Template-only nodes:**

| Node | Props | Notes |
|---|---|---|
| `post-list` | `count` (1–50), `layout` (`list` `grid`), `columns` (`2` `3` `4`), `source` (`current`: the template's own posts, `latest`) | container; its children are the look of one post; not inside another `post-list` |
| `post-title` | `level` (1–6), `link` (`true`) | a post field |
| `post-date`, `post-author`, `post-categories` | — | post fields |
| `post-excerpt` | `words` (10–100) | a post field |
| `post-image` | `ratio` (as `video`), `link` (`true`) | a post field: the featured image |
| `post-read-more` | `text` | a post field: a link to the post |
| `pagination` | `style` (`numbers` `prev-next`) | |

Post fields (`design.PostFields`) are valid inside a `post-list`, or
anywhere in the `single` template.

**`breadcrumbs`** (templates and parts, not pages): `separator` (`›` `/`
`»` `|`), `home` (the first crumb's label).

**Mega menu.** Menu `submenu` also takes `mega`: a top-level item's
submenu opens as a wide panel whose nested items form columns. A native
navigation link may have a decorative icon, and a top-level branch with
children may have a decorative project-media image in its mega panel.
WordPress keeps core Navigation blocks and uses the exported theme’s CSS
for this artwork; the optional decorative classes survive in the portable
menu. Labels, order, and destinations remain editable in WordPress. Artwork
is authored in Studiora and must be re-exported after it is changed. Switching
away from the matching theme removes decoration without removing the links.
A resource-list display is not a native Navigation block and is separate.

**Element defaults.** `tokens.elements` also takes `widget`,
`widget-title` (what the CMS puts in widget areas), `post-title`,
`post-title:hover`, `post-meta` (date, author, categories), `breadcrumbs`
and `pagination`.

**Canvas.** In preview mode, targets fill post fields from
`design.SamplePosts` (`samples.go`), a fixed, CMS-neutral set; exports never
ship them. The canvas target also writes `_posts/index.html`, drawn by the
`archive` template (else `index`) with the sample posts, and
`_posts/<slug>/index.html` for each sample, drawn by `single` (else
`index`), its `content` node showing the sample's paragraphs. Page slugs
cannot start with `_` (`design.PreviewPosts`). `post-image` draws a neutral
placeholder of its ratio, so preview makes no request. Studio opens these
addresses when a post template is edited.

**Targets.** As in S5 and S6b. A CMS without posts reports the post nodes
in `Compatibility()`. Studio offers none of it until both targets compile
it (`ready.s7`).

### 2.9 Contact form (additive)

`contact-form` is a leaf node with optional plain-text `nameLabel`,
`emailLabel`, `messageLabel` and `submitLabel` (one line, up to 80
characters). `privacyPage` is an optional ID of a page in the document.
Removing that page unlinks it without removing the form.

The Studio canvas renders an inert preview. Static HTML exports retain a
clear unavailable message and report there is no delivery server. The
WordPress adapter exports a native `core/html` block with inert markup;
the optional contact plugin recognises its `data-studiora-contact="1"`
marker. The theme and content still install without that plugin. The
WordPress-only recipient, delivery toggle and runtime tokens are not
stored in `site.json`. See [Contact form setup](../WORDPRESS-CONTACT.md).

### 2.10 Storefront layouts (M7, additive)

`site.storefront` optionally names existing templates in four roles:
`catalog`, `product`, `cart` and `checkout`. Each nonempty reference
must name a template with a single content slot. WooCommerce export
retains the authored regions around that slot. Shop and product slots use
the native storefront body. Cart and checkout slots keep WordPress post
content so WooCommerce can render the blocks from its assigned pages.
An empty role uses the built-in storefront layout. Ordinary WordPress and
HTML retain the source layouts but report that they do not instantiate
a store. No catalog records, payment settings or orders are stored in the
design.

## 3. Target port
`ports.Target` (`Info`, `Compatibility`, `Compile`), `ports.PluginTarget`
and `ports.SiteRuntime`. Compile is pure. Bundles carry their root folder and
version.

## 4. Canvas preview
- `GET /preview/<projectID>/<file>`, same-origin with Studio. Only projects
  loaded in this app session are served. Path traversal returns 404.
- Responses carry `Content-Security-Policy: … script-src 'none' …`.
- Every rendered node has `data-studiora="<scope>:<id>/<i>/<j>…"`, the same
  path format as validation issues.
- Authored text carries `data-studiora-text="<field>"`, which names what the
  words belong to: a property of the node (`text`, `caption`, `cite`,
  `summary`…), `site:title`, `site:tagline`, `page:title`, or
  `menu:<id>/<i>/<j>:<field>`. Only the canvas has it; exports never do.
- `meta.name` is the site title on every target. The manifest name is used
  only when it is empty, and stays the project's own name.

## 5. REST: `studiora/v1`, contract 2 (WordPress companion plugin)
Requires `edit_theme_options`.

| Route | Status |
|---|---|
| `GET /studiora/v1/status` → `{contract, version, wp, php, theme}` | live; verified on fresh WordPress 7.2 |

## 6. Live content: `pages.json` format 1 (WordPress live preview)
`Source.Live` (additive) asks a target for live-preview output. For a website
the WordPress target then adds a content bundle `<slug>-content/pages.json`,
which the runtime mounts at `wp-content/studiora-content/`. The companion
plugin (0.3.0+, only when `STUDIORA_DESKTOP`) syncs it into pages whenever the
file changes. Exports never set `Live`; this JSON is not in portable zips.

```json
{"version": 1, "title": "Corner Bakery", "pages": [
  {"id": "home", "slug": "home", "title": "Home", "status": "publish",
   "front": true, "template": "", "content": "<!-- wp:heading -->…"}
]}
```
- `title` (optional) is the design's site title. The plugin sets WordPress's
  site title from it when the design's title changes, not on every sync.
- `id` is the design page id; the plugin stores it in the `_studiora_page`
  meta and finds pages by it, so a slug change updates the page.
- `status` is `publish` or `draft`; `front` marks the home page;
  `template` is a custom page template id or empty.
- Pages created by the plugin that leave the design are deleted (they are
  copies of the design). Other pages are never touched. A newer `version` is ignored.

Defined in `internal/adapters/targets/wordpress/content.go` and
`companion/studiora/includes/class-studiora-content.php`.

## 7. Portable WordPress content: WXR 1.2
Website exports add a separate [content bundle](wordpress-content.md) with
native pages, menus and local media. It does not replace the live JSON format.

## 8. Search and sharing metadata (additive)
Optional site and page [SEO settings](seo.md) feed static and WordPress
output. Live content format 1 can additionally carry page SEO.

## 9. Local font files (additive)
[Font source](local-fonts.md) is optional on a design font token and
travels with the export. Existing system-only stacks are unchanged.

## 10. Add-on packs, contract 1
Defined in `internal/domain/addon` and `internal/adapters/addons`
([ADR 0020](../adr/0020-signed-add-ons.md)). A pack is a zip named
`<id>-<version>.studiora-addon`: `manifest.json`, `addon.wasm`, any other
files, `files.json` (the SHA-256 of each) and `files.sig` (Ed25519). One call
is one run of `addon.wasm` (WASI preview 1): a JSON request on standard input,
a JSON answer on standard output, within 10 seconds and 256 MiB.

The hook `bundles` receives `contract`, `hook`, `target`, `kind`, `live`,
`name`, `slug`, `siteTitle` and `design`. It answers
`{"bundles": [{"kind": "plugin", "root", "version", "files"}]}`, with file
paths under `root` and contents in base64. Exports call it, and so does the live
preview (`live` is true), at its start and after each save. A plugin with
`"activate": "<root>/<file>.php"` is put in the preview's WordPress and switched
on at each start; one without it is left out there. An add-on that is new or
removed shows at the next start.

The hook `languages` receives and answers the same, with its plugins, before a
target compiles. It is asked only when pages hold words in other languages, and
the design still holds them all. With an answer, each page stays one page in
its own language and the plugin shows the others; without one, a page is made
for each language, as when no add-on is there. The same happens while a page
has a separate version in a language (`translationOf`). `design.site.locales`
names languages still being prepared (`hidden`) too: the plugin shows them only
when `live` is true. The live preview of a page that gets its first language
shows a page for each until its next start, when it can switch the plugin on. After an export with such a plugin, the file
`.studiora/state/languages-inside-<target>` lets the next export say so when
the plugin is no longer available.

The hook `starters` makes no call and needs no `addon.wasm`. Its designs are
laid out like `starters/designs`: `designs/<id>.json`, and in `designs/<id>/`
`starter.json`, `assets/`, `downloads/`, `cover.webp` (640x360) and
`cover-large.webp` (1280x720). They join the gallery after the built-in
starters, which they cannot replace. A project made from one is an ordinary
project: it opens and exports without the add-on.

The hook `showcase`, alone in a manifest, shows starters that can be bought. Such
a pack runs without a licence and holds no designs: only `designs/<id>/` with a
`starter.json` that names its `product`, the two covers and `view-1.webp` and up
(1280x720) of other pages. The gallery lists them with `product` set until
another pack brings the same starter, and they cannot be opened. When someone
opens Studiora, it asks the licence service at most once a day for a newer one
(`GET /v1/showcase`, then `/v1/showcase/<file>`) and sends nothing about the
computer or its user. It does not ask in a build without a licence service, or
when the preference to show paid tools is off.

The hook `panel` adds a screen to the Studio and needs no `addon.wasm`. The pack
holds `ui.js`, a JavaScript module, and `ui.css` if it wants one, served from
memory at `/add-on/<id>/<version>/`. The manifest's `place` says where the
Studio offers it, and an unknown place is not shown.

In the place `languages`, beside the language bar, the module's default export receives a
host object with `contract`, `React`, `Icon`, `WordEditor`,
`saveFile(title, name, text)`, `words` (reading and writing translations) and
`pages` (`mirrorSides`, `nodeFields`, `separateVersion`, `templateFor`),
and returns a React component. `writeWord` takes an optional `from`, the
original the words were written for; an empty one says that they are not
finished, so they wait under "Check again". That component receives `doc`, `page`, `language`, `locale`, `edit(change)` and
`open(page, language, word)`. It imports nothing from the app
(`frontend/src/studio/AddOnPanel.tsx`). A screen that fails is closed off and
the Studio goes on.

In the place `sections`, the add-on brings finished designs instead of a screen.
Its default export receives `contract`, `heroDestination`,
`heroSecondaryDestinations` and `isFrench`, and returns `sections`, `heroes` and
`kits` (`DesignPack` in `frontend/src/studio/designPack.ts`), which fill the
section library, the hero patterns and the page kits. They insert ordinary
elements, so a project never needs the add-on, and the Studio can always change
or rearrange what is there. Without the add-on the same places say which plans
hold it.

`permissions` in the manifest lifts a limit of the editor, and needs no hook.
`languages` lets a page hold more than two. It is asked only when a language is
added. `tools` opens the eighteen advanced tools listed in
`frontend/src/studio/paidTools.ts`. Without it their menus and settings show a
lock and say which plans hold them, or are left out when someone turns off paid
tools in the preferences. Only the editor asks: a design that uses them opens,
shows, saves and exports as before, its words and pictures can change, and the
setting can be reset or the element removed. The backend checks nothing.

The licence service (`internal/adapters/licences`) takes JSON by `POST`:
`/v1/activate` (`key`, `computer`), `/v1/refresh` and `/v1/deactivate` (also
`install`), `/v1/packs` and `/v1/packs/<file>` (`licence`). The first two
answer `install` and `licence`. Each key has its own licence, and the app keeps
several. A licence names `updatesUntil`, the last paid day, and `checkBy`, the last
day it counts without a newer one (left out for a computer without internet).
Its packs run until seven days after the first and up to the second. A refusal is a status below 500 with
`{"error": "<code>"}`. `GET /v1/plans` lists what is on sale: `currency` and
`plans` with `id`, `title`, `description`, yearly `price`, `computers`,
`products` (what the plan unlocks, `pro` for all), `features` and the `https`
page to `buy` on. With the computer's licences (`{"licences": [...]}` by `POST`)
it gives that buyer's prices: a lowered plan has its `usual` price too,
`firstYear` when only the first year is lowered, and a `buy` page with the
shop's coupon in it. The app holds no price, plan or coupon.

## History
| Date | Change |
|---|---|
| 2026-12-12 | Initial: manifest schema 1 (with `kind`), boot contract 1, REST contract 1 |
| 2026-12-12 | Generic core (ADR 0008). Manifest schema 2: `target` and `pins` replace `cms` and `wordpress`. Design schema 1 added. `window.studiora` boot contract removed with the in-WordPress Studio. REST contract 2: `theme/sync` removed (themes are compiled from the design). Canvas preview contract added. |
| 2026-12-12 | `Source.Live` and live content format 1 (`pages.json`), companion 0.3.0: a website's pages show on the live preview. REST contract unchanged. |
| 2026-12-13 | Design schema 1, batch S1 (additive): style properties on every node, `@tablet`/`@desktop` overrides, `tokens.spacing`, `tokens.body`, `tokens.elements`; unknown node properties are now refused. |
| 2026-12-13 | Design schema 1 (additive): `tokens.scrollToTop` (R2). |
| 2026-12-13 | Design schema 1, batch S7 (additive, branch `claude/s7`, ADR 0015): `post-list`, post fields, `pagination`, `breadcrumbs`; menu `submenu: mega`; element keys for widgets, posts, breadcrumbs and pagination. |
| 2026-12-13 | Design schema 1, batch S6b (additive, branch `claude/s6b`): element keys `paragraph`, `quote`, `separator`, `list`, `table`, `table-header`; style props `rotate`, `animation`, `animationDelay`; `anchor` on every node; `map` and `embed` nodes; `video.ratio`. |
| 2026-12-13 | Design schema 1, batch S6a (additive): rich text accepts `u`, `s`, `sub`, `sup`, `mark` and `span data-color`; `InlineRich` added; `InlineHTML` writes colour spans as preset classes. |
| 2026-12-13 | Design schema 1, batch S5 (additive): `site` (language, direction, icon, thumbnail, customCss, customJs); style props `gradientFrom`, `gradientTo`, `gradientAngle`, `texture`, `textureTone`, `backgroundAttachment`, `backgroundVideo`; part `overlay`; `Template.sidebar.height`. |
| 2026-12-13 | Design schema 1, batch S4 (additive): part area `sidebar`, `Template.sidebar`, `slideshow`/`slide`, `area` nodes. |
| 2026-12-13 | Design schema 1, batch S3 (additive): `list`, `list-item`, `quote`, `separator`, `video`, `icon`, `table`, `table-row`, `table-cell`; `rich` inline text; nesting rules as data (a stray `column` is now refused). |
| 2026-12-13 | Design schema 1, batch S2 (additive): `site-logo`, `site-tagline`, `social-links`, `social-link`, `copyright` nodes; menu `orientation`, `overlay`, `submenu`; part `sticky`; `Source.Year`. |
| 2026-12-14 | Design schema 1, additive: optional `@mobile` style and layout overrides only below 600px; existing base, tablet and desktop rules are unchanged. |
| 2026-12-25 | Additive: `data-studiora-text` canvas markers; optional `title` in live content format 1; `meta.name` is the site title on every target. Schemas unchanged. |
| 2026-12-25 | Design schema 29 (protected): `translations` on nodes, pages and menu items; `onPage` and `hidden` on `site.locales` entries. Additive: `language` in the canvas request and on pages in live content format 1 (`tag`, `name`, `direction`, `group`, `home`); page meta `_studiora_page_group` and `_studiora_page_language_name` in the WordPress import. |
| 2026-12-25 | Additive: `meta.author` and `meta.version` are edited in Website settings and printed in every WordPress theme header. A running site may carry `adminUrl`, the CMS's own administration. Extra plugins export as `<slug>-<target>-<plugin>-<version>.zip`. No schema change. |
| 2026-12-26 | Additive: a separate page version links to the same language of pages that hold it themselves (`EachLanguage`); add-on screens receive `pages`, and are offered on pages with separate versions too. No schema change. |
| 2026-12-26 | Design schema 30 (protected): `languages` on the sections of a page. WordPress classes `studiora-only`, `studiora-in-<tag>`. |
| 2026-12-26 | Additive to schema 28: style property `maxFontSize`. |
| 2026-12-26 | Additive to schema 29: `font` and `headingLineHeight` on `site.locales` entries. |

### Box alignment (schema 1, optional)

Rows and stacks can distribute their children with `justify` and align the
cross axis with `alignItems`. Columns support cross-axis alignment. Values
are logical `start`, `center`, `end`, or `stretch`; absent keys leave the
layout's default. A supported direct child can opt out with `alignSelf`;
`auto` follows the parent, including when it replaces a smaller-screen
override. These properties support the existing breakpoint suffixes. The
editor can update a checked set of siblings in one undo step. Targets style
the layout wrapper where it differs from the drawn element (e.g. a button).

### Optional outer site regions (schema 1, optional)

Reusable parts may use `before-header` or `after-footer`. Studio places
their references at the corresponding end of each template. They stay in
normal flow, outside the main landmark, and are not a replacement for a
semantic header or footer. Hiding a strip removes its template references
while keeping the editable part. Documents without either region are
unchanged.

### Image and text groups (additive schema 1)

An ordinary `group` can set `imageTextLayout` to `left`, `right`, `top`,
`bottom`, `behind`, `overlap`, or `wrap`. An optional `imageTextShare`
is a canonical integer string between `30` and `70` (default `50`) used
by the width-sharing layouts. The first and second children are ordinary
groups with `imageTextRole` set to `media` and `copy`, respectively.
They hold ordinary editable image and content nodes; there is no separate
serialized copy of the image source, description, caption, body or links.
A layout or share change edits the parent only. Without both unambiguous
slots in source order, the group falls back to the ordinary layout and
keeps its content. Missing image sources still follow the existing draft
and publish behavior. Nothing changes for groups without these opt-ins.

Image-behind controls are optional on the same group: `imageTextOpacity`
uses `85`, `90`, `95`, or `100` percent; `imageTextSide` uses logical
`start`, `center`, or `end`; `imageTextFocal` uses the center and
eight bounded edge/corner points (`top-left`, `top`, `top-right`,
`left`, `right`, `bottom-left`, `bottom`, `bottom-right`).
Empty values keep original behavior. These fields survive layout changes
but only affect Image behind. An explicit focal point crops the photograph
in a desktop cover; it does not crop captions or change the mobile stack.

A group may also set `imageTextBleed: "true"`. The rendering option
applies only to a full-width side-by-side image/text group at the direct
page-content boundary on a wide viewport. The media uses its adjacent
outside gutter, while the text stays within the wide reading rail. No
resource is moved or duplicated. Narrow and nested arrangements retain
their ordinary layout, including the option if the section is moved back.



### Ready-made section arrangements (additive schema 1)

A normal group may carry one allowlisted `sectionCategory` and one
`sectionFrame` (`stack`, `center`, `left`, `right`, `panel`, `band`,
`compact`, `editorial`). These select adaptive presentation, not a new
content type. Ordinary child groups may use `sectionSlot` (`lead`, `body`,
`action`). A layout change only replaces the parent's frame property; it
does not regenerate, copy into slots, or remove authored nodes. Missing,
moved, duplicate and unlabelled slots are preserved in document order and
remain editable. Without the known layout and category, an ordinary group
receives no section layout class.

For a Call to action, the known lead and optional action groups keep their
existing child nodes when the author switches between Standard and Short.
Standard includes a body slot; Short has no body slot. Unknown children
stay in source order. An exact built-in sample body can be omitted;
authored bodies stay editable on the page as ordinary groups unless
the author explicitly chooses the existing private tray. That option
is unavailable for media, protected newer schemas and other cases that
the tray cannot safely hold. Ambiguous roles disable this composition
change. No new schema or special published node is required.

Heading, paragraph, quote, list item and disclosure sample copy may add
`sectionSample: "true"`. A writer may edit the text or approve it explicitly.
The design stays saveable and previews in Studio. Publication checks report
the exact marked node; published work blocks export until review and a raw
content renderer does not emit the marked copy. Project-specific colors,
type and logo are never changed by comparing the library's original look.

### Portable content grid (additive schema 1)

A Group with `layout: "grid"` has canonical decimal string values
`gridColumns` and `gridRows` from 1 through 12. It contains exactly that
many ordinary child Groups, in row-major order, marked `gridCell: "true"`.
Each cell contains normal editable nodes. The grid is not a data table
or an ARIA interaction pattern in published content. Static HTML uses
CSS tracks and narrows them on smaller screens without changing document
order. WordPress and WooCommerce use editable Groups in a vertical stack,
omitting the track layout; Drupal shows the static grid. The
`container.grid` capability and the exact node report distinguish these.
The editor offers an undoable resize. It never truncates populated/styled
cells: the author can cancel or retain displaced cells nested in their
nearest remaining cell. Conversion to an ordinary Group layout removes
only grid markers/dimensions and keeps the nested authored content.

### Protected grid placement and nested column alignment (schemas 3 and 4)

Schema 3 adds `gridColumnSpan` and `gridRowSpan` to a marked grid cell.
The canonical bounds are 1–12; a span cannot leave the parent rectangle,
overlap another span, or cover authored/styled cells. Covered blank slots
stay in the document so positions and reading order remain stable.

Schema 4 adds the optional `gridFollowParentColumns: "true"` to a Grid.
Ordinary projects stay on their existing version; selecting this option
raises the stored project to schema 4 and unchecking it does not downgrade
the stored project. Older readers must reject an unknown newer schema
before writing. As with other protected data, a private editor tray is
omitted from public projection and does not alone require its schema in
that projection.

The option acts only on the single direct Grid inside an ordinary cell
spanning an equal number of desktop parent columns, at least two, and
without custom desktop inline box geometry. A moved or modified grid
keeps its opted-in state but uses its ordinary independent layout until
eligible again. Static HTML and canvas styling use CSS subgrid from the
desktop placement breakpoint. They keep the nested grid's normal tablet
and phone layout, row gap and document order. WordPress and WooCommerce
report editable stacked Groups instead of inherited tracks; Drupal
shows the static layout.

### Description lists (protected schema 7)

A `description-list` contains ordered `description-item` pairs. Each pair
has one plain `text` term and exactly one ordinary rich Paragraph for
its explanation. The optional layout is `stack` (default), `columns`, or
`table` (ruled rows, not a data table). Actual Static HTML and the
canvas render a semantic `dl` with `dt`/ `dd` ordered within each pair.
Phone layouts retain source order and place each definition immediately
after its own term. WordPress and WooCommerce retain native editable
Groups with separate term and description paragraphs instead; Drupal
shows the static list. A project using the new nodes upgrades
to protected schema 7; ordinary documents keep their current schema.

### Nested list nodes and indicators

Schema 5 supports the optional `itemMarker` on a List Item; the value is
one documented marker name from the parent List's fixed marker vocabulary.
An omitted property inherits the containing list marker. This override
only paints an ordinary unordered item's marker; ordered and inline lists
keep the selection dormant and never change numbering or separators.
The mark alone is decorative, not a declaration of status; meaningful
facts belong in the item's text. It does not alter links, text or nesting.
Static HTML and WordPress/WooCommerce keep the native List Item with the
single override class; Drupal shows the static list.
A project that has used the option stays on schema 5 when it is cleared.

Schema 9 protects the optional `menuDisplay: "resources"` preference on
a Menu node. Default Navigation keeps its existing orientation, overlay,
and submenu behavior. Resource links read the selected authored menu at
render/export time, retaining native link order, nested lists and known
icons, with the outside-site cue only for a distinct known declared
website origin. Unknown origin never gets an external cue. Unpublished
destinations are omitted without losing surviving linked descendants.
Switching back restores the saved navigation controls.

Static HTML and the Studio canvas carry the styling and keyboard cues.
WordPress/WooCommerce emit a plain editable native list snapshot; later
edits to destination navigation do not resync that list. Re-export from
Studio after changing the source menu. The same is true
in Drupal. File/folder and collection providers
are separate from this menu-only mode.

Schema 8 protects the optional `listSteps` preference on a List
(`circle`, `square`, `large`). It decorates an ordered sequence only;
the browser still owns the native counter and the design keeps authored
`start`, reversal, number style, words, links and nesting. A connector
joins adjacent direct steps and stops at the final direct step.
Short numbers use compact markers. Three-to-six character labels widen
when the list has room. Very long numbers, narrow lists with wide labels,
print, forced colors, and engines without the required CSS keep legible
native numbering instead of clipping it. Number style and author settings
remain saved. Balanced columns stay inactive while the single-track
step timeline is enabled. WordPress and
WooCommerce use native list blocks with the theme's decorative CSS;
Drupal shows the static list.

**Horizontal Step layout (protected schema 21).** On a List,
`stepLayout: "horizontal"` explicitly opts into a single row when there
is room: flat sequences of two to four compact step numbers need at
least 35rem of their own inline space, and five need 48rem. The existing
vertical sequence remains the default and the fallback for nested lists,
long step numbers, narrower containers, print, forced colors, and engines
without the required CSS. The preference is dormant without an active
ordered Step List style. It does not alter list order, nesting, link
content or native numbering. Static HTML and the canvas apply the same
rules; WordPress/WooCommerce retain native lists styled by the theme.
Drupal shows the static list. Saving the
preference protects the project at schema 21. Removing it does not
downgrade a saved project, and an earlier reader cannot open the upgraded
copy. Existing photo-only projects retain schema 20.



Schema 6 adds `featureList: "true"` on a List and optional `featureState`
(`included`, `excluded`, `partial`) on each List Item. A feature list
uses readable text in the authored page language in addition to a
decorative shape. The label is not part of stored author copy or the
editable canvas text; use the Availability control to change it.
Numbered and inline display make feature intent dormant but do not
remove it; ordinary item markers remain dormant while feature mode is
active. An undefined state adds no label, and does not imply included
or excluded. Exported WordPress/WooCommerce retain the status as text
inside a normal editable List Item; the native editor edits the label as
text, not a Studiora Availability control. Drupal shows the static list.



A List still contains only List Item children. A List Item may additionally
contain one or more List nodes, rendered after that item's own rich text and
inside its native `li`. The complete tree is capped at six List levels.
Indent/outdent move authored nodes rather than serializing a second copy of
their text; outdent keeps following nested siblings in reading order. The
canvas edits only the selected item's inline text, not its nested content.
Ordinary Tab navigation outside an active canvas writing session is unchanged.

Unordered Lists may choose one of the allowlisted native or fixed glyph
markers. Arrow and chevron follow the inline direction. Ordered Lists may
store a typed numbering style, start and reversal without a script;
unordered lists may retain numbering preferences without rendering them.
WordPress/WooCommerce use nested editable core List/List Item blocks,
including native numbering; Drupal shows the static list.

### Explicit download lists (schema 10; selected PDF uses schema 13)

The typed `download-list` node is a leaf and stores an ordered JSON array
string as `downloadSelection`. An absent or empty selection publishes
nothing. Each choice is a canonical flat key for the separate project's
`design/downloads` catalog; it is not an ordinary asset, URL, folder
selector, wildcard or path. This slice accepts PNG and JPEG images and
standard PDFs as downloads. Existing image selections still use schema 10;
a PDF selection opts in to schema 13. The stored version remains sticky
after a list is removed. Uploading a private PDF without selecting it does
not upgrade the design. Ordinary image/font/video assets still reject PDF.

Static export attaches only selections actually rendered on included
pages or used layout regions, and supplies native links to the emitted
files. A canvas only shows selected metadata, never a downloadable public
URL. Portable WordPress and WooCommerce content creates collision-safe
attachments for selections on published pages only, with native List
Items and their upload URLs. Draft-only entries, WordPress theme regions
and live previews do not install their selected files. Other adapters
report limitations separately. Metadata comes from the project file's
snapshot; it is not the publication timestamp or the archive member date,
and changes in an installed CMS do not update the Studiora project.

The storage boundary refuses links, verifies the captured file metadata,
checks each bounded selected file again before publication, and does not
make public a file merely because it was uploaded. PDF framing is checked
without parsing its streams or rendering it in Studio. This is a format
check, not sanitization. Archive entries keep the selected file's bytes.

### Visitor back-to-top appearance

`tokens.scrollToTop` continues to control the existing scriptless page link. With
schema 26, `tokens.scrollToTopStyle` may be omitted (the original filled circle),
`rounded-square`, or `outline`. Disabling the control may retain a chosen style;
neither HTML nor WordPress emits the button while it is off. Older writers reject
schema 26 rather than silently discarding the authored style. Static HTML and
WordPress use the same palette-based presets. So does Drupal.
