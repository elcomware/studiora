# Studio against the atlas, screen by screen

> A list of features. The tab layout of the atlas is no longer the goal
> ([ADR 0016](adr/0016-tool-led-ribbon.md)).

The reference is the TemplateToaster atlas in `docs/reference/` (git-ignored),
screens 01–27. Each row says what the screen shows, what Studiora has, and a
verdict:

- **Same**: the feature exists and works.
- **Better**: Studiora does it and more (one design for every CMS, undo, a
  live site, honest export reports).
- **Gap**: the feature is missing. The wave that brings it is in brackets
  (see [STUDIO-RIBBON](STUDIO-RIBBON.md)).
- **Not offered**: a deliberate difference, with the reason.

M1 is not claimed done while a row says Gap with no wave assigned.
Audited 2026-12-13 against commit a434118; screens 28–43 added at
b835642.

| # | Screen | Atlas | Studiora | Verdict |
|---|---|---|---|---|
| 01 | Welcome | Pick your CMS as tiles, Open | New project: kind, name, home CMS (WordPress usable, others with their milestone), starter, folder; project list with recents | Better |
| 02 | Start from scratch | Sample templates or a blank layout | Starter gallery, blank included (R14) | Same |
| 03 | General | Templates, Scheme, Layout, Sidebars, CMS, Add/Edit Page, Add/Edit Page Template, CSS, JavaScript, PHP, Website Typography, Favicons, Theme Thumbnail, Website Preferences | Site colours, fonts, font sizes, content width, spacing scale, element defaults; pages in Content; templates and parts in Content › Structure; sidebars in Sidebar | Same. Built (R15): General › Website settings (language, text direction), Favicon, Theme thumbnail, CSS, JavaScript. PHP not offered: it is code for one CMS (a plugin project) |
| 04 | Body | Background, Texture, Effects, Fixed/Scroll, Add Video, Scroll Up | Colour, image, text colour, scroll to top | Same. Built (R16): texture, gradient, fixed background and video background on Body |
| 05 | Container | Background, Layout, Width, Border, Margin, Texture, Effects, Shadow | Select, content width, background, height, width, padding, margin, border, corners, shadow | Same. Built (R16): texture and gradient on Container |
| 06 | Header | Presets, Header Position, Background, Layout, Texture, Effects, Image, Text Areas, Video, Title, Slogan, Logo, Social Icons | Select, background, layout, border, corners, shadow, logo, site title, tagline, social icons, sticky header, presets | Same. Built: Over the slideshow, background video, texture and gradient (R16); foreground image, text areas and video (Header › Add, R17) |
| 07 | Slideshow | Slide Show add/remove/reorder, Position, Transition, Button, Pagination, Background, Layout, Effects, Image, Text Areas, Logo, Video | Slideshow, background, layout, effects, transition, timing, arrows and dots | Same. Built (R17): Slideshow › Position (top of the page, or in the header on every page); Add image, text area, logo and video |
| 08 | Menu | Presets, Edit Menu, Menu Position, Background, Layout, Effects, Logo, Image, Text Areas, Menu Button (background, border, typography), Hamburger, Open On, Layout (mega, vertical), Submenu container and item | Select, menu items, background, layout, effects, orientation, overlay on phones, submenus, item styles | Built (R19): Menu › Mega menu; both targets preserve its nested links. Built (R17): Menu › Presets (Plain, Capitals, Bar, Outline), Position (the header presets place the menu), Submenus open on hover or click, Add logo, image and text area |
| 09 | Sidebar | Layout, Background, Border, Margin, Width, Padding, Texture, Effects, Shadow, 100% Height, Equal To Content | Add sidebar, background, layout, effects, left, right, width | Same. Built (R16): Full height; texture and gradient |
| 10 | Content | Page Title (heading, typography), Main, Row and Cell (background, border, margin, padding, shadow, columns, width) | Pages, page settings, templates and parts, page title, template, columns, group, rows and cells; box styles on any selection | Same (Format box styles cover rows and cells) |
| 11 | Footer | Presets, Layout, Background, Layout, Texture, Effects, Image, Text Areas, Footer Row, Footer Cell, Copyright, Designed By text and link, Social Icons, Typography | Select, background, layout, effects, copyright, footer columns, presets, social icons, credit text and link; Footer › Add image, text area, video | Same. Built: texture and gradient (R16); Footer › Typography (font, size, text colour, weight for the whole footer; the header has the same) (R17) |
| 12 | Widget areas | Add Row, columns, background, border, shadow, Add Cell, Widget Areas, Draw Position | Widget area, select area; box styles on rows and cells | Same. Built (R19): Widget areas › Row of areas (2, 3 or 4 cells, each its own area) and Add in (header, sidebar, footer) for the position |
| 13 | Elements | Styles of Button, Input, Pagination, Breadcrumb, Block Quote, Label, Alert, Badges, Line, Headings, Paragraph, Lists, Links, Table, Check Box, Radio Button | Inserts heading, paragraph, button, image, video, images, spacer, group, columns, list, quote, separator, icon, table; defaults for buttons, links, headings in General | Built (R18, S6b): Elements › Text and tables sets paragraphs, quotes, lines, lists, tables and table headers. The contact form has labelled name, email and message fields; standalone field elements are not built; pagination and breadcrumb styles are in Elements › Posts and widgets (R19); alert, badge and label have no element yet |
| 14 | Content editor | Font, size, grow/shrink, highlight, style, underline, strike, sub/superscript, colour, lists, indent, align, line height, image, video, button, contact form, hyperlink, table rows and columns | Editor tab: bold, italic, link, code, line break; Paragraph: align left, centre, right; Font: size, colour, weight, line height, case; contextual Table tab: rows and columns above, below, left, right, remove; Format: arrange, box, per device | Contact form: Elements › Contact form. Built (R18, S6a): Editor › Text effects: underline, strike, highlight, subscript, superscript, colour of words |
| 15 | Modules | Module container, header and content styles | Widget areas are editable template parts | Built (R19): Elements › Posts and widgets sets widget containers and titles |
| 16 | Vertical menu | Sidebar menu with its own button and submenu styles | Menu orientation vertical | Same. Built (R19): Sidebar › Add menu (vertical, never collapsed) and Menu style (its own box styles) |
| 17 | Widgets | Container, header, content properties; sidebar blocks | As 15 | Built (R19): widget and widget title defaults |
| 18 | File menu | New, Open, Save, Save As, Export, Preview, Preview RTL, Settings, Help, About; Recent Documents; Exit | File drop-down: New, Open, Save, Export…, Live preview, Find a command, History, Project info, Preferences, Help, About; recent projects; Close project; right to left on the bottom bar | Better (live site, command finder, design history). Same otherwise |
| 19 | Website typography | Dialog: fonts for body, headings, menu | General › Fonts and Font sizes in the inspector | Same |
| 20 | Contact options | Theme options page in WordPress admin | Settings › Studiora Contact sets delivery and a recipient when the optional contact plugin is installed | Verified; the local preview companion is not needed for delivery. |
| 21 | Devices | Desktop, Tablet, Mobile | Same, plus per-device box styles, rulers and guides | Better |
| 22 | Slideshow transitions | Transition per slide, apply on all slides | Transition and timing for the slideshow | Same |
| 23 | Menu layout | Mega, vertical, hamburger | Orientation, overlay on phones and mega panels | Built (R19): Menu › Mega menu |
| 24 | Content layout | Post metadata, article title, featured post, columns, content | Post templates and sample archive and single pages | Built (R19): Content › Posts, Post list and Post fields |
| 25 | Module position | Position bars, cells, draw position | Widget areas | Same as 12: Row of areas and Add in |
| 26 | Export dialog | Folder or Zip, right-to-left, WooCommerce, folder name, path | Export as…: any CMS, what the CMS leaves out, zip or folder, into the project's exports or a chosen folder, never over an existing one | Right to left comes from Website settings. [WooCommerce theme export](WOOCOMMERCE-EXPORT.md) includes editable layout shells and native product fields. The store is configured in WooCommerce. |
| 27 | Application preferences | Language, export information dialog, hardware acceleration, edition, web-safe or system fonts, font service | Preferences dialog: autosave delay, rulers and guides, reopen last project, ask before deleting a page | Local WOFF2 font import, preview and bundled exports are [verified](https://github.com/elcomware/studiora/pull/5). [English/French interface selection](https://github.com/elcomware/studiora/pull/6) is local to this computer. External font service, acceleration and other preferences are not included. |

## Screens 28–43

Screens 29–36 are TemplateToaster's theme options inside WordPress after
install; Studiora keeps such options in the design, so every CMS gets
them, and the question is whether the design can express each one.
Screens 37–43 are v8 desktop features.

| # | Screen | Atlas | Studiora | Verdict |
|---|---|---|---|---|
| 28 | Preview RTL | Preview the theme right to left | Right to left switch on the bottom bar shows the canvas right to left without changing the design; text direction in website settings (S5) | Same |
| 29 | Header identity | Show or hide title and slogan, their sizes, heading tag of the title | Site title and tagline elements with style properties; the site title's heading level (none, 1, 2, 3) in its inspector | Same |
| 30 | Post and content | Featured posts, columns, breadcrumbs on pages and posts, prefix and separator | Native post templates and configurable breadcrumbs | Built (R19): Content › Posts and Breadcrumbs |
| 31 | Footer settings | Footer texts, credit, social links | Copyright, credit, social icons, columns (R17) | Same |
| 32 | Colours | Credit colour, block heading colour, post title and hover colours | Element defaults for links, buttons, headings, menus | Built: element defaults for headings and post title and hover colours (R18, R19) |
| 33 | Map | Map type, latitude, longitude, size, marker | None | Built (R21, S6b): Elements › Map, an OpenStreetMap placeholder that loads nothing until the visitor agrees; lat, lng, zoom, label, height |
| 34 | Contact | Contact form fields, required, captcha keys, messages, admin email | Native WordPress contact delivery with explicit opt-in, validation and an optional privacy link | [Verified](https://github.com/elcomware/studiora/pull/7). Preview never sends. CAPTCHA keys, custom fields and a stored inbox are not included. |
| 35 | SEO | SEO mode, home, general, web and social, sitemap, advanced | Per-page search title and description, social image and metadata, indexing controls and sitemaps | [Verified in static output and stock WordPress](https://github.com/elcomware/studiora/pull/4). |
| 36 | Backup and recovery | FTP backup and restore | Every save keeps one revision; undo in the session | Built (R22): File › History keeps named versions in `.studiora/history/`, restores one (keeping the replaced design first), compares one with the current design, and deletes one. FTP not offered: export and the CMS's own backups cover it |
| 37 | Drupal editing | Same Studio, Drupal target | [Theme export for Drupal 11](DRUPAL-EXPORT.md) from a site or theme project | Verified theme export (M8); Drupal live editing and content import are not part of this target. |
| 38 | Single-page website | Convert to one page; Bootstrap version | Pages and menus | Built (R21, S6b): Format › Anchor on any element; Menu items offer "Section: #anchor" links. Bootstrap version not offered: Studiora writes its own CSS |
| 39 | Custom video | YouTube URL or local file, show controls, keep aspect ratio, width, height, margins | Video element: file or URL, poster, controls; box styles | Built (R21, S6b): Elements › YouTube or Vimeo, loaded only on consent; video and embed Shape (16:9, 4:3, 1:1, 9:16) |
| 40 | Copy a section | Clone row | Format › Duplicate on any element | Built (R23): Format › Duplicate, and Copy and Paste (Ctrl+C, Ctrl+V) between pages and projects |
| 41 | Clone text area | Position (left, top), width, height, angle, alignment, entrance effects and easing, sticky on all slides, copy | Flow layout with box styles, duplicate, per device | Better for responsive pages (no fixed positions). Built (R18, S6b): Format › Rotate and Entrance (fade, rise, zoom, slides, delay), only for visitors who allow motion |
| 42 | Import content | Choose pages, menus, footer to import on theme activation | Portable WXR and media; the theme stays separate (ADR 0005) | Built (M3): stock import of pages, nested menus and media, preserving draft state. No automatic site changes on theme activation. |
| 43 | Bookmark | Save a section to a library, insert it later | Built (R23): Format › Save to library…; Elements › Library… inserts a saved section in any project, with the images and videos it uses |

## Progress

- **2026-12-14, M4/M6/M7/M8 handoff.** Static and optional WordPress
  multilingual content, WordPress contact delivery, WooCommerce and
  Drupal theme exports, and the real native Linux preview are verified.
  See [STATUS](STATUS.md) for exact evidence and limitations.

- **2026-12-14, S7 and M3 merged.** The five hosted gates passed for X7,
  Studio's post and menu controls, and the content bundle. See [STATUS](STATUS.md)
  for exact runs. This checkpoint preceded the native desktop verification above.

- **2026-12-13, S6b switched on.** Codex's X6 merged (both targets compile
  S6b); Studio's S6b commands are on with e2e steps: map and YouTube
  placeholders with no third-party request, rotate, entrance, anchors and
  section links in menus, text and table defaults. Rows 13, 33, 38, 39
  and 41 updated. The chrome uses the brand quietly (Cobalt FILE tab and
  primary buttons, slate neutrals) with the monochrome mark and lockup.

- **2026-12-13, S7 Studio built, switched off (branch `claude/s7-ui`).**
  Content › Posts (Post templates, Posts page, One post; Post list,
  Pagination, Breadcrumbs; Post fields: title, date, author, categories,
  excerpt, featured image, read more), Menu › Mega menu, Header › Add ›
  Breadcrumbs, Elements › Posts and widgets. The canvas shows post
  templates with the contract's sample posts (`_posts/`). Unit-tested;
  rows 08, 15, 17, 23, 24, 30 and 32 stay Gap until Codex's X7 compiles
  S7 and `ready.s7` is switched on with e2e steps.

- **2026-12-13, brand and the "?" button.** The chrome takes the Studiora
  brand palette (docs/studiora_brand_assets/brand_profile): Electric Blue for
  interaction, Cobalt Indigo for the FILE tab, a brand-gradient strip over the
  tab row, Sunset Orange on the active tab. The app icon, favicon, title-bar
  mark, project-list mark and About pane use the brand icon; the atlas shapes,
  sizes and fonts stay. The atlas "?" at the end of the tab row opens
  File › Help. Checked in the real browser (e2e pins the cobalt FILE tab and
  the "?" → Help flow; look capture reviewed).

- **2026-12-13, R17 built.** Header, Slideshow, Menu and Footer tabs have an
  Add group: Image, Text area and Video (and Logo on Slideshow and Menu),
  placed next to the selection inside the region or at the end of the
  region (the selected or first slide; after the menu). Footer › Content
  adds Social icons and a Credit line with a link. Checked in
  `verify:e2e`. Rows 06, 07, 08 and 11 keep only their R16 and R19 gaps.
- **2026-12-13, File menu (row 18).** File drops down from the tab as in
  the atlas, not a full-window panel; search, live preview and export left
  the ribbon. Checked in `verify:e2e`; `verify:server` drives it.
- **2026-12-13, R20 built.** Export saves a zip or a folder, into the
  project's exports folder or a chosen one, never over anything there (row
  26: only right-to-left, with S5, and WooCommerce, M7, remain).
  Preferences is a dialog: autosave delay, rulers and guides for new
  projects, reopen the last project at start, ask before deleting a page
  (row 27: interface language waits for M4). File › Help lists the
  shortcuts and how Studio works; File › About Studiora gives the version
  (row 18: Preview RTL waits for S5). Checked in `verify:e2e`.
- **2026-12-13, S5 schema landed** (`45be039`, contract §2.5): website
  settings and region depth. Codex compiles it (X5); Studio switches on
  R15 and R16 after that.
- **2026-12-13, R22 design history (row 36).** File › History keeps a named
  version of the saved design in `.studiora/history/`, restores it (the
  design it replaces is kept as "Before restoring …", so a restore can be
  undone) and deletes one. Unit tests in the application and desktop layers;
  `verify:e2e` keeps, restores and deletes in a real browser. Comparing two
  versions is still to do.
- **2026-12-13, R23 library (rows 40 and 43).** Format › Save to library…
  keeps the selected element, with the files it uses, in the app folder;
  Elements › Library… inserts it in any project (a file with the same name
  but other bytes comes in under a new name, and the library's files are
  checked as uploads are) or deletes it. Unit tests in the domain,
  application and desktop layers; `verify:e2e` saves, inserts, undoes and
  deletes in a real browser.
- **2026-12-13, R17 menu presets and position (row 08).** Menu › Presets
  sets the look of the whole menu as its element defaults, so every target
  draws it; Position opens the header presets, which place the menu.
  Checked in `verify:e2e` (Bar changes the canvas menu, Plain restores it).
- **2026-12-13, R17 slideshow position (row 07).** Slideshow › Position
  moves the slideshow to the top of the page or into the header part, below
  its row, so every page shows it. Checked in `verify:e2e`.
- **2026-12-13, R17 typography on the Header and Footer tabs (row 11).**
  Font, size, text colour and weight for the whole region, inherited by its
  elements. Checked in `verify:e2e` (the copyright follows the footer's
  weight). A run under heavy machine load took 435 s against the 420 s
  budget; the same spec takes about 150 s on a quiet machine.
- **2026-12-13, S5 switched on in Studio (R15, R16; rows 03–06, 09, 11,
  26).** Codex's X5 compiles website settings and region depth in the
  canvas, static HTML and WordPress (merged `f54ddcb`; fidelity, static and
  stock WordPress gates passed on X5). `ready.regionDepth` and
  `ready.siteSettings` are on. A background video is offered only on
  containers and the page body, for all sizes, as the schema allows. ICO
  favicons and OGV videos can be uploaded, and the favicon and thumbnail
  count as uses of their files. `verify:e2e` checks custom CSS and the
  language on the canvas, a page texture and the header over the
  slideshow; no ribbon command is unavailable any more.
- **2026-12-13, S6a rich text (row 14).** Underline, strike, highlight,
  subscript, superscript and the colour of words (a site colour), in the
  rich-text subset (contract §2.6). Both targets write them through
  `design.InlineHTML`, so no target change was needed. Unit tests in the
  domain; `verify:e2e` underlines and colours words and sees them on the
  canvas.
- **2026-12-13, R19 sidebar menu and rows of areas (rows 12, 16, 25).**
  Sidebar › Add menu puts a vertical menu in the sidebar, styled on its
  own; Widget areas › Row of areas adds 2–4 cells, each a widget area with
  a unique name, and Add in places an area in the header, sidebar or
  footer. Existing schema only. Checked in `verify:e2e`.
- **2026-12-13, S6b and S7 schemas written (rows 13, 15, 17, 23, 24, 30,
  32, 33, 38, 39, 41).** Contracts §2.7 and §2.8 and ADR 0015 (posts in
  the design) are on branches `claude/s6b` and `claude/s7`, with domain
  tests and Studio mirrors switched off (`ready.s6b`, `ready.s7`). Codex
  compiles them as X6 and X7; Studio's commands for them come with each
  switch, with e2e steps. These rows stay Gap until then.
- **2026-12-13, R22 compare, and a lost-click fix.** File › History ›
  Compare lists what changed since a version (pages, parts, templates,
  menus, site styles and settings; `design.Diff`, unit-tested). The canvas
  now wires clicks as soon as a page is parsed rather than at `load`: a
  click on a page that was visible but still loading images was lost (and
  a link could be followed). That was the cause of the e2e timeouts put
  down to machine load earlier: one click waited 273 s for a selection
  that never came. Three runs in a row then passed in about 170 s.
