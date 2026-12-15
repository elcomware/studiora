# UI and UX audit

Audited on 15 December 2026. Nothing in the app was changed. Every finding was checked twice:

- on `main` at `ed8de89` (Studiora 0.1.1), where the descriptions and line numbers below come from;
- on the active branch of draft PR #19, `dot/studio-wizard-dogfood` at `f93b8e0`. [Its state is listed first](#state-on-the-active-branch). Several findings are already solved there. **Do not build those again.**

This file is for the agent that will fix the issues. Each finding says what a person experiences, the evidence, what to change, and how to know that it is done. The companion files are [AUDIT-PERFORMANCE-MAINTENANCE.md](AUDIT-PERFORMANCE-MAINTENANCE.md) and [USER-STORIES.md](USER-STORIES.md).

## State on the active branch

Checked at `f93b8e0` with the same steps.

| ID | State | What is left |
|---|---|---|
| UX-01 | **Mostly fixed.** Headings and paragraphs are edited on the canvas; elements move by a handle or by "Move to…" | List items, quotes, buttons and table cells; dragging by the element itself; Alt+arrow |
| UX-02 | **Mostly fixed** for images | The same for video and logo, a visible placeholder, and DATA-08 |
| UX-03 | **Fixed.** Nothing is out of reach at 1,024, 1,366 and 1,440 px in English | Add the test, and run it in French too |
| UX-04 | **Open** | All of it |
| UX-05 | **Fixed in the Phase 3 draft.** The action strip is separate from the editable page. | Physical center clicks on four dense blocks at 1024/1366/1920 px; hosted gate pending. |
| UX-06 | **Fixed in the Phase 3 draft.** Five editable hero patterns and layout parity for authored section heights. | Go-backed Chromium compares a populated hero and 420/18/22 px empty sections against actual static export; hosted gate pending. |
| UX-07 | **Verified in the Phase 3 draft (Chromium).** Two F6 presses reach the canvas. | Wide/narrow command traversal, one outline entry, arrow keys and Alt tab tips are covered; native key delivery is not asserted by this browser fixture. |
| UX-08 | **Verified for Phase 1 save and conflict flows** | Retry, explicit Save and conflict review preserve the draft and give a next step. |
| UX-09 | **Mostly fixed.** Selection tabs appear only when they apply | Tabs for Image, List and Divider. See ADR 0016 |
| UX-10 | **Partly fixed.** A "Page regions" button | The outline still leaves out the header, the hero and the footer |
| UX-11 | **Verified in the Phase 3 draft (Chromium).** The canvas remains fixed across tab changes. | Browser geometry at 1024/1366/1920 px, and the save-slot geometry with the settings dialog open. Hosted gate pending. |
| UX-12 | **Mostly fixed.** The real size is now shown apart | Round "28.7969px" |
| UX-13 | **No axe violations in the Phase 3 Chromium matrix.** | Launcher, wizard, Studio/Inspector, File, project overview and thirteen editor surfaces have automated coverage; not an exhaustive audit of every possible dialog state. |
| UX-14 | **Ribbon and live-preview feedback fixed and tested.** All 13 reported labels are localized. | Tested French command finder and typed Go-origin preview guidance; remaining interface permutations and other back-end error families are not all audited. |
| UX-15 | **Fixed in the Phase 3 draft.** Localized guidance, separate diagnostics, and a download choice before starting. | Cold/warm prerequisite checks and English/French Chromium consent/error flows; exact native gate pending. |
| UX-16 | **Merged in #23 (`e18a828`).** The report groups repeat entries, shows their locations, and offers export-folder and next-step actions. | Report unit tests, Go-backed Chromium flow and native opener boundary test |
| UX-17 | **Partly fixed.** Seven list markers, a wave divider, hero patterns, expandable sections, a template gallery | Image with text in all positions, ready-made sections, a divider gallery, grid and rows, nested lists |
| UX-18 | **Mostly fixed.** One setup screen that opens the editor | Start with a designed starter, remember the folder, offer a folder chooser in server mode |
| UX-19 | **Open** | All of it |
| UX-20 | **Fixed** | |
| UX-21 to UX-23 | **Open** | All of it |
| UX-24, UX-25 | Not checked again | |

## Summary

This describes `main`. The base is good: a calm look, honest "planned" labels, a real canvas, undo, a command finder, and a design that stays neutral. Three things keep it from feeling premium:

1. **The canvas is for looking, not for working.** Text cannot be typed there and nothing can be dragged.
2. **The ribbon does not fit.** It needs 1,474 px in the browser, so on a common 1,366 px laptop the way back, Help and the live preview are off the screen.
3. **Adding things disappoints.** An image is invisible, a hero is an empty strip, and a YouTube element stops the project from saving.

| Severity | Findings |
|---|---|
| High: blocks or misleads people | UX-01 to UX-08 |
| Medium: slows or confuses | UX-09 to UX-19 |
| Low: polish | UX-20 to UX-25 |

## How it was tested

- The real app in server mode in Chromium, at 390, 820, 1024, 1366, 1440 and 1920 px, in English and French. The native Linux window was opened at 1440 × 900.
- A website was created with the Simple business starter. Every ribbon tab was opened, ten kinds of elements were added, and the site was exported to all four targets.
- Accessibility was checked with axe 4.11.1 on five screens and by keyboard.
- **Not tested:** a screen reader, Windows, macOS, the running live preview, and real users. Watch five people build a page before and after the High fixes.

## High

### UX-01 · Nothing can be typed or moved on the canvas

**Experience.** People click a heading and start typing: nothing happens. Double-click: nothing. They drag it to the other column: nothing. Text is edited in a small box on the right, and moving needs arrow buttons.

**Evidence.** There is no drag code in `frontend/src`, and the only editable text is in the inspector (`richtext.tsx:292`). ROADMAP M2 lists canvas dragging as open.

**Fix.**
1. Double-click or Enter on a heading, paragraph, list item, quote, button or table cell edits it in place. Reuse the inspector's rich-text rules. Esc leaves.
2. Drag an element by its body, with a line that shows where it will land. The same drag works in the outline.
3. Every drag has a keyboard command: Alt+arrow moves among neighbours and into the next column.

The canvas stays free of script: the parent window already handles its clicks, and can do the same here.

**Done when** a person can change a heading and swap two columns without touching the inspector, and can do both by keyboard. Stories: JOE-EDS-01, DEV-CAN-05, DEV-CAN-14, DEV-CTD-05.

### UX-02 · New images and videos are invisible and can be published broken

**Experience.** Add Image puts a dot of 0 × 0 px on the page. The field says `https://`. The app reports "All changes saved" and later exports a broken picture without a warning.

**Fix.** Show a placeholder of the normal size with "Choose a picture", and open the media window at once. Accept a dropped file. Name unfinished elements before export. The technical part is DATA-08.

**Done when** an empty image is clearly visible in the editor, never appears on the site, and is named in the export window. Stories: DEV-SEC-28, DEV-EXP-03, DEV-MED-01.

### UX-03 · The ribbon row runs off the screen

**Experience.** In the browser the tab row needs 1,474 px. What people lose:

| Window width | Out of reach |
|---|---|
| 1,440 | half of "← Projects", and Help |
| 1,366 | "← Projects", Help and Live preview |
| 1,024, the smallest supported | also Undo, Redo, the save state, and the Editor and Table tabs |

In French it needs 1,638 px. There is no scroll sign. "Widget areas" breaks into two lines and makes the row uneven. The desktop window has a separate title bar and shows everything at 1,440 px.

**Fix.**
1. Use the title bar in both modes: back, save state, undo, redo, live preview, help.
2. Keep tab names on one line. Below a set width, move the last tabs into a "More" menu.
3. Within a tab, shrink groups step by step: large icons, small icons, then one button per group.
4. Show Format, Editor and Table only when they apply (UX-09). That alone saves about 190 px.

**Done when** every command can be reached at 1,024 px in English and French, checked by a test that measures each button. Stories: DEV-RIB-01, DEV-RIB-06.

### UX-04 · Adding a YouTube video stops the project from saving

**Experience.** One click on "Add YouTube or Vimeo" brings a red bar: "Not saved: 1 problem to fix. embed needs "video"". The canvas still shows the element selected before. Until an ID is typed, no work in the whole project is saved.

**Fix.** Save unfinished designs and mark the element as unfinished. Block only the export. Ask for the normal link and take the ID from it. Say: "Paste the link of your video."

**Done when** any element can be added and left empty with the rest still saving, and pasting a YouTube or Vimeo link works. Stories: DEV-MED-07, DEV-MED-12.

### UX-05 · The floating buttons cover the neighbour

**Phase 3 evidence.** The pre-fix browser fixture selected a divider and
physically clicked the heading's center at (464,305); the host's Move button
received that click. With a fixed action strip beyond the page viewport,
the same test selects four adjacent blocks at three window widths, without
opening a dialog or moving the viewport. Explicit Add still works.

**Experience.** The small "+ and bin" bar sits above the selected element, on top of whatever is there. A click on the heading above a divider hits "+" and opens the Add window. The bin is in the same place.

**Evidence.** `frontend/src/studio/CanvasActions.tsx:48`. It happened during the test: selecting "What we do" after adding a separator below it opened "Add container".

**Fix.** Place the bar outside the selected element where there is free space, or at the edge of the canvas. Let clicks that start on a neighbour reach it. Put delete last, with a gap.

**Done when** a test selects each element of a dense page in turn by clicking its middle and never opens a window. Story: DEV-CAN-03.

### UX-06 · "Add hero section" adds an empty strip

**Phase 3 evidence.** The real static export established heights of 420, 18
and 22 px for three authored empty containers. The old editor showed 34 px
for all three. Its empty hints now sit below authored styles; an explicit box
height also disables the unrelated editor minimum. A separate browser check
found three hero choices before the fix and tests all five entries and both
new layouts after it. Static export and the editor agree for a populated
Statement hero as well. The existing single Add label stays intact.

**Experience.** The button is called "Add Add hero section". It inserts an empty box that looks 34 px high, with no heading, text or button. On the published site the same box is 60% of the screen height, so the canvas and the site disagree.

**Evidence.** Measured: 34 px with the editor's helper styles, 613 px without them. Generated styles sit in CSS layers, and the helper styles in `Canvas.tsx:16` sit outside, so they always win. This affects **every empty container with a set height**.

**Fix.**
1. Put the helper styles in a layer below the design's own layers.
2. Insert a real hero: heading, text, button and background, with a choice of five arrangements.
3. Remove the second "Add": the label in `tabs.ts:477` already has it, and `Ribbon.tsx:217` adds another.

**Done when** a hero looks finished after one click and has the same height on the canvas and in the static export. Stories: DEV-SEC-09, DEV-CON-11.

### UX-07 · Keyboard users need 47 steps to reach the page

**Phase 3 evidence.** Before the fix, Insert exposed 24 sequential command
stops and the visible outline exposed four row stops; Alt did not reveal any
letters. Chromium now verifies one sequential entry for each command or row
collection, arrow/Home/End movement, Enter activation, accessible compact
groups with Escape, and choosing a tab using its visible Alt cue. Existing
search and add buttons remain keyboard-accessible. The separate F6 case moves
from File to Outline to the editable canvas, then back with Shift+F6.

**Experience.** Arrow keys do not move between ribbon tabs, so Tab must pass each one and each command. It takes 47 presses from File to the canvas.

**Evidence.** `Ribbon.tsx:122` uses the tab role without the arrow-key behaviour that the role promises. `Outline.tsx` has no arrow-key handling either.

**Fix.** One Tab stop for the tab row, one for the commands, one for the outline; arrows move inside. F6 jumps between ribbon, outline, canvas and inspector. Alt shows letters for the tabs.

**Done when** the canvas is at most 6 Tab presses or 2 presses of F6 away, and the ribbon passes the WAI-ARIA tabs pattern. Stories: ACC-EDIT-01, ACC-EDIT-02.

### UX-08 · Saving problems leave people alone

**Current evidence (#22).** Go-backed tests cover retry, File → Save after exhausted retries, Ctrl+S, both conflict choices, Undo and History recovery. Broader copy-details and power-cut story requirements are not closed.

**Experience.** "Save failed" comes with a technical sentence such as "folder is not a Studiora project", and Save then does nothing. "Changed elsewhere" offers only Reload, which destroys the person's work. Ctrl+S does nothing in Studiora, and in a browser it opens the browser's own save window.

**Fix.** See DATA-03 and DATA-04. Add Ctrl+S. Say what happened, that the work is still here, and what to press.

**Done when** both cases can be solved by someone who has never seen them, with no loss. Stories: DEV-RIB-25, DEV-VER-01, MIX-DVED-04.

## Medium

### UX-09 · Selecting something does not bring its tools

Selecting a heading leaves the General tab open, so fonts and favicons stay on top. Format, Editor and Table are always there, coloured red, and open an empty panel. People learn to ignore them.

**Fix.** Show these tabs only when they apply. Open the matching tab on selection, unless the person has just picked another one. Use the accent colour, since red reads as an error. Add tabs for Image, List, Divider and Container. Stories: DEV-RIB-03, DEV-TAB-08 to DEV-TAB-12.

### UX-10 · The outline hides half of the page

The structure shows only what belongs to the page, here one "Columns". The header, the blue hero and the footer are on the canvas but not in the list. A click on the hero selects something in "Template: Front page", and a change there affects other pages without a warning.

**Fix.** Show the whole visible page: Header, the template's parts, Page content, Footer. Mark shared parts with a colour and a label such as "Used on 3 pages". Say it once when such a part is first edited. Stories: DEV-CAN-13, DEV-CMP-02.

### UX-11 · The layout jumps

**Phase 3 evidence.** Insert and Page regions shifted the canvas by
10.39 px at all three measured widths. Moving state to the settings dialog
also shifted Undo by 108 px in desktop chrome. A fixed 92 px command row
with two-line labels and a reserved localized save slot address the causes.
The regression checks the canvas offset and command bounds, plus Undo and
canvas positions while the settings dialog owns the save message.

The ribbon is 92 px high on some tabs and 101 px on others, so the canvas moves when the tab changes. The save text disappears while a window is open, which shifts the tab row by 42 px.

**Fix.** Fix the ribbon's height, limit labels to two lines, and reserve room for the longest save text. **Done when** switching through all tabs moves the canvas by 0 px.

### UX-12 · Max width and Max height show values that are not set

For a heading with no limits, the fields show "344px" and "28.7969px" in grey. This is the current size and not a limit (`StyleEditor.tsx:173`). The plus and minus buttons then start from it and create a limit by accident.

**Fix.** Show "None". Put Max and Min behind "More", and open the group that matters for the element: text first for headings, size first for images. Round to whole pixels. Story: DEV-RIB-20.

### UX-13 · Grey text is too pale

**Phase 3 evidence.** The red browser audit reproduced contrast failures in
the launcher, wizard, editor, Inspector, File and the project overview. It
also found the missing Studio heading/landmark, button names that omitted
visible metadata, and File's menu role wrapping non-menu content. The wizard
already had an h1. The green axe matrix covers 19 authoring surfaces,
keeps File's command menu inside its existing dialog, and verifies that
outline metadata still reaches the accessible description. The scriptless
visitor iframe is not part of the authoring chrome audit. This is not yet
a claim about every window configuration, forced colors or screen readers.

| Text | Contrast | Needed |
|---|---:|---:|
| Ribbon group names (`styles.css:336`) | 3.25 | 4.5 |
| "Recent" on the start page | 3.45 | 4.5 |
| Help text on a selected card | 4.44 | 4.5 |
| "All changes saved" (`styles.css:328`) | 4.47 | 4.5 |

The wizard and Studio also have no main heading, and the ribbon is outside all page regions. **Fix.** Use `#5f6b7a` or darker for small text, and add the heading and region. **Done when** axe finds nothing on the start page, wizard, Studio, inspector and every window, as a test. Stories: ACC-EDIT-03, ACC-EDIT-06.

### UX-14 · French is not finished

**Phase 3 evidence.** All 13 reported labels failed a French dictionary
regression on the baseline. The added captions now pass, with English names
retained for search. The Go-backed Chromium check switches the interface
in Preferences, opens the command finder, and verifies all 13 French
labels while the authored site remains English. It also visits every
visible ribbon tab and the settings, templates, hero, source, File/History
and export windows in French. The preview fixture proves French guidance
for a real typed backend contract; other error families and rarely used
window permutations are not claimed.

These ribbon labels stay in English: 2 cells, 3 cells, 4 cells, Footer columns, Social icons, Arrows and dots, Fixed, Overlay on phones, Select header, Select menu, Select footer, Submenus, Timing. Messages from Go are English too.

**Fix.** Translate them, and add a test that opens every tab, window and error in French and finds no text from the English list. Story: JOE-ONB-11.

### UX-15 · The live preview error speaks to engineers

**Phase 3 evidence.** The red browser fixture received the cropped summary
`node` when the diagnostic contained colons, and a cold result went directly
to startup instead of offering a choice. The author now sees a localized
problem, supported tools and what to do next, with the raw detail folded away.
A side-effect-free preflight checks prerequisites and local cache evidence.
Download now authorizes startup; Later never calls it. A real estimate is
shown if supplied, otherwise the size is explicitly unknown. The runtime
test verifies that the preflight does not write/migrate cache files, and the
browser exercises English and French. Runtime installation and download
progress are not added here.

A person without the needed tools reads: "the WordPress live preview needs Node.js 24.18 or newer, or Docker (found node "v22.23.5"; docker". The sentence is cut there because the window splits the text at the first ": " (`LiveErrorPanel` in `Studio.tsx`).

**Fix.** Send a title, an explanation, a next step and the details as separate fields. Say: "The live preview needs one more download (about … MB). Download now / Later." Check this before the button is pressed. Stories: ADP-RUN-02, ADP-RUN-03.

### UX-16 · The export report repeats itself and uses inside words

For Drupal the same sentence appears three times for pages, twice for parts and three times for templates, with no names. "Native Twig regions" and "block theme" mean nothing to most people. After the export there is no button to open the folder or read the next steps.

**Fix.** Group equal entries with a count, name the pages, and use three groups: works, needs a step from you, left out. Let each entry lead to its element. End with "Open folder" and "What to do next". Stories: ADP-CAP-02, DEV-EXP-02, DEV-EXP-07.

### UX-17 · The galleries are thin

- **Containers:** stacked, horizontal and centred groups have the same icon. There is no grid, no row count and no wrapping.
- **Dividers:** one element with three styles.
- **Lists:** bullets or numbers. No other indicators and no second level.
- **Sections:** no ready-made sections, and no image-with-text.

These are the owner's main wishes. The list describes `main`. **Fix.** Draw each container as a small picture first, which is quick. Then build in this order: image with text, sections, list indicators, dividers, grid. Stories: DEV-CON, DEV-ROW, DEV-DIV, DEV-LST and DEV-SEC. Each needs a neutral schema and an answer from every adapter.

### UX-18 · Starting takes too many steps

The wizard asks for the CMS in step 3, before people have seen anything. Blank is chosen by default, although a starter gives a better first minute. In server mode the folder must be typed as a full path, such as `/home/you/Sites`. After "Create project" comes a page with technical facts, and Studio needs another click.

**Fix.** One screen: name, starter and folder, with the CMS set to a sensible first choice that can be changed later. Start with a designed starter. Remember the last folder and offer a folder chooser in server mode. Open Studio directly. **Done when** a new person sees their own site in under 60 seconds. Stories: JOE-ONB-01 to JOE-ONB-06, DEV-PRJ-01.

### UX-19 · Pictures are chosen by file name

The image field is a list of names without pictures. With 80 photos it cannot be used. **Fix.** Open the media window from the field, with previews, search and newest first. Story: EDT-MLB-01.

## Low

| ID | What | Fix | Stories |
|---|---|---|---|
| UX-20 | Two commands do nearly the same: "Add Columns" and "Add columns…" | Keep the second | DEV-ROW-01 |
| UX-21 | Labels differ in style: "Add Copyright" beside "Credit"; options in lower case such as "left", "stack", "constrained" | One rule: verbs on buttons, sentence case, plain words such as "Centred" | DEV-PRM-05, DEV-CON-05 |
| UX-22 | In the Simple starter, the hero heading is centred and its button is on the left | Align both | JOE-ONB-02 |
| UX-23 | No dark or high-contrast look for the editor | Add both through the existing colour variables | DEV-RIB-18 |
| UX-24 | Below 1,024 px the panels cover the canvas. On a phone, server mode cannot be used | Fold the panels by default below 1,200 px. Say clearly that phones are not supported yet | DEV-TCH-01 |
| UX-25 | Tooltips repeat the label | Add the shortcut and one line on what the tool does | DEV-RIB-04 |

## What is already good

Keep these as they are:

- Real starter pictures, drawn by the same engine as the canvas.
- Rulers, guides, grid, device widths and right-to-left preview in one place at the bottom.
- The column layouts drawn to scale in the inspector.
- Unbuilt things are shown as planned, with the milestone.
- The command finder, the version history with compare, and the shared library.
- Embeds that ask the visitor first.

## The ribbon: decided

On 15 December 2026 the owner chose a ribbon led by **tools**, where the selected element brings its own tab. The earlier goal was to copy the region tabs of the TemplateToaster reference. The decision and its rules are in [ADR 0016](adr/0016-tool-led-ribbon.md). PR #19 already goes this way, so build on it.

## Order of work

This order starts from the active branch.

1. UX-08 with DATA-03, DATA-04 and DATA-05.
2. UX-04, UX-05 and the rest of UX-06. Small changes that remove the worst surprises.
3. The rest of UX-02, with DATA-08.
4. UX-07, UX-11, UX-13 and UX-14, each with its test.
5. UX-15 and UX-16.
6. UX-10 and the rest of UX-09, following ADR 0016.
7. UX-17: image with text, ready-made sections, divider gallery, grid and rows, nested lists.
8. The rest.

After each step, run `verify:e2e`, take the look captures (`e2e/look.spec.ts`) at 1,024, 1,366 and 1,920 px, and record the evidence in STATUS.md.
