# Status

_2026-12-14 handoff: S7 authoring, WordPress content import, SEO and social
metadata, local fonts, English/French Studio, contact delivery, WooCommerce,
Drupal export and authored site languages have verification. Native Linux has
separate editing and live-preview evidence. See [HANDOFF](HANDOFF.md) and
[the roadmap](ROADMAP.md) for what remains outside this handoff._

## Drupal export (25 December 2026)

A website now exports as a theme and a content module, instead of a theme
only. [DRUPAL-EXPORT](DRUPAL-EXPORT.md) says what becomes what.

- On a fresh stock Drupal 11.5.1, every element of all seven built-in starters
  had the same position, size, colours and font as in the static export, at
  1366 and 390 px. A site with one of each element differed only where Drupal
  shows its own contact form and leaves the current page out of the home
  page's breadcrumbs.
- Opening and saving all pages and shared parts of the Harlow & Reed starter
  in Drupal's own editor left all 16 comparisons the same.
- `tests/drupal` installs an export on a disposable Drupal, reads every page,
  imports again, checks that edits made in Drupal are kept, replaces them on
  request, uninstalls the module and checks that the site stays. Passed
  locally on 11.4.15, 11.5.1 and 12.0.1; the workflow runs all three.
- Looks were not compared on 11.4 and 12.0, nor in other browsers than
  Chromium. Not tried on a hosting provider or a large site.

## The window never stays empty (26 December 2026)

Clicking a link that was open for writing on the canvas could blank the whole
window, which then could not be closed. Why and how it is prevented:
[ADR 0027](adr/0027-the-app-never-goes-blank.md).

- Seen in the real Linux window (WebKitGTK 2.52) on a private starter: the third
  click on a menu link replaced the page on the canvas, and with pictures delayed
  on purpose
  the window went blank. After the change, left, middle, Ctrl, Shift and Alt
  clicks load nothing, and WebKit's own "Open Link" brings the canvas back.
- In the same window a fault set off on purpose kept an unsaved edit, offered it
  on reopening, and closed at once. With WebKit's page process killed the
  window closed after 15 seconds.
- `close_smoke.py --canvas-link` repeats the clicks in the real window, and
  `app-stays.spec.ts` covers the rest in Chromium. Both fail on the code before.
- Not tried on Windows, whose web view reports these clicks to the editor.

## Menus that open on a click (26 December 2026)

- The words of a submenu under a dark header take the page's text colour. On
  the canvas and in the static export they were as light as their background.
- With `submenu: click`, one submenu is open at a time, and the label's own
  page stays reachable inside, now in WordPress too. On the canvas these
  submenus open on hover, because a click selects there.
- Submenus start at their item in right-to-left pages.
- A sticky header with Mega panels under it stays in view in the static export
  again, and a link to a section stops below a sticky header.
- Seen in Chromium at 1366, 820 and 390 px, left to right and right to left,
  in the WordPress live preview and the static export. Drupal, a real phone,
  Safari and Firefox were not tried.

## Headings that grow with the window (26 December 2026)

A text size can be a share of the window (`vw`) and now have a largest size
beside it (`maxFontSize`, "Largest size" in the inspector), so a large heading
fits beside a picture on a small laptop and stops growing on a wide screen.
Checked in the static export at 390 to 1920 px in Chromium; the same style
rules are written for WordPress and Drupal and were not looked at there.

## Lighter and more reliable live preview (26 December 2026)

Why and how: [ADR 0026](adr/0026-light-live-preview.md). Measured with a
starter of 15 pages on Linux, 4 cores, Node.js 24; one run of each, so these
are indications:

| | Before | Now |
|---|---|---|
| Start of an existing project | 15 s | 10 s |
| Memory of the preview, 4 cores | 1.1 to 1.2 GB | 0.75 GB |
| Memory with six workers, the default from 7 cores | 1.9 GB | 0.75 GB |
| Preview left behind when Studiora is killed | yes, about 1 GB | no |
| Twelve pages asked for at the same moment | 4 s | 6 s |

- A download that stays silent, breaks off halfway, brings another file or is
  refused: `core_test.go`, against a local server.
- Starts with the network cut off once WordPress and the CLI are there: done
  once by hand in a network namespace.
- Pages and the dashboard loaded as fast in Chromium with two workers as with
  three. Eight visitors writing at once left the database whole.
- `TestLivePreviewStartsAgain` starts the same project three times. It passed on
  Linux and, in the installed-alpha workflow, on Windows Server 2025 (22 s,
  then 13 s and 12 s) and macOS 15.
- Not run: the Docker engine, and a computer with little memory.

## Drupal live preview and home CMS (26 December 2026)

- `tests/live` creates a Drupal project from a starter and runs it in the
  Drupal 11.5.1 downloaded from drupal.org: pages, a renamed site, an added
  and a removed page, a changed main language with a translation, the
  administration signed in, and a restart. A theme project shows its example
  pages. Passed on Linux with Node.js 24: about 28 s for a new site, 5 s for a
  saved change, 5 s for a later start.
- Done once by hand in Chromium in the browser shell: a new Drupal project
  from the Restaurant starter, its first live preview and Drupal's list of
  pages.
- The same test opens the dashboard button's address, and finds the theme's
  picture under Appearance, the module's author under Extend and its Help page.
- It also passed on GitHub's macOS 15 and Windows Server 2025 machines, where
  each pull request that changes the preview engine runs it again.
- Not run: the Docker engine with Drupal, a person's own Windows computer, and
  the native window.

## Shortcut rails and headers that stay (26 December 2026)

- A menu can be drawn as **shortcut rows** or **tiles**, an expandable section
  can carry an icon, and an element can appear only after the visitor scrolls
  ([contracts](contracts/README.md)). Together they make the shortcut boxes
  that float at the side of a page. The back-to-top button also waits for
  scrolling and stays under an open menu.
- A header that stays in view no longer leaves a gap above the page in
  WordPress when the design asks for none.
- Looked at in Chromium at 1366 and 390 px in live previews of five sites, one
  also in Arabic: closed, open, after scrolling, and under open menus.
- Firefox has no scroll timelines switched on by default, so there the
  elements show at once. Not tried there, in Safari or on a real phone.

## Menus in the WordPress preview (26 December 2026)

- Mega panels have a heading area, small group titles, ruled links with
  indented icons and a tinted captioned picture, the same in the static
  export. A panel as wide as the page starts and ends where the header's
  content does.
- On phones every exported WordPress menu now has page margins, full-width
  rows and rules; WordPress itself leaves the links loose at the screen's
  edge. Mega panels fold there, one open at a time, with a small script that
  is part of the theme. No plugin is needed. Without the script everything is
  open.
- The language switcher keeps its text style in WordPress, names the main
  language ("English", not "en") and can show codes instead.
- The live preview no longer shows WordPress's own toolbar over the site. An
  exported theme is not concerned.
- Looked at in Chromium at 1366 and 390 px in real live previews of five
  Mega-menu sites outside this repository, one of them also in French and
  Arabic, and of the Business and Restaurant starters. 159 pages opened at
  both widths without a missing picture, a script error or sideways scrolling.
  The Tab key stays in the open phone menu and Escape closes it.
- `tests/fidelity` lost its only accepted difference, WordPress's toolbar.
- Not tried: a screen reader, Safari, Firefox and a real phone.

## One page in several languages (25 December 2026)

A page can hold its words in a second language, so its design exists once
([ADR 0021](adr/0021-languages-on-the-page.md), schema 29).

- **Website settings, Language** adds a language on the same page or, as before,
  on separate pages. The code fills in the name and the reading direction.
- A **language bar** above the page switches what the page shows, header, menu
  and footer included. It counts what is left, goes to the next text and says
  whether visitors see the language. Arabic and other languages that read the
  other way are mirrored.
- **Writing on the page** writes the language shown. Missing texts have a dotted
  line and show the original; texts whose original changed have a wavy line. The
  inspector shows the words of the selected element or menu in both languages,
  and Page settings the title, address and search words.
- **Static HTML** gets a folder per language and **WordPress** a page per
  language. The language switcher now links those pages without Polylang, also
  in the live preview. **Drupal** gets a translation of the page.
- The editor offers two languages on a page. A project with more opens, saves and
  exports whole. Not there yet: a font per language, elements shown in one
  language only, joining separate page copies into one.
- Checked by `internal/domain/design/translations_test.go`,
  `internal/application/studio/translations_test.go` (canvas, static HTML and
  WordPress content) and `frontend/e2e/page-languages.spec.ts` (Chromium).

## Authoring controls (24 December 2026)

Closes gaps found while rebuilding real sites, and the export faults behind
them. The contract is schema 28 in [the contracts](contracts/README.md).

- **Photos** resize on the canvas with the mouse or arrow keys, one screen size
  at a time, and stop at the space they have. They also take a shape, a fit and
  the part to keep in view.
- **Colours** in style controls and the palette can be see-through. Gradients
  take a middle colour, colour positions, any angle and a round shape.
- **Slideshows** have a "1 / 4" counter, six more indicator positions, light
  navigation, see-through or coloured arrows and an option to stop at the ends.
  **Galleries** have a column count. **Buttons** can open a section of another
  page.
- **Menus** can mark the current page and an open submenu, arrow included, with a
  line, bold words or a colour. The same made-up menu matched in static HTML and
  WordPress for the hover, click and Mega kinds.
- **Mega panels** can hold a heading, an introduction and an overview link, named
  groups, a line under each link and a captioned picture that opens a page, and
  can dim the page behind them. A click elsewhere closes the panel, so two never
  overlap. A page outside the menu can name the page it belongs to. Panels can
  open under the whole header, or span it.
- **Columns** can make their cards one height, and each **border** edge takes its
  own width. The same file uploaded twice is stored once.
- **Slideshows** can show up to six slides at once, per screen size, with the
  arrows above them and as words. **Background pictures** take a width of their
  own, once or repeated, and a distance from an edge. **Tables** can head rows.
- **Cards** in a group can carry labels, and visitors filter them with one button
  per label. Without JavaScript every card stays visible.
- **Buttons** can download a project file, or open it in a new tab. A **download
  list** takes words of its own per file, hides size or date, and has no
  bullets. Both matched in static HTML and a fresh WordPress, where the file is
  imported to the Media Library.
- **Lines** of a heading can be balanced. Menu items share one middle line, and
  see-through "Previous" and "Next" keep their text size.
- **Pasting** never repeats an anchor on a page, and "Paste after" puts a copy
  beside the selected section. An anchor in use stays in its field, so the page
  keeps drawing. Words in a header or footer keep the Editor tab.
- **Tables** take a line colour, and lines between rows only. An **expandable
  section** can open from a button, with a thin arrow, plus or play sign.
  WordPress no longer thickens the line under a table header, and draws its
  caption as static HTML does; a caption can sit above, left or right. Files
  that share a name but not a type, a film and its poster, both import.
- A **choice** (Elements) asks a question with two or more options, such as
  One-off or Monthly: joined or separate buttons, or a list with round marks.
  A button can send what visitors picked to the page it opens, in the link's
  address, and a choice on that page starts from it. This is not a payment or a
  form: nothing is stored or sent elsewhere. Every style matched within a pixel
  in static HTML and a fresh WordPress at 1300 and 390 px, in both directions.
- A **form** (Elements) holds questions of the author's own: one or several
  lines of text, email, phone, number, date, a box to tick, or a choice, mixed
  with any other content. In WordPress the free Studiora Contact plugin draws
  the fields and emails the answers; nothing is stored, and without the plugin
  visitors read a note. On a static site, sending opens the visitor's own email
  app with the answers filled in. Fields matched within a pixel in static HTML
  and a fresh WordPress at 1300 and 390 px. Drupal uses
  the static one. No file uploads, no list of received answers.
- **A section's background** is a choice: colour only, a picture, a slideshow,
  moving colours or a video (Inspector, Appearance). What moves starts by
  itself without sound, in the section and never in a pop-up, with a play and
  pause button on its bottom edge. Visitors who prefer less motion see a still
  until they press play. In a fresh WordPress the block's Background panel
  changed the choice, a picture and the slides, and the page showed them; the
  editor shows the still, not the motion.
- **Tabs** (Components) hold any content per tab: underlined, rounded or folder
  style, five placements and a colour for the open one. Tabs are named, ordered
  and removed in the inspector, and named on the page. Visitors use them with a
  mouse, the keyboard or a link to something inside. Without JavaScript they
  are expandable sections. Every style matched within a pixel in static HTML
  and a fresh WordPress at 1300 and 390 px, left to right and right to left.
- **Exported WordPress themes and plugins** carry full details: name, version,
  author, description, licence and a readme. Appearance > Themes shows a picture
  drawn from the home page, unless the project has a thumbnail. Installed from
  the exported zip on a stock WordPress 7.2 and 6.6.
- A running live preview has a **"WordPress dashboard" button** that opens its
  administration, already signed in.
- **WordPress page languages:** an imported page shows its own language, reading
  direction and, when it translates the home page, the home layout, without a
  translation plugin. Before, Arabic pages followed the site's language.
- On right-to-left pages, icons that point left or right turn round, slideshow
  chevrons point outwards and slideshow words read normally. A page version
  that reads the other way starts with its left and right settings mirrored.
- While editing, a closed expandable section that floats over the page, or
  whose content does, opens only when it, or something in it, is selected, so
  it no longer hides what is under it.
- **Borders** can sit on chosen edges only.
- **Words** inside a text can take another font, size or weight. The Editor tab
  now acts on the words selected on the page, and writing on the page keeps the
  colours words already have.
- **Buttons** can be a text link; its look has site-wide defaults. **Paste look**
  gives an element the look of a copied one.
- **Everyday editing**: more actions in the canvas right-click menu, the header
  and footer in the Structure panel, one switch per screen size for hiding, a
  gap for Columns, menus that collapse on tablets, a space between menu items
  and between header, page and footer, 163 more icons (docs/THIRD-PARTY.md).
  Imported icons still keep their own colours.
- **Menus** draw one thin arrow in every output; it turns when open and takes the
  active colour. A page in several sections is marked in one: the page it belongs
  to (Page settings, Navigation menus), its own item, or the first section.
- **Columns** can stay stacked on tablets, and a group can become a card grid.
- **Icons beside words** take a space and a size, and on buttons can sit at the far edge.
- **Pages** can be duplicated, also as the version in another site language. A
  page can take its own copy of the layout, header and footer, and the Structure
  panel shows the header and footer of the open page.
- **The page outline** names each row (page, shop page, article layout, header,
  footer or shared area) and its languages, and filters by both. **Add page** asks
  for the type and language and can start as the version of another page.
  Articles themselves are still written in the CMS
  (`frontend/e2e/outline-types.spec.ts`, Chromium).
  Rows show the page's address, a short language code and a mark on drafts only.
- **The left panel** widens by its edge, up to 480 px. In Structure a plain
  container names its first heading, any row can be dragged, one button opens or
  closes every row, and pointing at a row outlines its element on the canvas
  (`frontend/e2e/outline-navigation.spec.ts`, Chromium; dragging a row, the
  panel's edge and the divider also by real mouse input in the Linux window).
- **Number fields** keep a value a design cannot store, say what to type instead
  and take typed degree signs, so one slip no longer stops saving.
- **Page addresses** keep accented letters as plain ones ("Écume" is `ecume`).
- **French loads on demand**, so startup JavaScript is 160,445 of 180,000 gzip
  bytes with Bun 1.5.0. A French start waits for it instead of flashing English.
- **Export faults fixed**: the gap of Columns was ignored in both outputs; a
  column's width per device and a single button's corners were lost in
  WordPress; an image width for one device was ignored in static HTML; wide
  photos could overflow a phone; an uncaptioned photo was placed differently in
  the canvas, static HTML and WordPress; slideshow arrows sat low in WordPress;
  gallery crops were lost there; column padding widened a column there; a
  translated page was not marked in a menu shared by both languages; the link
  colour hid the words of filled buttons, and submenus had no arrow, in static
  HTML; a button as wide as its column kept the width of its words, and vertical
  menus were looser, in WordPress; columns aligned to the middle or bottom moved
  sideways once stacked in static HTML.

Evidence: `frontend/e2e/authoring-controls.spec.ts` (Chromium, with a published
static page), adjacent Go tests, and one made-up page exported to static HTML
and to a fresh WordPress 7 on PHP with SQLite. Photos, columns and buttons
measured the same width, height and position in both at 1440 and 390 pixels, and
the WordPress editor opened all 53 blocks without a validity error. Not run:
`verify:fresh` (no Docker here), MySQL, WooCommerce, the native window.

Known difference: two uncaptioned photos that both fit on one line sit side by
side on the canvas and in static HTML, and below each other in WordPress.

## Studio screen walkthrough (24 December 2026)

Every ribbon tab, command, dialog, File pane and inspector pane was opened in
English and French, mainly at 1440 and 1024 pixels wide, and fixed where it was
cut, misaligned or untranslated.

- Ribbon: labels wrap at whole words, insert commands show a short label and
  keep "Add …" as their accessible name and tooltip, the export note no
  longer covers text, and font sizes, description list, wave divider and Focus
  canvas have their own icons. The Editor tab was partly English in French.
- Bottom bar: one row at 1024 pixels, with icons that keep their names. It no
  longer restyles the Canvas width dialog.
- Dialogs: an icon on every settings dialog, full-width forms, one row per
  site colour, small drawings for the container choices.
- Inspector: tabs and screen sizes fit in French, checkboxes sit beside their
  label, element types have their own icon, and measured values read "28.8px"
  or "transparent" and appear once.
- **Fading divider**: it painted nothing on the canvas or in exported sites,
  because the gradient was sized to an empty padding box. Fixed in
  `internal/adapters/targets/stylecss/divider.css`.

Evidence: `frontend/e2e/studio-polish.spec.ts`, the painted-pixel check in
`divider-gallery.spec.ts`, `ribbon.test.ts` (no ribbon label left in English)
and `StyleEditor.test.ts`. Checked in Chromium only, not in the native
WebKitGTK window. `verify:fresh` was not run: the container has no Docker.

## WordPress preset colours and image widths (24 December 2026)

WordPress puts hyphens between letters and digits when it names the custom
properties and classes of theme.json presets, so a palette slug such as
`sand-4c48` lost its colour, and Groups using it opened as invalid blocks in
the editor. An image's `width` was left out of the export. Both now carry
over. A synthetic site was imported into a stock WordPress 7.2 (PHP built-in
server and SQLite, not the Docker fixture) before and after the change, and
compared with its Static HTML export in Chromium at 1440 and 390 pixels.
Preset colours, the preset font size and authored base image widths matched
after the change, and the block editor reported no invalid blocks. Two preset
slugs that WordPress reads as one are reported before export.

Not changed here: Static HTML ignores an image width set for one device, and
an uncaptioned image wider than the screen can overflow a phone there.

## Built-in starters rebuilt (25 December 2026)

- Four complete websites: Business (8 pages), Agency (8), Portfolio (7) and
  Restaurant (6), with photographs, a project or menu structure, and their own
  fonts. Their designs were laid out first, then entered control by control in
  the Studio editor by a script that drove the open window. Page addresses of
  two pages, layout names, token slugs, the noindex flag on Privacy pages and
  Restaurant's page text colour were set in the saved files afterwards.
- Four starters marked `"bare": true` in `starter.json`: Blank, Basic site
  (`simple`, the former Simple business), One page and Side menu. The Starters
  page lists them under their own heading. Basic site was edited in its file.
- The block plugin starter is a notice block with a message, a tone and any
  blocks inside, instead of a line of text.
- Photographs and fonts, with their sources: [THIRD-PARTY.md](THIRD-PARTY.md).
- The new designs showed small differences between the canvas and WordPress,
  now fixed: the space under a question, the gap below a photo without a
  caption, social icon height, the size of the menu button,
  and an open phone menu that marked a parent as the current page. The
  fidelity check compares menu links at rest and leaves out the group that
  WordPress adds around a sticky header.
- Static pages were checked at 360, 768, 1024 and 1440 px: no sideways
  scrolling, one main heading a page, no missing picture. Contact pages use
  email links, because a static site cannot deliver a form.

## Launcher and starter gallery (24 December 2026)

Follow-up to [#146](https://github.com/elcomware/studiora/pull/146), after the
owner's Linux feedback on Welcome, My projects, New project and the gallery.

- Home, My projects and the project details show each project's **own saved
  home page**, rendered by the canvas renderer into a scriptless frame. Only
  pictures near the view are drawn, one render at a time. Plugins and
  unreadable projects keep an icon. A copied folder that shares its project ID
  with another existing folder also keeps an icon, so its images are never
  mixed up with the other project's.
- Home fits the window without scrolling, from 1024 x 640 up: a banner across
  the whole workspace, then the starters beside a large preview of the selected
  one, and a way to begin with a blank page. The banner reopens the last
  project; older ones are in My projects.
- New project fills the window. The chosen starter is shown large, with every
  other starter in a strip under it, and the form is beside it. The folder of
  the last project is suggested, so a name is enough to start.
- The sidebar has a Starters page with every website starter, its category,
  page count, languages and a search. Adding a starter means adding its files:
  `starters/designs/<id>.json`, `<id>/starter.json`, `<id>/assets/` and two
  pictures in `frontend/src/screens/starter-covers/`. Home, Starters and New
  project then list it. Checked with made-up starters only.
- Interface language and Preferences are on the launcher. A first start
  follows a French system language. Starter names and descriptions are
  translated; error messages from the Go side are still English.
- The native folder picker belongs to the Studiora window.
- In New project, keystrokes still queued when a button is clicked reach the
  name. On a loaded Linux WebKitGTK window the old form lost letters in 6 of 6
  attempts and the new one in 0 of 6, with synthetic X input.
- Unused interface text was removed: startup JavaScript was 179,812 of 180,000
  gzip bytes with Bun 1.5.0. The limit is unchanged, and CI now pins that Bun
  version because compressed size differs between versions.

Evidence: `frontend/e2e/launcher.spec.ts` (Chromium: saved edits in the
picture, Home layout at 1920, 1440 and 1024, styles, bounded drawing, language, preferences, axe, no clipped
buttons or sideways scrolling at 1440, 1024 and 390 in French) and
`internal/application/studio/cover_test.go`. The compiled app was also opened
in a real WebKitGTK window on Ubuntu 24.04 with a virtual display, in English
and French. This is not a check on the owner's Linux Mint computer or of an
installed package.


## Mac and Windows installers (25 December 2026)

Unsigned, and proven on GitHub's hosted machines by the installed-alpha
workflow, not on a person's own computer:

- **Mac** (Apple silicon and Intel): the disk image installs. The app opens a
  project, saves a heading typed with real keys, closes from its window and
  reopens it. macOS refuses a downloaded copy until it is signed and notarized.
- **Windows** (x64 and ARM): the per-user installer passes the same journey and
  uninstalls.
- **Live preview** boots a real WordPress with Node.js on macOS and Windows,
  shows a saved change and stops. Before this it could not start on Windows:
  Playground refuses folder pairs whose path has a colon. Docker is not offered
  on Windows for the same reason.
- An app opened from the Dock, Start menu or launcher lacks the shell's PATH, so
  the preview now also looks where Homebrew, nvm, fnm, Volta, mise, asdf and the
  Windows installer put Node.js (unit tests).

Not proven: macOS before 15, Windows 10, the disk image's look in Finder, the
folder chooser, and live preview inside the installed Mac and Windows windows.

## Linux packages for more systems (25 December 2026)

The installed-alpha workflow installs each package on a clean image with that
system's own package manager, checks that every library is present, then edits
a project with real keys, closes, reopens and finds the edit:

- **Current build** (GTK 4): deb on Debian 13 and Ubuntu 26.04, rpm on Fedora 45,
  Arch package on Arch Linux. Ubuntu 24.04 has its own full job.
- **Older build** (GTK 3): deb on Ubuntu 22.04, which Linux Mint 21 is based on,
  and Debian 12. Wails supports GTK 3 only through 3.0.x.

These are containers: no real desktop session, menus or graphics card. Linux
Mint 21 itself was not run. The older deb has no AppArmor profile.

Left for later: openSUSE. The rpm installs there and finds its libraries, but
the window was not tested because the test tools would not install.

## Linux test package (24 December 2026)

First deb for the owner to try, version `0.1.1+test1-1`, built at `14cb930`
(PR 147 plus packaging fixes) and shared privately. Not a release.

- The deb states what the binary needs: GTK 4.14, WebKitGTK 2.44, glibc 2.34.
  Linux Mint 22.x (Ubuntu 24.04 base) has them. Linux Mint 21.x does not (GTK
  4.6 lacks functions the binary calls), and apt now refuses there instead of
  installing an app that cannot start.
- The deb brings its own AppArmor profile. Without permission to create user
  namespaces, WebKit's sandbox fails and the app stops at start.

Evidence: the exact deb was installed with apt on a clean Ubuntu 24.04 root
with no development packages and driven as an ordinary user by X input on a
virtual display: native folder chooser, create from Simple business, edit, add
a page and menu item, live WordPress preview with an edit while running,
WordPress and Static HTML export, close, reopen, and recovery after a blocked
save. The WordPress export was imported into a new WordPress (SQLite). The
packaged AppArmor profile was checked by the hosted `linux-deb` job, which
builds its own deb from the same commit. This is automated evidence, not a run
on Linux Mint or a manual acceptance run.

### App icon (25 December 2026)

The owner installed the deb on Linux Mint 22.3 (Cinnamon 6.6) and found the
icon small in the menu and missing in the panel. Cinnamon 6.0 from Ubuntu
24.04 on virtual displays showed the same: a small icon on X11, and a generic
gear on Wayland, where the window called itself `org.wails.studiora`. The deb
now installs one picture per size, and the window and its `.desktop` file
share the id `com.elcomware.studiora`. With that build the panel shows the
icon at normal size on X11 and Wayland, and libwnck finds an icon on the
window itself. The macOS icon has the usual margin and no longer names the
template's Wails logo; that was not run on a Mac.

## M1 automated native desktop and stock import (16 December 2026)

The [disposable Linux WebKitGTK run](https://github.com/elcomware/studiora/actions/runs/49861635224/job/153647731933)
tested probe `a47c319` against `9e9ee1f`. One real desktop session chose
the project folder through the OS picker, created a WordPress project with
Simple business, edited Home, added and published a page under About,
served both pages to a guest in live WordPress, stopped that preview,
and exported portable WordPress and Static HTML files from File → Export.
The same probe verified both archives and closed the editor normally.
The runner then installed the actual native-exported theme and its separate
content ZIP on a clean stock WordPress instance. The edited Home and the
published About submenu rendered there without Studio or its companion.

This is uninterrupted **automated desktop** evidence, not a human manual
acceptance run, Windows evidence, or a check of the final installer bytes.
The manual M1 criterion remains open.

## Step 0: draft authoring checkpoint (15 December 2026)

- [Draft PR #19](https://github.com/elcomware/studiora/pull/19)
  already includes `main` at `ed8de89`. This pass changes no authoring
  behavior. [PR #20](https://github.com/elcomware/studiora/pull/20) holds the
  stories, audits and ribbon ADR and is still separate.
- At `197ce9b`, [GitHub's check job](https://github.com/elcomware/studiora/actions/runs/49605363077/job/152759670798)
  stopped at `gofmt` in the HTML renderer, before the browser, live CMS
  language and render-contract jobs could run. This pass formats that file.
- At `f93b8e0`, the [push language job](https://github.com/elcomware/studiora/actions/runs/49567433847/job/152626446602)
  verified translated pages and links, then received `rest_no_route` (404)
  on the optional companion's status route. The [PR language job](https://github.com/elcomware/studiora/actions/runs/49567448338/job/152626060028)
  passed on an identical source tree; these were separate first attempts.
  The logs do not establish why the route was missing. A failing probe now
  emits companion loading, hook and route state from the same PHP process.
  The contract and anonymous 401 checks are unchanged.
- At `bc4ea0d`, the [push browser job](https://github.com/elcomware/studiora/actions/runs/49591963639/job/152714204942)
  passed; the [PR browser job](https://github.com/elcomware/studiora/actions/runs/49591979942/job/152714247419)
  timed out waiting for **All changes saved** after selecting uppercase.
  The failed run has no browser trace or save response. A separate race is
  reproduced on `197ce9b` in Chromium against the real Go save API.
  In Simple business, select **What we do**, clear its text, and hold the
  returned validation response before delivery. Enter valid text while
  the save remains in flight, wait for **Unsaved changes**, and release
  the response. The probe saw one save request, the **Unsaved changes**
  badge, and the new text still missing from a fresh workspace read after
  2.8 seconds (autosave is 600 ms). This is a newer-edit scheduling failure
  and not proof of what caused the unrelated uppercase timeout. Make the
  probe a permanent regression with DATA-03 and UX-08 in Phase 1.

- At `615ec3e`, [the fidelity gate](https://github.com/elcomware/studiora/actions/runs/49607647691/job/152770752402)
  caught a phone/tablet width difference on Blank and Simple. The canvas uses
  border-box sizing; WordPress prose was measured as content-box, reporting
  32 px / 48 px less than the same padded box. The shared gutter rule now uses
  border-box only on its existing recipients. The exact-scope CSS regression
  fails before the fix; the affected adapter packages pass under `-race`.
  A Chromium box-model fixture reproduced the 358/672 px widths and then
  measured 390/720 px with the same 16/24 px padding and outer bounds.
  The full installed-WordPress comparison stays unchanged and must run
  against the fixed commit.

**Read older evidence in context.** Architecture and handoff summaries describe
older canvas reloads, planned adapters and region-led tabs. The active draft
patches the current iframe without reloading it on ordinary edits; Drupal and
WooCommerce already export, with target-specific limits. The active ribbon
uses **Regions**; the Outline keeps **Add page** by search and has no Regions
button. Audit line references and the active-branch tables stop at
`f93b8e0`; that is not the current draft head. Nothing in this pass closes a
data-safety finding or ticks a user story.

Local Step 0 evidence: production frontend build, 165 frontend tests, Go vet
and the complete Go suite in server mode, format and shell syntax checks.
The native `wails3 task check` reached Go vet but this computer lacks the Linux
GTK/WebKit development libraries. Docker-based fresh CMS and native window
checks must be verified separately; the local Chromium probe does not
substitute for them.

## Phase 1 autosave and conflict recovery (DATA-03, DATA-04, DATA-05, UX-08)

- The save coordinator lives in `frontend/src/studio/useAutosave.ts`.
  Its browser checks force a rejected older snapshot with a newer edit and
  drop the acknowledgement after a real completed write. Both failed on
  main before extraction and passed with the real Go API afterward. A focused
  test exhausts automatic retries, then verifies File → Save writes the last edit
  without further typing and preserves it after reopening.
- Browser tab close with pending edits now asks before leaving; dismissing
  the native browser prompt gives the editor time to save. The Chromium
  test closes and reopens the project to check that the last edit survived.
  If the final save is unavailable and the user confirms close, the browser
  keeps a local copy, which can be opened without publishing the project.
  This is not a guarantee against losing storage, clearing browser data or
  force-killing the browser before a checkpoint.
- Conflict review keeps both copies. Choosing the saved design first keeps
  the local draft in History; opening it does not immediately publish it.
  Choosing the local design first keeps the other revision, and the normal
  write still checks for another revision change. Local Chromium tests cover
  both choices, a newer external revision, and a recovery-write failure. Undo
  restores the local edit after choosing the saved design; Redo restores the disk
  design, and the local copy survives reopening in History.
- The [real Linux Wails/WebKit smoke](https://github.com/elcomware/studiora/actions/runs/49648779722/job/152915474261) passed on `5da88f3`: WordPress preview start/serve/stop, expanded writing close protection and Apply, normal window-manager close before debounce, ordinary keyboard editing, and a physical X canvas click at Fit zoom with the exact heading selected.
- WebKit captures editor input in the host instead of authorizing scripts in the canvas. Selection, context actions and the rich-text dialog are verified via a focused browser fixture; the Linux runtime result independently verifies a physical click. The iframe sandbox is unchanged.
- Reopened recovery copies stay uncommitted while edited until explicit Save. Browser tab close keeps an unapplied expanded-writing copy for recovery; normal desktop close asks the author to apply or cancel the pending writing. Chromium coverage passes.
- These checks do not establish crash or power-cut durability or native Windows/macOS interaction.

### Phase 1 follow-up: stale save acknowledgement (DATA-03, DATA-05; LOG-012)

On `f4f2c727` an Inspector edit made from the previous React render could
replace the newly acknowledged revision in the shared draft ref. Its next
save then conflicted with Studio's own write. The focused regression stages
an edit based on revision 13 after acknowledgment of 14 and failed with 13
before the fix. Studio now stages the edit with revision 14, and Inspector
text and normal fields build on the latest draft. Load, explicit recovery
and external conflict checking keep their separate paths. The browser fixture
checks successive successful disk revisions and preserves the final heading
on reload. Native coverage separately retains the paste-before-debounce
test and challenges fast keyboard input with an explicit save and real window
close over twenty fresh Linux sessions. The independent LOG-013 close
feedback and exit failure reports are not resolved by this change.

The first hosted run retained the standard desktop checks, but the fast
rounds stopped before sending the window-manager event: the retained AT-SPI
input did not reflect the full value visible in a fresh accessibility tree.
The stress fixture now issues native close immediately after the X key burst,
requires the full typed text to still be pending at that boundary, and checks
the complete exact text and a new revision after normal process exit. The
separate paste-before-debounce check retains its pre-close editor assertion.

### Phase 1 follow-up: leaving Studio during a failed write (DATA-05; LOG-013)

The common native/editor navigation guard shows **Saving before leaving
Studio…** while it flushes an edit. A definite failed write offers recovery
immediately instead of waiting through normal autosave backoff; a dropped
response that can be reconciled with the latest disk copy is still handled
as success. If both normal save and recovery fail, the guard keeps the
editor open and explains how to retry. The real browser fixtures hold a
save response, verify the status and prompt, and prove that cancelling or
failing to write recovery retains the full draft and permits saving it
after the service is restored. The additional Linux native fixture tests a
real window-manager request with an unwritable test design directory.
Native OS shutdown/stop-signal behavior and the intermittent saved-but-open
report remain separate checks; this is not a force-quit workaround.

## Phase 3 editor usability (draft)

- **UX-05 / DEV-CAN-03:** A real pointer click in the center of the heading
  immediately above a selected divider opened Move on `e18a828`. Selection
  commands now sit at the canvas edge, outside the page, in a fixed strip.
  The Chromium regression selects four adjacent blocks at 1024, 1366 and
  1920 px with no menu or layout jump, then deliberately opens Add
  from the strip. Context, table-cell selection and iframe persistence are
  separately checked in `frontend/e2e/canvas-actions.spec.ts`. This does not
  complete the broader DEV-CAN-03 command list. Exact hosted gates are pending.

- **UX-06 / DEV-SEC-09 / DEV-CON-11:** Go-backed Chromium first saw
  three hero choices and three 34 px placeholders that should have been
  420, 18 and 22 px. It now checks five editable choices (including the
  centered photograph and split statement), real CTA links, a populated
  hero's height and all three empty heights against the actual static ZIP.
  Canvas defaults are in a lower-priority layer; dimensions remain those
  authored on the site. The helper marker does not ship in visitor CSS.
  Frontend build/tests and server Go checks pass; hosted gates are pending.
  Form/slideshow options and other broader story details are not claimed.

- **UX-07:** From File, two F6 presses reach the editable canvas;
  Shift+F6 returns through Outline. Insert's 24 command tab stops and
  the outline's four visible row stops now have one sequential entry
  each, with arrows/Home/End and regular button activation. Compact
  popups keep their own focus and Escape. Bare Alt reveals distinct
  letters for visible tabs. The local Go-backed Chromium tests cover
  these flows; real native keyboard delivery still needs evidence. This
  does not finish the broader ACC-EDIT-01/02 stories.

- **UX-11:** Insert and Page regions shifted the canvas by 10.39 px
  at 1024, 1366 and 1920 px; opening Website settings also shifted Undo
  by 108 px when the save label moved to the dialog. The fixed compact
  command row and localized save-space reservation keep both positions
  stable. Browser geometry checks cover the tabs and both toolbar shells;
  hosted gate pending.

- **UX-13:** Axe exposed low-contrast secondary text, missing Studio
  landmarks, action names obscured by visible metadata, and a File
  menu role that covered the whole dialog. Contrast, heading, regions,
  action names and File semantics were corrected. The Go-backed Chromium
  axe run found no violations across 19 authoring surfaces, including
  setup, outline/Inspector, File/history, common dialogs, the command
  finder’s empty/no-results/selected states, and preview consent. Metadata
  remains an accessible description. The isolated visitor iframe and
  unaudited combinations are not covered; ACC-EDIT-03/06 stay partly built.

- **UX-14:** All 13 reported ribbon gaps are translated. Tests cover each
  exact caption, searching in English for a French command, and the
  unchanged content language. Chromium visits every visible ribbon tab
  and the settings, templates, hero, source, File/history and export
  windows in French. It also checks French guidance for the typed preview
  error and the download dialog. Other back-end error families and every
  optional window permutation are not counted as covered.
- **UX-15:** A second start is not triggered by a cold preflight. The
  preview checks prerequisites/cache evidence without writing or fetching;
  its dialog offers Download now or Later and does not guess a size.
  Missing tools are listed separately from untruncated diagnostic details.
  Runtime and browser regressions cover cold/warm cache, both choices, a
  supplied estimate, and the honest unknown case. The hosted native test
  can accept the explicit cold-start prompt before asserting a real site.

## Phase 2 export coverage and capabilities (merged in #23; DATA-07, MNT-01)

- New Project chooses the first compatible available adapter in registry order
  and uses the starter catalogue without requiring a specific CMS or plugin id.
  Shared English and French help no longer embeds adapter names.
- The ribbon uses the home adapter's capability hints on insert commands;
  a visible, keyboard-readable notice does not prevent designing the element.
  The Go-backed browser test covers both direct and narrow popup commands.
- Media placeholders can be saved and reopened. Published unfinished media
  is named before export and blocks targets that would carry that content;
  draft content and a theme that does not install page content can still
  export without broken media. Exact paths are reported, and all available
  adapters are tested for absence of invalid public markup. A browser test
  adds an image placeholder and a Vimeo link, checks the blocked report,
  completes both and verifies export is available again.
- The export report separates working features, action needed and omitted
  content. Equal notes show one entry with a count and links back to authored
  nodes. After export, the desktop can open only its recent real destination;
  in browser mode Studio offers the folder path to copy instead. Package
  installation steps follow the actual outputs (site, theme, content or plugin).
  The native folder-opening boundary is tested with a fake host; OS file-manager
  behavior is part of native acceptance.

- Each adapter declares support for every current Site field, with named
  companions where applicable. Unsupported-setting issues reuse the notes from
  that list. The export dialog can compare declared features side by side and
  defaults to the ones used in the open design. A missing entry never indicates
  support. The Go-backed browser test exercises the comparison at desktop and
  narrow widths. Bounded capabilities read the stored home adapter version.
  The optional contact companion's minimum version is checked by Studio and the
  export report; an unknown version is not assumed to qualify. Full feature
  coverage is checked against the design vocabulary. The [generated export
  capability reference](EXPORT-CAPABILITIES.md) reads the same registry and
  CI rejects a stale reference. Regenerate it with
  `go test -tags server -run '^TestCapabilityReferenceMatchesRegisteredAdapters$' ./tests/targetcoverage -args -update-capability-docs`.

- The all-target guard builds the application's real registry with temporary
  project paths. Export-only adapters are tested in export mode; the portable
  content checks read the published page from the content bundle rather than
  substituting live-preview markup.
- Every Site and Tokens field needs evidence in compiled output or an exact
  compatibility report. A temporary added field failed on all four adapters
  in each guard. Entire authored pages or regions count as omitted only when
  their specific owner is named; a generic target warning is not a shortcut.
- The Drupal theme names settings that remain in the destination CMS, custom
  code and storefront assignments it does not install, and any missing font.
  The exact PR head `fe6e447` passed all eleven hosted jobs, including
  [all fresh WordPress scenarios, browser, static and fidelity](https://github.com/elcomware/studiora/actions/runs/49660508207),
  [stock Drupal](https://github.com/elcomware/studiora/actions/runs/49660498442),
  [five Linux native smoke scenarios](https://github.com/elcomware/studiora/actions/runs/49660498402),
  and cross-compilation and dependency checks. Verified merge `e18a828`.
  Windows/macOS desktop use, clean installed packages and native file-manager
  launch are not established by those jobs.

## Phase 1 file safety (DATA-01, DATA-02, DATA-06)

- Media uploads and library insertions create named files without replacing
  existing ones. Removal affects only the selected, known files. Only
  managed `.studiora/build/<target>` trees can be synchronized wholesale.
- Named versions now live in `design/history/`. Existing readable versions
  import from `.studiora/history/` without changing legacy files. An explicit
  delete leaves a record to prevent stale imports from resurrecting the
  version.
- Failure-first regressions reproduce two successful uploads reporting the
  same name, deletion of an unrelated empty asset folder, and an unmanaged
  tree sync deleting an unrelated file. The fixes pass 50 rounds of six
  writers under the race detector. A kept-version regression exercises six
  concurrent saves, removal of rebuildable state in a disposable project,
  damaged markers, a partial import and a stale copy after deletion.
  The rollback regression found that the first-import marker hid later legacy
  keeps. Both versions now appear and survive clearing the generated cache.
- See [project format](PROJECT-FORMAT.md) for hard-link filesystem
  requirements and the durability boundary. No claim is made that an
  arbitrary external writer is serialized with Studio, or that a hard
  power-off has been tested.

## Canvas writing in the authoring draft

Click a text to select its element, then click the words again (or press Enter or
F2) to write where they stand. This covers every authored text: headings,
paragraphs, lists, quotes, buttons, menus, captions, table cells, the site title
and tagline. **Inspector → Content → Edit on canvas** does the same.
Esc or Done finishes the edit; Cancel restores the previous text. For longer passages,
**Expand editor** opens a large writing window with Apply and Cancel. Labels stay plain.
On Linux the canvas reports no input events, so Studio places the caret and
handles its keys from the host; the text is still written in the page.
Both paths use the existing rich-text format and saved design; they do not change
the preview iframe sandbox or export formats. The Go-backed
`e2e/canvas-writing.spec.ts`, `canvas-copy.spec.ts` and `webkit-canvas-input.spec.ts` cover selection vs. editing, a delayed render on the
mobile canvas, caret retention, local and project undo, links, plain-text paste,
heading validation, and save/reopen. This is browser evidence, not a native
Windows installer test.

## Evidence

| December 14 checkpoint | Verified evidence |
|---|---|
| S7 targets and Studio controls | [X7 checks](https://github.com/elcomware/studiora/actions/runs/49183298294) and [S7 authoring checks](https://github.com/elcomware/studiora/actions/runs/49183302326): Linux desktop build, browser Studio workflow, full render fidelity, static export and stock WordPress passed. The authoring test edits archive metadata, opens the single post, tests breadcrumbs and switches the menu layout. |
| Portable WordPress content | [M3 checks](https://github.com/elcomware/studiora/actions/runs/49183606405), including `site/simple/content`: native WordPress importer installed pages, drafts, navigation and an actual attachment without the companion. Existing page and homepage settings stayed unchanged until explicitly configured. |
| Search and social metadata | [M4 SEO checks](https://github.com/elcomware/studiora/actions/runs/49185783218), including fresh stock WordPress: native title, description, social cards, noindex and sitemap; no companion plugin required. |
| Local font files | [M4 font checks](https://github.com/elcomware/studiora/actions/runs/49185852452): import and canvas use in Chromium, no remote font fetch in static exports, both target compilers, and served font files in a fresh WordPress install. |
| English and French interface | [M4 locale checks](https://github.com/elcomware/studiora/actions/runs/49187590516): changed language in Preferences, searched commands, edited English site content in French Studio, reloaded, exported and switched back. The website language stayed English. |
| Optional WordPress contact delivery | [M6 contact checks](https://github.com/elcomware/studiora/actions/runs/49189799752): stock WordPress 7.2 imports the block, keeps the fallback until delivery is enabled, follows the native privacy-page permalink, and accepts a guest message through a local mail fixture only. Incorrect fields, token and immediate duplicate requests are checked. |
| WooCommerce storefront | [#8 hosted checks](https://github.com/elcomware/studiora/actions/runs/49193553789): stock WordPress plus WooCommerce, a visible guest cart and checkout in Chromium; no order or payment. |
| Drupal 11 export | [Fresh Drupal 11.5.0](https://github.com/elcomware/studiora/actions/runs/49194290640): installed the theme, placed native content and a menu in theme regions, and checked the served Twig output and CSS. |
| Static site languages | [#10 hosted checks](https://github.com/elcomware/studiora/actions/runs/49194965438): language links, stable primary URLs, public translated pages and reciprocal alternate links; draft translations stay out of public navigation and discovery. |
| WordPress site languages | [#12 hosted checks](https://github.com/elcomware/studiora/actions/runs/49196799631): imported native pages into real WordPress with Polylang, rejected ambiguous records before changes, applied the mapping twice, and verified reciprocal public routes without publishing drafts or changing unrelated content. |
| Native Linux live preview | [#11 native job](https://github.com/elcomware/studiora/actions/runs/49196904781): the Wails desktop window opened its canvas in WebKitGTK, started WordPress from Studio, served the seeded page to a guest and stopped listening after Stop. The older native editing/export run is recorded below. |
| WooCommerce product layouts | [#13 hosted checks](https://github.com/elcomware/studiora/actions/runs/49196830864): browser authoring and native title, price and add-to-cart fields on a real product; guest cart and checkout verified without a payment. |

These runs prove the listed environments. They do not cover signed
distribution, the owner's machine, or other native operating systems.

| Claim | Evidence | Kind |
|---|---|---|
| Design rules: vocabulary, references, safe URLs, lengths, one content slot, menu depth; issue paths equal preview paths | `go test ./internal/domain/design` | unit |
| Manifest rules incl. schema 2 and refusal of schema 1 | `go test ./internal/domain/project` | unit |
| WordPress target: block markup nests, attribute JSON is escaped like WordPress (`--`, `<`, `>`, `&`, quotes), text is HTML-escaped, menus inline with resolved permalinks, `theme.json` v3 from tokens incl. heading font, compatibility report | `internal/adapters/targets/wordpress` tests | unit |
| HTML target: every relative link of every page resolves inside the bundle; escaping; drafts excluded from export but in preview; preview marks; unsafe asset paths dropped | `internal/adapters/targets/html` tests | unit |
| HTML canvas and export apply explicit font roles, palette colors, button borders, link styles and content width from the design and schema 1 defaults | `TestTokenStyles`, `TestTokenStyleFallbacks` (HTML target) | unit |
| WordPress Global Styles map the same typography, color, width, button, link and gap defaults through theme.json | `TestThemeJSONDesignDefaults`, `TestThemeJSONDesignFallbacks` (WordPress target) | unit |
| Blank and Simple agree on sampled typography, colors, link and button styles, group and column spacing, and constrained widths across all shipped pages and two probe pages at 1280 px and 375 px. The exact exceptions are the WordPress admin toolbar from Playground auto-login and the core mobile navigation overlay. The test opens that overlay to compare the links. | `wails3 task verify:fidelity` (12 paired PNGs and computed-style JSON files in the logged output folder) | real browser, real WordPress on Playground |
| Static HTML ZIPs from `ExportAs` serve all four shipped pages and a test-only image page from nginx at both `/` and `/sub/`. All 60 HTTP link and asset checks return 200, both image copies decode, and the pages make zero external requests. Two `mailto:` links use the email handler. | `wails3 task verify:static` (per-starter JSON in the logged output folder) | filesystem, HTTP on real nginx, real browser |
| On all 10 served page locations, Tab reaches the skip link and Enter focuses the main landmark. Axe 4.11.1 reports zero violations at every severity and zero incomplete results for these pages. | `wails3 task verify:static` | real browser, automated accessibility and keyboard check |
| Every shipped starter compiles for every target and kind it serves | `internal/adapters/starters` tests | unit |
| Project store: refuses non-empty folders, cleans up failed creates, atomic writes (0644), revision conflicts, in-place tree sync, symlinks never read | `internal/adapters/fsstore` tests | filesystem |
| Zips: single root folder, deterministic, refuse paths outside the root, never replace a good zip on failure | `internal/adapters/archive` tests | filesystem |
| Create → load → save (conflict, validation) → preview refresh → Export as WordPress and HTML → live build and rebuild on save, wired with real adapters | `internal/application/{projects,studio}` tests (fake runtime) | integration |
| Preview handler: CSP forbids scripts, unknown projects and traversal get 404, POST refused | `internal/presentation/desktop` tests | HTTP (httptest) |
| Playground command line, mounts derived from the build folder, blueprint, readiness, process-group stop | `internal/adapters/targets/wordpress/playground` tests | unit, real processes (Unix) |
| Studio edit helpers are immutable and keep the document well-formed; TS vocabulary equals the Go vocabulary; wizard flow | `frontend/src/**/*.test.ts` | unit |
| A **website** (Blank) and a **theme** (Simple) compiled from the neutral design install, activate and render on **stock WordPress 7.2** (MySQL, Apache) without the companion plugin; every template and part parses into registered core blocks; Simple's menu links to `/about/`; no PHP errors | `task verify:fresh` | HTTP on real WordPress |
| A **plugin** project exports a plugin that installs, registers `<slug>/hello` and renders it on a page | `task verify:fresh` | HTTP on real WordPress |
| Companion plugin serves `studiora/v1/status` contract 2; anonymous gets 401 | `task verify:fresh` | real WordPress |
| **Live preview boots for real** (Playground 3.1.68 in Docker `node:24-slim`, as the user): the compiled theme is active and renders, a saved design change shows on the running site, no container is left behind | `task verify:live` | real runtime, HTTP |
| Readiness waits for the CLI's "Ready!" line: HTTP answers before the blueprint has activated the theme (found by `verify:live`) | `TestNotReadyUntilBlueprintFinished` | unit |
| Live startup permits ongoing output up to a 20-minute cap, fails after three minutes without output and preserves the log tail. Readiness follows redirects to a PHP response without starting an automatic login. | `TestStartupProgressCanExceedFourMinutes`, `TestStartupSilenceExpiresAfterProgressStops`, `TestStartupProgressCannotExceedHardDeadline`, `TestHTTPReadinessRejectsPlaygroundInitialRedirect`, `TestHTTPReadinessDoesNotTriggerPlaygroundAutoLogin` | unit, HTTP (httptest) |
| With Docker networking disabled, a missing npm package or WordPress archive fails with connection guidance and the original DNS error in the log tail. With both caches warm, a fresh project boots offline and serves its imported page over HTTP 200. An online run starting with an empty cache served its imported page in 5m11s. | `wails3 task verify:live-offline` | real runtime, network isolation, HTTP on WordPress |
| **Studio offline error panel** shows the download guidance and the original npm DNS log tail in the same tab, with no live site link. The shown tail matches the persisted runtime log. | X2 browser-shell run with cold caches and Docker `--network none`, recorded in [the Codex handoff](agents/codex.md) | real app binary, Chromium, real runtime, network isolation |
| **Studio in a real browser engine** (Chromium, Playwright 1.66 in Docker) driving the real Go services through an HTTP bridge that reuses the Wails binding IDs: wizard (planned CMSs disabled with their milestone), create, open Studio, click a heading and a button on the canvas to select them, edit text → autosaved to disk, invalid edit → not saved with the reason, add page + undo, mobile width, export dialog (planned target refused, HTML and WordPress zips with the compatibility report) | `task verify:e2e` | real browser, filesystem |
| **One window** (ADR 0010): Studio opens in place of the list; "← Projects", browser Back/Forward and reload work; an edit made just before leaving is saved first; no second page ever opens | `task verify:e2e` | real browser |
| Leaving Studio stops the live site; quitting the app with a site running stops it and waits (a real container is checked before and after quit) | `TestLeavingStudioStopsLiveSite`, `task verify:server` | unit, real binary + runtime |
| A busy fixed port fails at once with "already in use" instead of a 2-minute timeout | `TestStartRefusesBusyPortBeforeLaunching`, `verify:live` | unit, real runtime |
| **Whole M1 path on the real app binary** in the browser shell (Wails server mode: real Wails runtime and bindings), Chromium: typed project path (relative and missing paths refused), one Studio tab per project, click-to-select and edit, **live preview boots (~75 s on an idle machine, several minutes while other checks run, Docker) and shows the edit, a second edit after refresh, the About page from the menu**, Stop, both exports; quitting the app leaves no container | `task verify:server` | real binary, real browser, real runtime |
| **A website's pages reach the live site**: front page shows the home page, `/about/` the About page; a page edit and a new page show on save; a removed page is gone (answers like any unknown URL, which Playground redirects to `/`) | `TestLivePreviewSitePages` (`task verify:live`) | real runtime, HTTP |
| Live builds use pages.json; portable site exports use WXR; theme projects mount no content | `internal/adapters/targets/wordpress` content tests, `TestLiveBuildCarriesSitePages`, playground args tests | unit, integration |
| A project location is never created: relative and missing parents are refused | `internal/application/projects`, `TestCreateRefusesMissingParent` | unit, filesystem |
| Companion 0.3.0 still installs and serves its status on fresh WordPress 7.2; exported themes work without it | `task verify:fresh` | HTTP on real WordPress |
| **Studio ribbon workspace (R0)**: File panel (project facts, live site, export, New project leaves Studio for the wizard), the region tabs, contextual Format and Editor tabs that follow the selection, unbuilt commands disabled with their plan item, command search, outline, device tabs, undo and redo; inserting elements after the selection | `task verify:e2e` (desktop layout); `insertNear`, `duplicate`, `findFirst` in `doc.test.ts` | real browser, unit |
| **General and Body on existing tokens (R1, R2 in part)**: choosing a heading font and a page background changes the canvas; an invalid content width is refused, then fixed; a font in use cannot be removed | `task verify:e2e`; `tokenUses`, `tokenSlug` in `doc.test.ts` | real browser, unit |
| **Menu editor (R5 in part)**: a link added in Menu › Menu items, pointed at a page and nested, shows on the canvas as a submenu link to that page, and goes away when removed; menu edits never nest deeper than three levels and keep the JSON as authored | `task verify:e2e`; `menus.test.ts` | real browser, unit |
| Page template per page (R6 in part) is stored as chosen and cleared back to automatic | `doc.test.ts`; HTML target and live content tests already cover rendering with it | unit |
| **Images (R13, Studio side)**: an image uploaded in Elements › Images is stored under a safe unique name, decodes on the canvas once inserted, and can be deleted only when unused; uploads must really be the image type their name says; SVGs with script, event handlers, `javascript:` or `foreignObject` are refused; assets are served on the canvas with the no-script CSP | `task verify:e2e`; `internal/application/studio` asset tests (real store and preview); `TestAssetsThroughAPI`; `TestAssetUses` | real browser, filesystem, HTTP (httptest), unit |
| **Box styles, spacing scale, element defaults, page background (S1; R1, R2, R3)**: on the canvas, padding set for all sizes and overridden from tablet up shows per device width (Mobile 40px, Desktop 8px); hidden on desktop is dimmed, not removed; a spacing size drives padding and a changed size follows; a heading default (uppercase) reaches the headings; an uploaded image becomes the page background. Both targets compile the same rules mobile first, and hidden never leaks to other devices | `task verify:e2e`; `stylecss`, HTML and WordPress style tests; `doc.test.ts` | real browser, unit |
| A styled theme (spacing preset, padding with a tablet override) installs on **stock WordPress 7.2** without the plugin: the block carries its class, and the page serves the spacing preset and both rules from theme.json `styles.css`; templates still parse into core blocks | `task verify:fresh` (theme/simple/styled) | HTTP on real WordPress |
| **Header, menu and footer (S2; R4, R5, R7)**: in Studio, the sticky header is sticky on the canvas; a tagline written in its panel shows in the header; Social icons adds a profile link; a logo from a web address shows linked home; the menu collapses behind its button on every width, then only on phones again; a copyright line shows this year and the site name | `task verify:e2e`; HTML and WordPress site-node tests; `design` copyright and social-name tests | real browser, unit |
| A theme with a sticky header, tagline, social links and copyright installs on **stock WordPress 7.2** without the plugin. All four render (`is-position-sticky`, core social links, the year) and the templates still parse | `task verify:fresh` (theme/simple/styled) | HTTP on real WordPress |
| **Design assets on WordPress (X6, ADR 0014)**: a theme whose header uses an uploaded logo and whose page uses an uploaded background installs on **stock WordPress 7.2** without the plugin. The logo renders through a theme pattern, and the logo file, `studiora-assets.css` and the background image all load (HTTP 200) | `task verify:fresh` (theme/blank/assets); `assets_test.go` | HTTP on real WordPress, unit |
| **Content elements and rich text (S3; R8, R9)**: in Chromium, a list and a table inserted from Elements show on the canvas and delete cleanly. A word selected in the heading's Text field and made bold, then another linked with Editor › Link, saves (the Go validator accepts the rich text and the plain words) and shows as `<strong>` and `<a href>` on the canvas | `task verify:e2e`; HTML and WordPress content-node tests (rich text is re-serialised, never copied) | real browser, unit |
| A theme with rich text, a list, quote, separator, icon and table installs on **stock WordPress 7.2** without the plugin; every template and part still parses into registered core blocks, and each renders | `task verify:fresh` (theme/simple/styled) | HTTP on real WordPress |
| **Sidebar, slideshow and widget areas (S4; R10, R11, R12)**: in Chromium, Add slideshow puts two slides with dots on the canvas and Transition › Fade applies; Add sidebar places an `aside` beside the content, Left and Width (18rem) take effect; Widget area adds an area inside the sidebar. Areas are never offered on pages, and slides only inside a slideshow | `task verify:e2e`; `doc.test.ts`; `slideshow`, HTML and WordPress layout-node tests | real browser, unit |
| A theme with a fading slideshow in the header and a left sidebar holding a widget area installs on **stock WordPress 7.2** without the plugin. The slides, the sidebar columns (18rem) and the area's default content render, and `studiora-slideshow.js` loads (HTTP 200) | `task verify:fresh` (theme/simple/layout) | HTTP on real WordPress |
| **Page title, rows and cells (R6)**: in Chromium, Content › Page title adds the title to the home page's template (it shows on the canvas), and a second click removes it. Cells re-lays the row around the selected heading as three cells, then two, keeping its elements. With nothing selected, Rows and cells adds a row, and a wide-centre layout gives its middle cell 50% | `task verify:e2e`; `doc.test.ts` (no element lost when cells are dropped; the title sits above the content slot) | real browser, unit |
| **Header and footer presets (R4, R7)**: in Chromium, the centred header preset lays out the e2e header (logo, tagline, menu, social link) as a stack and keeps every piece. The social preset puts them in a row. The three-column footer preset shows three columns with the copyright below. Each preset saves, so the Go validator accepts it | `task verify:e2e`; `doc.test.ts` (every preset keeps the menu, extra elements and wrapper colours; no duplicates on a round trip) | real browser, unit |
| **Every ribbon command is built (R2 closes the list)**: Body › Scroll to top puts a fixed "Back to top" link on the canvas. A vitest walks every tab in four selection states and finds no unavailable command; in Chromium no region tab shows "soon" | `tabs.test.ts`; `task verify:e2e`; `totop`, HTML and WordPress scroll-to-top tests | unit, real browser |
| A theme with Scroll to top installs on **stock WordPress 7.2** without the plugin: `functions.php` prints the link and theme.json carries its CSS | `task verify:fresh` (theme/simple/layout) | HTTP on real WordPress |
| **Template gallery (R14)**: New Project lists Blank, Simple business, Agency, Portfolio and Restaurant, each pictured as the canvas renders it. In Chromium, Restaurant's thumbnail shows its own logo. A Restaurant project starts with its logo in `design/assets` | `task verify:e2e`; `starters_test.go` (each asset named ships and is used); `TestCreateCopiesStarterAssets`; `TestStarterPreviewHandler` (canvas CSP; plugin starters have no preview) | real browser, unit |
| Agency, Portfolio and Restaurant themes install on **stock WordPress 7.2** without the plugin, created through `projects.Create`: templates parse, Portfolio's slideshow script and Restaurant's logo load (HTTP 200) | `task verify:fresh` (theme/agency, theme/portfolio, theme/restaurant) | HTTP on real WordPress |
| Codex's S4 findings fixed: the slideshow strip takes focus, script-free arrows are right on every slide, arrow contrast no longer follows the link colour, autoplay waits for hover and focus to clear, widget spacing matches across targets, and unshippable video assets are reported | `slideshow`, HTML and WordPress tests. Browser re-verification is with Codex (`verify:fidelity`, `verify:static`) | unit; browser pending |
| **Video upload**: in Chromium, a WebM chosen in the Video element's own field is uploaded, saved and decoded on the canvas from `design/assets` (`videoWidth` 16). It shows as a video tile in Images and deletes once unused. MP4 and WebM must sniff as their extension; an image named `.mp4` is refused | `task verify:e2e`; `TestCheckVideo`; `TestPreviewServesVideoTypes` | real browser, unit |
| **Atlas look and layout**: the ribbon has the atlas's eleven tabs in its order (Container and Widget areas added). Every region tab carries Background, Layout and Effects right after its first group, with Layout as small stacked commands. Styling is measured from `docs/reference` (local, git-ignored): white title bar and tab row, purple FILE tab and backstage, grey uppercase tabs, flat 2px commands with light-blue hover and pressed states, hairline separators with grey captions, a Segoe-style 12px UI font, and sheet-style device tabs at the bottom left. Our own icons. | `tabs.test.ts` (tab order, group order, small Layout); `task verify:e2e` (region style commands focus their fields); `STUDIORA_E2E_SPEC=e2e/look.spec.ts` captures every tab for side-by-side review | unit, real browser, visual review by eye (no pixel diff) |
| **Atlas look checked by machine, not only by eye**: in Chromium the computed styles equal the values measured from the reference: FILE tab `rgb(111, 78, 140)`, white tab row, `#f8f8f8` ribbon, uppercase 12px tabs at weight 400, 2px command corners, 11px captions in `rgb(138, 138, 138)`, separators in `rgb(225, 225, 225)`, light-blue hover `rgb(229, 241, 251)`, a "Segoe UI" font stack, at least six icon colours on the Header tab with filled shapes, and device tabs at the bottom left | `task verify:e2e` | real browser, computed styles |
| **Working aids**: rulers in page pixels; a click on a ruler adds a guide, double-click removes it; Rulers and Guides switch on and off and survive a reload. Page outline and Inspector fold to a rail; a command that needs the inspector unfolds it. The outline lists pages with a search; templates and parts are under Content › Templates and parts. Every question is an in-app dialog (no `window.prompt` or `window.confirm` left); Escape cancels | `task verify:e2e` | real browser |
| **M1 path in the native desktop window**, driven by real X input events (XTest), no browser: the WebKitGTK window opens a project from Recent, opens Studio, a click on the canvas selects a heading (Format and Editor tabs appear), typing in the inspector autosaves `"What we do for you"` to `design/site.json`, "+ Add page" opens the in-app dialog and the typed page is saved, a ruler click adds a guide, Header › Background selects the header, the page outline folds, Export writes the WordPress theme zip and the static HTML zip, and "← Projects" returns to the list in the same window. Under Xvfb (X11, no window manager) input is drained late, so each step waits for the screen to settle. Not covered here: live preview (proven on the real binary by `verify:server`) | `bin/studiora` under Xvfb, `xt` (XTest) clicks and keys, screenshots, files on disk | native window, real input |
| Frontend builds; desktop binary compiles, links and opens its launcher window (Linux Mint 22.3, WebKitGTK 2.52) | `go build .`, manual launch | build, native window |

## Not yet proven

- One uninterrupted manual run of the full desktop acceptance journey,
  including folder selection and live preview. The recorded Linux native
  runs cover editing/export and live preview separately.
- Native Windows/macOS and signed distributions. Docker runtime mode uses
  host networking (Linux; Docker Desktop needs host networking enabled).
- Cold offline errors were verified in the runtime and the Chromium Studio
  error panel. The offline panel was not exercised in native WebKitGTK.
- Joomla export is not delivered yet. WooCommerce payments and live orders were
  intentionally not exercised.

## Bugs found by verification and fixed
- **Quitting the browser shell could leave a live site running** (found when stopping the app with your project's site up): Wails returns from Run on SIGTERM while its shutdown hook still runs, so the process could exit first. Shutdown now runs once and is waited for. `verify:server` used to stop the site before quitting, so it could not see this. It now quits with a site running and checks the container before and after.
- **Two browser checks run together deleted each other's traces** (found when `verify:e2e` ran during `verify:server`): Playwright empties its output folder at start, and both used `frontend/test-results`. Each harness now has its own folder (`PW_OUTPUT_DIR`).
- **Back stepped through canvas versions instead of leaving Studio**: each canvas reload added a browser-history entry (found by the new Back test). The canvas now reloads with `location.replace`.
- The canvas and WordPress used different site-title fonts and button shapes. Both now map the same token roles and explicit button styles. The browser check also caught WordPress paragraph margins overriding the shared layout gap, which the compiler now leaves to Global Styles.
- The HTML renderer nested page landmarks, and its skip link changed the URL fragment without moving keyboard focus. The main landmark now wraps the primary template content and receives focus on skip-link activation. Unit tests cover the shipped pages and an alternate nested template.
- **Pages built in Studio never reached the live site** (found by running the app): the live preview got only the theme, so the front page showed WordPress's sample post and menu links led nowhere. Live builds now carry the pages and the companion plugin syncs them.
- **A failing folder dialog did nothing**: the error was thrown away, so the button looked dead (found in the browser shell, possible on desktop too). Errors now show in the wizard.
- A typed or odd project location could have been created with all its missing parents. Missing and relative locations are now refused.
- A fixed live-preview port that was already taken failed only after a 2-minute timeout. The runtime now checks the port first.
- The live site was reported ready before Playground's blueprint had activated the theme (WordPress answers HTTP early). The runtime now also waits for the CLI's ready line.
- The file-writing tool decoded `-` escape sequences in Go source into literal `--`, which would have let a menu label end a WordPress block comment. Escapes are now built from a backslash constant, and a test asserts the escaped output.
- The validator joined child node paths with `.` while preview marks used `/`; issues could not select their node. One scheme now, with a test.
- Plugin starter personalisation corrupted block.json when a name contained a double quote. Fixed earlier, with a test.
- Zips were mode 0600. Now 0644, with a test.


## Phase 4 speed (merged in #25, 16 December 2026)

- **PERF-01/05/07:** metadata-only inventory and canvas ranges (`cdb44e2`),
  streamed ZIP/folder exports (`6525798`), stable live media (`39724f0`)
  and content-addressed bounded thumbnails (`0861b81`). The real browser
  reopened Media without transferring thumbnail bytes and still inserted
  the untouched original.
- **PERF-02/03/04:** the visible-draft projection (`7d05dea`), immutable
  property edits (`174504f`), windowed page outline (`95db305`) and
  separate ribbon presentation/actions preserve routes, keyboard navigation
  and undo. The 300-page typed request is 28,220 bytes. The 1,000-page
  fixture displayed its heading in 607 ms locally.
- **PERF-06:** static output (`7d705d5`) declares intrinsic dimensions and
  emits responsive source alternatives. A 390 px/DPR2 Chromium visitor
  loaded ten images in 884,714 encoded bytes. Theme image dimensions
  (`1fc36f7`) were verified against actual Node/WordPress guest output
  without changing editable blocks or WordPress's native attachment behavior.
  The hosted static crawl checks dimensions of supported shipped formats.
- **PERF-08:** run `wails3 task verify:perf`. Latest strict local evidence
  includes 171,391 gzip JS bytes at startup with the ribbon
  snapshot and sidebar eligibility changes, an 11.2 ms visible/17.1 ms render response peak across
  12 real Inspector inputs with no Chromium long task (50 ms or longer), and 9.83/12.14/11.75 MB of isolated Go
  process RSS for editor/export/live on the 478 MiB fixture. The two
  required CI paths test compressed startup and backend memory and serial browser
  responsiveness respectively. These are not installed GUI memory figures.
- The exact #25 candidate passed all 11 hosted checks, including the real
  Linux native smoke. The verified main merge is `f8e38bb`. Windows/macOS
  compile checks are not clean installation tests.

## Phase 5 ribbon checkpoint (DEV-RIB-02)

- Container owns layout and nesting; Elements owns individual content
  including separators; Components owns ready-made sections, parts,
  tables and forms. The old internal tab and command IDs are unchanged,
  and Alt then I continues to open the renamed tab.
- The Wave separator remains an editable `hr`. Decorative Wave remains
  an SVG shape. Browser checks cover that distinction, saved separator
  height, tab ownership and keyboard access in French at 1024, 1366 and
  1920 px. Hosted and clean-install evidence are tracked separately.
- The selection shows at most two ribbon contexts at once. Element-specific
  tools take priority, while the contextual tab an author deliberately
  opened stays available. Table cells offer Design and Layout without
  displacing the current permanent tab. Regression tests first observed
  three contexts for a heading and five for a table cell.

## Phase 5B image-and-text checkpoint

The image and copy stay editable across seven arrangements (left, right,
above, below, behind, overlapping and wrap). The layout strip can change
position by keyboard and offers 30/70 to 70/30 presets plus intermediate
ratios on width-sharing layouts. The composition stays in normal source
order and stacks on a phone. Its native Image, Group and copy blocks
compile for WordPress/WooCommerce; Drupal's theme-only export reports
authored page/part content as omitted, not as an installed composition.
Fresh hosted, full browser and installed-alpha evidence are tracked
separately.

### Phase 5C candidate: ready-made sections

Components → Section library previews native editable sections with the
current site's styling, or compares an original palette without saving a
change. Sixteen categories have eight common arrangements, shown at
desktop and phone widths; they are not 128 specialized sliders, forms or
collection behaviors. Inserts and rearrangements remain undoable. The
arrangement preserves authored slot nodes and extras. Placeholder copy is
editable, explicitly reviewable and identified before publication.
The exact hosted native, compatible/unsupported target and stock CMS
round-trip checks are the merge gate. DEV-SEC specialized, collection,
advanced media and team-library stories are not counted complete by this.

#### DEV-SEC-09 candidate: form, slideshow, badge and second action

The Section library uses existing portable Contact Form and Slideshow
nodes. Preview never submits a form or enables canvas scripts. An optional
badge is ordinary editable text; an optional outline action uses a different,
published same-language destination. Arrangement retains the authored
nodes rather than rebuilding a preset. Published fade slides move focus
back to the scroll strip if their active link disappears and immediately
exclude inactive actions from keyboard navigation. Without scripts, links
and native scroll snap remain available.

Local real Chromium covers the initial and optional compositions, French
keyboard use at 1024/1366/1920 px, save/reopen, arrangement/undo/redo, and
the standalone export with and without scripts. Static HTML reports no
contact delivery; WordPress and WooCommerce use their existing fallback
and optional contact plugin. Drupal explicitly omits page content. Stock
WordPress and WooCommerce, full native desktop and fidelity jobs must
pass on the exact candidate before merge; this is not installed-alpha proof.

#### DEV-SEC-11: verified Pricing comparison (#33)

Merged as `85ada9e`. Two–five editable plans preserve a single ordered
feature list. Static HTML supports the keyboard billing switch; WordPress
and WooCommerce retain both prices in native editable, scoped Table rows.
Drupal reports the content omission. Both exact hosted CI suites, the real
stock CMS fixtures, and the native desktop gate passed. The native gate
included 20 fast and four queued-close save receipts. This is not an installer.

#### DEV-SEC-22 candidate: Gallery editing and portable export (#34)

The Gallery authoring flow retains 30 local images, captions, alt text,
crop and order across Grid, Masonry, Mosaic, Slider and Filmstrip. The
preview is scriptless and does not write the document. Local Chromium
exercises import, save/reopen, changing an existing section, and the real
static export viewer by keyboard, pointer and touch. Without JavaScript,
the linked source photo remains available. Do not read this as CMS parity:
the authored scope appears as a single export capability. WordPress and
WooCommerce keep editable native Images in order, without the five layouts,
crop or viewer; Drupal reports the omitted gallery content. Stock exact
candidate and native window checks are required before merge.


#### DEV-DIV-01–05/08 candidate: Divider gallery

Elements → Dividers offers sixty distinct site-coloured specimens in six
families with light/dark samples and keyboard comparison. Cancel does not
write. Insertion and replacement are undoable; compatible authored
dimensions, margin and tones survive replacement. Static output includes
native/decorative semantics, responsive spacing, shaped edges and typed
text/icon/local-image centers without scripts. Old separators and waves
are unchanged. Destination reports describe native WordPress/Woo
Separator and base Spacer fallback with separately editable center
content, and Drupal theme-only omission. Hosted and installed-alpha
verification are separate.

#### DEV-CON-03 candidate: portable Grid

Container → Add container → Grid supports a 12 × 12 mouse/keyboard picker
and exact labelled dimensions. Preview and Cancel do not change the
document. Ordinary nodes live in normal selectable cells. The grid dimensions
and Convert to controls live in the existing Layout inspector. Expanding
keeps coordinates; shrinking populated or styled cells requires a choice
and keeps their original wrappers in the nearest remaining cell. Undo
retains the complete old structure. Static pages keep chronological
reading order at mobile, tablet and desktop widths. WordPress and WooCommerce
export an explicitly reported vertical stack of editable core Groups;
Drupal does not install authored grid cells. Exact installed-alpha evidence
is still separate. Existing row splitter snapping, cross-row drag and the
unimplemented container families are not marked done by this feature.

#### DEV-LST-02/03/04 candidate: native nested lists

Format → List nesting moves selected items in and out, with six levels.
During in-canvas list writing, Tab/Shift+Tab apply a valid structural change
without replacing sibling text. Standard focus travel remains when a move
does not apply. A focused inline field only changes that item's own words.
Every list can set its own marker; supported ordered formats include
decimal, leading zero, alphabetic and Roman, with start and reverse controls.
RTL reverses directional glyphs. Static output keeps native `ul`/`ol`/`li`
in reading order; WordPress/WooCommerce keep editable nested blocks, and
Drupal omits authored list content. This does not claim customizable image
markers, automatic inference from pasted documents, indicator geometry,
or private installed-alpha verification.
