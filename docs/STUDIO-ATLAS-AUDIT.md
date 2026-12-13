# Studio against the atlas, screen by screen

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
Audited 2026-12-13 against commit a434118.

| # | Screen | Atlas | Studiora | Verdict |
|---|---|---|---|---|
| 01 | Welcome | Pick your CMS as tiles, Open | New project: kind, name, home CMS (WordPress usable, others with their milestone), starter, folder; project list with recents | Better |
| 02 | Start from scratch | Sample templates or a blank layout | Starter gallery, blank included (R14) | Same |
| 03 | General | Templates, Scheme, Layout, Sidebars, CMS, Add/Edit Page, Add/Edit Page Template, CSS, JavaScript, PHP, Website Typography, Favicons, Theme Thumbnail, Website Preferences | Site colours, fonts, font sizes, content width, spacing scale, element defaults; pages in Content; templates and parts in Content › Structure; sidebars in Sidebar | Gap: custom CSS and JavaScript, favicon, theme thumbnail, website settings (title, tagline, language, text direction) [R15]. PHP not offered: it is code for one CMS (a plugin project) |
| 04 | Body | Background, Texture, Effects, Fixed/Scroll, Add Video, Scroll Up | Colour, image, text colour, scroll to top | Gap: texture, gradient, fixed background, video background [R16] |
| 05 | Container | Background, Layout, Width, Border, Margin, Texture, Effects, Shadow | Select, content width, background, height, width, padding, margin, border, corners, shadow | Gap: texture, gradient [R16] |
| 06 | Header | Presets, Header Position, Background, Layout, Texture, Effects, Image, Text Areas, Video, Title, Slogan, Logo, Social Icons | Select, background, layout, border, corners, shadow, logo, site title, tagline, social icons, sticky header, presets | Gap: position over the slideshow, foreground image, text areas, video [R16, R17]; texture and gradient [R16] |
| 07 | Slideshow | Slide Show add/remove/reorder, Position, Transition, Button, Pagination, Background, Layout, Effects, Image, Text Areas, Logo, Video | Slideshow, background, layout, effects, transition, timing, arrows and dots | Gap: slideshow position, foreground image, text areas, logo, video [R17] |
| 08 | Menu | Presets, Edit Menu, Menu Position, Background, Layout, Effects, Logo, Image, Text Areas, Menu Button (background, border, typography), Hamburger, Open On, Layout (mega, vertical), Submenu container and item | Select, menu items, background, layout, effects, orientation, overlay on phones, submenus, item styles | Gap: presets, menu position, logo, image, text areas, open on hover or click, mega menu [R17, R19] |
| 09 | Sidebar | Layout, Background, Border, Margin, Width, Padding, Texture, Effects, Shadow, 100% Height, Equal To Content | Add sidebar, background, layout, effects, left, right, width | Gap: full height or equal to content [R16]; texture and gradient [R16] |
| 10 | Content | Page Title (heading, typography), Main, Row and Cell (background, border, margin, padding, shadow, columns, width) | Pages, page settings, templates and parts, page title, template, columns, group, rows and cells; box styles on any selection | Same (Format box styles cover rows and cells) |
| 11 | Footer | Presets, Layout, Background, Layout, Texture, Effects, Image, Text Areas, Footer Row, Footer Cell, Copyright, Designed By text and link, Social Icons, Typography | Select, background, layout, effects, copyright, footer columns, presets | Gap: credit text and link, social icons, typography, image, text areas [R17]; texture and gradient [R16] |
| 12 | Widget areas | Add Row, columns, background, border, shadow, Add Cell, Widget Areas, Draw Position | Widget area, select area; box styles on rows and cells | Gap: area rows and cells as one control, draw position [R19] |
| 13 | Elements | Styles of Button, Input, Pagination, Breadcrumb, Block Quote, Label, Alert, Badges, Line, Headings, Paragraph, Lists, Links, Table, Check Box, Radio Button | Inserts heading, paragraph, button, image, video, images, spacer, group, columns, list, quote, separator, icon, table; defaults for buttons, links, headings in General | Gap: element styles for quote, line, paragraph, lists, table, form fields [R18]. Pagination, breadcrumb, alert, badge and label wait for those elements [R19] |
| 14 | Content editor | Font, size, grow/shrink, highlight, style, underline, strike, sub/superscript, colour, lists, indent, align, line height, image, video, button, contact form, hyperlink, table rows and columns | Editor tab: bold, italic, link, code, line break; Format: arrange, box, per device | Gap: underline, strike, sub/superscript, text colour, alignment, table rows and columns [R18]; contact form [R19] |
| 15 | Modules | Module container, header and content styles | Widget areas are placeholders filled in the CMS | Gap: widget box styles [R19] |
| 16 | Vertical menu | Sidebar menu with its own button and submenu styles | Menu orientation vertical | Gap: a menu in the sidebar with its own styles [R19] |
| 17 | Widgets | Container, header, content properties; sidebar blocks | As 15 | Gap [R19] |
| 18 | File menu | New, Open, Save, Save As, Export, Preview, Preview RTL, Settings, Help, About; Recent Documents; Exit | File drop-down: New, Open, Save, Export…, Live preview, Find a command, Project info, Preferences; recent projects; Close project | Better (live site, command finder). Gap: Preview RTL [R15 text direction], Help and About [R20] |
| 19 | Website typography | Dialog: fonts for body, headings, menu | General › Fonts and Font sizes in the inspector | Same |
| 20 | Contact options | Theme options page in WordPress admin | None | Not offered: options live in the design, so every CMS gets them; the companion plugin handles content |
| 21 | Devices | Desktop, Tablet, Mobile | Same, plus per-device box styles, rulers and guides | Better |
| 22 | Slideshow transitions | Transition per slide, apply on all slides | Transition and timing for the slideshow | Same |
| 23 | Menu layout | Mega, vertical, hamburger | Orientation, overlay on phones | Gap: mega menu [R19] |
| 24 | Content layout | Post metadata, article title, featured post, columns, content | Pages and templates | Gap: post and archive styling [R19] |
| 25 | Module position | Position bars, cells, draw position | Widget areas | Gap: as 12 [R19] |
| 26 | Export dialog | Folder or Zip, right-to-left, WooCommerce, folder name, path | Export as…: any CMS, what the CMS leaves out, zip into the project's exports | Better (many CMSs, compatibility report). Gap: export to a folder and choice of place [R20]; right-to-left [R15]; WooCommerce waits for M7 |
| 27 | Application preferences | Language, export information dialog, hardware acceleration, edition, web-safe or system fonts, font service | Preferences listed, unavailable | Gap: preferences dialog (language, show export report, autosave delay, ruler default, font sources) [R20] |

## Progress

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
