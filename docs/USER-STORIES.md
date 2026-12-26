# Studiora user stories

**1,114 stories · one design, any CMS**

Version 2 · 15 December 2026 · implementation snapshot audited at `f93b8e0`; see [STATUS](STATUS.md) for later evidence and the merged PR #19.

Studiora is a visual builder. People design a site once, in a form that belongs to no CMS. An **adapter** then turns that design into native parts for one CMS. Today there are adapters for WordPress, WooCommerce, Drupal and static HTML. Joomla is planned, and more will follow.

These stories describe what people expect from the whole product. They name no CMS, because each one must hold for every CMS that has an adapter or will get one.

## The rule for every CMS

> A design feature works on the CMS, or the export report says that it does not, and what to do instead. It is never dropped in silence.

So a story marked **Every adapter** is finished only when:

1. the neutral design can express it, with validation and a contract entry;
2. Studio offers it, and the canvas shows it;
3. **every registered adapter** compiles it or reports it;
4. a fresh install of each supported CMS proves it.

## How to read a story

Each story names who wants something, when, what and why. *How it works* is the acceptance test. The look and feel line at the top of a group applies to all stories in it.

**Priority:** **Must** is needed for an honest 1.0. **Should** is expected of a premium product. **Could** comes when the rest is solid.

**Where it belongs:**

| Label | Meaning |
|---|---|
| Studio | The editor and the neutral core. The same for every CMS. |
| Every adapter | Changes the output, so each adapter must compile or report it. |
| CMS runs it | Content, people, orders and messages live in the CMS. Studiora designs the place, and the adapter connects it or reports it. Studiora never stores this data. |
| App | The desktop, server and mobile shells, installing, backup and updates. |
| Later service | Needs accounts or hosting that Studiora does not have today. |

**Status on 15 December 2026:**

| Status | Meaning |
|---|---|
| Built | It works. I saw it run, or STATUS.md holds evidence. |
| Partly built | A useful part works, and the story asks for more. |
| Missing | I found nothing. |
| Planned | Already on the ROADMAP. |
| Not checked | I could not judge it. |

## For the agent that verifies

The status is a first reading from the code, the docs and using the app, on the active branch. `main` is behind it. Treat it as a claim to test.

1. Work through one group at a time. Test the *How it works* line in the running app.
2. Tick a box only when the whole line is true for every registered adapter. Put the evidence in STATUS.md with the story ID: unit test, browser, real CMS or native window.
3. If the status is wrong, correct it here in the same commit.
4. Keep IDs fixed. Never reuse one.
5. A new design feature follows "How a feature lands" in [HANDOFF.md](HANDOFF.md).
6. Fix the findings in [AUDIT-PERFORMANCE-MAINTENANCE.md](AUDIT-PERFORMANCE-MAINTENANCE.md) and [AUDIT-UI-UX.md](AUDIT-UI-UX.md) before building new features. DATA-01 to DATA-05 come first, because user work is at risk.

## Where Studiora stands

| Where it belongs | Built | Partly built | Missing | Planned | Not checked | Total |
|---|---:|---:|---:|---:|---:|---:|
| Studio | 13 | 85 | 190 | 0 | 3 | 291 |
| Every adapter | 30 | 124 | 230 | 14 | 9 | 407 |
| CMS runs it | 0 | 18 | 173 | 28 | 0 | 219 |
| App | 8 | 12 | 34 | 10 | 0 | 64 |
| Later service | 1 | 6 | 126 | 0 | 0 | 133 |
| **All** | **52** | **245** | **753** | **52** | **12** | **1,114** |

### What the adapters do today

| | WordPress | WooCommerce | Drupal | Static HTML | Joomla |
|---|---|---|---|---|---|
| Can be a project's home | yes | no, export only | yes | yes | planned |
| Look: colours, fonts, spacing | yes | yes | yes, as CSS | yes | planned |
| Header, footer and page layouts | yes | yes | yes | yes | planned |
| Pages and menus | separate content package | separate content package | separate content module | yes | planned |
| Posts and lists of posts | yes | yes | no, reported | canvas only, reported | planned |
| Forms that send | optional plugin | optional plugin | Drupal's contact form; others open the visitor's mail app | no, reported | planned |
| Shop pages | no, reported | yes | no | no, reported | planned |
| Language, direction, favicon | used or reported | used or reported | reported where the theme cannot set them (DATA-07, #23) | yes | planned |
| Live preview | yes | no | no | canvas | planned |
| Coverage guard in the tests | yes | **no** | **no** | yes | planned |

Part 2 holds the stories for the adapters themselves. Start there when you add a CMS.

## The owner's main wishes

| Wish | Stories | Today |
|---|---|---|
| A clear ribbon, like InDesign | DEV-RIB-01 to DEV-RIB-28, DEV-TAB-01 to DEV-TAB-12 | The tool-led ribbon baseline landed in PR #19. [ADR 0016](adr/0016-tool-led-ribbon.md) records the separate Container, Elements and Components groups to verify in the ribbon phase. |
| Sections and containers, horizontal and vertical | DEV-CON-01 to DEV-CON-06 | Stacked, horizontal and centred groups |
| Number of columns and rows | DEV-CON-02, DEV-CON-03, DEV-ROW-04 | Eight column layouts and custom ones. No rows or grid. |
| Rows and columns inside a horizontal stack | DEV-ROW-01, DEV-ROW-02 | Through the Add window only |
| Prefab dividers | DEV-DIV-01 to DEV-DIV-16 | One separator with three styles, and a wave |
| Prefab sections, image with text | DEV-SEC-01 to DEV-SEC-08 | Three hero patterns, one of them image beside text |
| Lists and list indicators | DEV-LST-01 to DEV-LST-22 | Bullets with seven markers, and numbers. One level. |
| Any CMS | Part 2, DEV-EXP-01 to DEV-EXP-08 | Four adapters at different levels |
| A site that just works for the average Joe | Part 4, MIX-E2E-01 | Headings and paragraphs can be typed on the canvas. Phase 1 verifies normal save, conflict recovery and normal close. Sudden termination and the full end-to-end story are not marked built. |

## The quality bar

These rules apply to every story.

1. **Nothing is lost.** Every change is saved, can be undone, and survives a crash, a conflict and a full disk.
2. **It answers at once.** Feedback within 100 ms, and within 50 ms while typing in a 300-page project.
3. **What I see is what goes live,** on the canvas and on every supported CMS.
4. **It works offline.** Only a first download of a CMS preview needs a connection.
5. **Everybody can use it.** Keyboard, screen reader, 200% size and high contrast work. Output meets WCAG 2.2 AA.
6. **Plain words** in every interface language. The app says what happened and what to do next.
7. **Quiet looks.** Neutral surfaces, one accent colour, one spacing scale, motion between 120 and 400 ms.
8. **Clean output.** Native parts first, small files, and no script where none is needed.
9. **The owner can leave.** A project is a plain folder, and an exported site needs no Studiora plugin.

## Suggested order of work

Stage 0 is the two audits. Then build the Musts of each stage and prove them before starting the next.

| Stage | Theme | It is ready when | Must | All |
|---|---|---|---:|---:|
| 1 | Build and publish a site | A developer builds and publishes a five-page site, and a beginner gets online in one evening | 277 | 566 |
| 2 | Content on any CMS | A site with real content moves to two different CMSs and stays editable in both | 81 | 195 |
| 3 | Teams, clients and languages | An agency runs many sites with clients and translators | 25 | 127 |
| 4 | Shop, extensions and AI | Others sell and build on top of Studiora | 41 | 96 |
| Beta | Phone and tablet, in step with Wails | An owner runs the site from a phone | 4 | 13 |
| Along the way | Combined roles | Each is tested when the roles that it names are ready | 28 | 117 |

## Stories by role

| Part | Role | Must | Should | Could | Total |
|---|---|---:|---:|---:|---:|
| 1 | Developer | 179 | 222 | 19 | 420 |
| 2 | Adapter maker | 23 | 23 | 1 | 47 |
| 3 | Designer | 16 | 42 | 2 | 60 |
| 4 | Average Joe | 43 | 32 | 0 | 75 |
| 5 | Editor and author | 19 | 23 | 0 | 42 |
| 6 | Marketer and SEO specialist | 10 | 21 | 0 | 31 |
| 7 | Shop owner | 13 | 15 | 1 | 29 |
| 8 | Shopper | 9 | 5 | 0 | 14 |
| 9 | Site visitor | 14 | 24 | 0 | 38 |
| 10 | Person with access needs | 13 | 10 | 0 | 23 |
| 11 | Site member | 4 | 7 | 1 | 12 |
| 12 | Site administrator | 10 | 20 | 0 | 30 |
| 13 | Server operator | 22 | 21 | 0 | 43 |
| 14 | Agency or freelancer | 2 | 15 | 1 | 18 |
| 15 | Client | 3 | 8 | 0 | 11 |
| 16 | Extension and theme maker | 13 | 18 | 0 | 31 |
| 17 | Translator | 6 | 10 | 0 | 16 |
| 18 | Support agent | 2 | 8 | 0 | 10 |
| 19 | Studiora business owner | 5 | 11 | 0 | 16 |
| 20 | Studiora core engineer | 22 | 9 | 0 | 31 |
| 21 | Combined roles | 28 | 89 | 0 | 117 |
| | **All** | **456** | **633** | **25** | **1,114** |

## Contents

- [Part 1. Developer](#part-1-developer) (420)
  - [1.1 Ribbon, panels and workspace](#11-ribbon-panels-and-workspace)
  - [1.2 What each ribbon tab holds](#12-what-each-ribbon-tab-holds)
  - [1.3 Starting and setting up a project](#13-starting-and-setting-up-a-project)
  - [1.4 Canvas, selection and layers](#14-canvas-selection-and-layers)
  - [1.5 Exporting to any CMS](#15-exporting-to-any-cms)
  - [1.6 Containers and sections](#16-containers-and-sections)
  - [1.7 Rows, columns and grids](#17-rows-columns-and-grids)
  - [1.8 Container details that save time](#18-container-details-that-save-time)
  - [1.9 Ready-made layout patterns](#19-ready-made-layout-patterns)
  - [1.10 Dividers and separators](#110-dividers-and-separators)
  - [1.11 Prefab sections and image-with-text](#111-prefab-sections-and-image-with-text)
  - [1.12 Lists and list indicators](#112-lists-and-list-indicators)
  - [1.13 Cards, buttons, tables and text blocks](#113-cards-buttons-tables-and-text-blocks)
  - [1.14 Headers, menus and footers](#114-headers-menus-and-footers)
  - [1.15 Images, video, audio and embeds](#115-images-video-audio-and-embeds)
  - [1.16 Interactive elements](#116-interactive-elements)
  - [1.17 Reusable components](#117-reusable-components)
  - [1.18 Responsive design](#118-responsive-design)
  - [1.19 Content types and dynamic data](#119-content-types-and-dynamic-data)
  - [1.20 Forms](#120-forms)
  - [1.21 Ready-made modules](#121-ready-made-modules)
  - [1.22 Code, output and export](#122-code-output-and-export)
  - [1.23 Versions, branches and testing](#123-versions-branches-and-testing)
  - [1.24 Keyboard and speed](#124-keyboard-and-speed)
  - [1.25 The desktop app as a good citizen](#125-the-desktop-app-as-a-good-citizen)
  - [1.26 Working across desktop, browser and phone](#126-working-across-desktop-browser-and-phone)
  - [1.27 AI help for building](#127-ai-help-for-building)
  - [1.28 Building on a tablet or touch screen](#128-building-on-a-tablet-or-touch-screen)
  - [1.29 The premium feel](#129-the-premium-feel)
- [Part 2. Adapter maker](#part-2-adapter-maker) (47)
  - [2.1 Saying what the CMS can do](#21-saying-what-the-cms-can-do)
  - [2.2 Turning the design into native parts](#22-turning-the-design-into-native-parts)
  - [2.3 Moving content with the design](#23-moving-content-with-the-design)
  - [2.4 Seeing it on the real CMS](#24-seeing-it-on-the-real-cms)
  - [2.5 Adding and proving an adapter](#25-adding-and-proving-an-adapter)
  - [2.6 Extensions for a CMS](#26-extensions-for-a-cms)
- [Part 3. Designer](#part-3-designer) (60)
  - [3.1 Design tokens and themes](#31-design-tokens-and-themes)
  - [3.2 Typography](#32-typography)
  - [3.3 Colour](#33-colour)
  - [3.4 Spacing, effects and finish](#34-spacing-effects-and-finish)
  - [3.5 Motion](#35-motion)
  - [3.6 Image editing and illustration](#36-image-editing-and-illustration)
  - [3.7 Working with other design tools](#37-working-with-other-design-tools)
- [Part 4. Average Joe](#part-4-average-joe) (75)
  - [4.1 First hour](#41-first-hour)
  - [4.2 Changing my site](#42-changing-my-site)
  - [4.3 Going live and staying live](#43-going-live-and-staying-live)
  - [4.4 Hearing from customers](#44-hearing-from-customers)
  - [4.5 Using my phone](#45-using-my-phone)
  - [4.6 Help, money and trust](#46-help-money-and-trust)
- [Part 5. Editor and author](#part-5-editor-and-author) (42)
  - [5.1 Writing](#51-writing)
  - [5.2 Managing content](#52-managing-content)
  - [5.3 Media library](#53-media-library)
  - [5.4 Working with others](#54-working-with-others)
- [Part 6. Marketer and SEO specialist](#part-6-marketer-and-seo-specialist) (31)
  - [6.1 Being found](#61-being-found)
  - [6.2 Campaigns and conversion](#62-campaigns-and-conversion)
  - [6.3 Measuring](#63-measuring)
- [Part 7. Shop owner](#part-7-shop-owner) (29)
  - [7.1 Products](#71-products)
  - [7.2 Orders, payment and delivery](#72-orders-payment-and-delivery)
- [Part 8. Shopper](#part-8-shopper) (14)
  - [8.1 Choosing and paying](#81-choosing-and-paying)
- [Part 9. Site visitor](#part-9-site-visitor) (38)
  - [9.1 Using events, courses and bookings](#91-using-events-courses-and-bookings)
  - [9.2 Speed and first impression](#92-speed-and-first-impression)
  - [9.3 Reading and finding](#93-reading-and-finding)
  - [9.4 Doing something](#94-doing-something)
- [Part 10. Person with access needs](#part-10-person-with-access-needs) (23)
  - [10.1 Visiting a site](#101-visiting-a-site)
  - [10.2 Building with Studiora](#102-building-with-studiora)
- [Part 11. Site member](#part-11-site-member) (12)
  - [11.1 Account and private content](#111-account-and-private-content)
- [Part 12. Site administrator](#part-12-site-administrator) (30)
  - [12.1 People and permissions](#121-people-and-permissions)
  - [12.2 Site settings](#122-site-settings)
  - [12.3 Several sites and languages](#123-several-sites-and-languages)
- [Part 13. Server operator](#part-13-server-operator) (43)
  - [13.1 Installing and running](#131-installing-and-running)
  - [13.2 Backup and recovery](#132-backup-and-recovery)
  - [13.3 Updates](#133-updates)
  - [13.4 Watching and security](#134-watching-and-security)
  - [13.5 Publishing targets](#135-publishing-targets)
- [Part 14. Agency or freelancer](#part-14-agency-or-freelancer) (18)
  - [14.1 Running many client sites](#141-running-many-client-sites)
  - [14.2 Selling and growing](#142-selling-and-growing)
- [Part 15. Client](#part-15-client) (11)
  - [15.1 Reviewing and approving](#151-reviewing-and-approving)
- [Part 16. Extension and theme maker](#part-16-extension-and-theme-maker) (31)
  - [16.1 Building extensions](#161-building-extensions)
  - [16.2 Making themes and sections](#162-making-themes-and-sections)
  - [16.3 Marketplace](#163-marketplace)
- [Part 17. Translator](#part-17-translator) (16)
  - [17.1 Translating sites](#171-translating-sites)
- [Part 18. Support agent](#part-18-support-agent) (10)
  - [18.1 Helping people](#181-helping-people)
- [Part 19. Studiora business owner](#part-19-studiora-business-owner) (16)
  - [19.1 Licences, plans and business](#191-licences-plans-and-business)
- [Part 20. Studiora core engineer](#part-20-studiora-core-engineer) (31)
  - [20.1 Architecture with Wails 3](#201-architecture-with-wails-3)
  - [20.2 Document model and data](#202-document-model-and-data)
  - [20.3 Quality, build and release](#203-quality-build-and-release)
- [Part 21. Combined roles](#part-21-combined-roles) (117)
  - [21.1 Developer + Designer](#211-developer--designer)
  - [21.2 Developer + Average Joe](#212-developer--average-joe)
  - [21.3 Developer + Editor](#213-developer--editor)
  - [21.4 Designer + Editor](#214-designer--editor)
  - [21.5 Designer + Developer + Average Joe](#215-designer--developer--average-joe)
  - [21.6 Editor + Reviewer + Administrator](#216-editor--reviewer--administrator)
  - [21.7 Marketer + Designer](#217-marketer--designer)
  - [21.8 Marketer + Developer](#218-marketer--developer)
  - [21.9 Shop owner + Shopper](#219-shop-owner--shopper)
  - [21.10 Shop owner + Developer + Operator](#2110-shop-owner--developer--operator)
  - [21.11 Visitor + Editor](#2111-visitor--editor)
  - [21.12 Person with access needs + Designer + Developer](#2112-person-with-access-needs--designer--developer)
  - [21.13 Administrator + Operator](#2113-administrator--operator)
  - [21.14 Agency + Client](#2114-agency--client)
  - [21.15 Agency + Developer + Extension maker](#2115-agency--developer--extension-maker)
  - [21.16 Translator + Editor + Marketer](#2116-translator--editor--marketer)
  - [21.17 Member + Administrator + Editor](#2117-member--administrator--editor)
  - [21.18 Support + Average Joe](#2118-support--average-joe)
  - [21.19 Phone user + Desktop user](#2119-phone-user--desktop-user)
  - [21.20 Offline builder + Online team](#2120-offline-builder--online-team)
  - [21.21 Product owner + Core engineer](#2121-product-owner--core-engineer)
  - [21.22 Whole journeys](#2122-whole-journeys)

---

## Part 1. Developer

*Builds sites in Studiora every day. Knows HTML and CSS, wants speed, precision and clean output.*

420 stories.

### 1.1 Ribbon, panels and workspace

**Look and feel:** Calm, dense and quiet, like InDesign: 32 px controls, one accent colour, thin outline icons, no gradients, panels that remember where I left them.

- [ ] **DEV-RIB-01** · Must · Studio · **Partly built**  
  As a developer, when I open any page, I want a ribbon across the top with task-specific tabs, so that I always know where a tool lives.  
  *How it works:* Each tab shows named groups separated by thin rules, and switching tabs takes under 100 ms with no layout jump.
- [ ] **DEV-RIB-02** · Must · Studio · **Partly built**  
  As a developer, when I add something, I want separate tabs for Container, Elements and Components, so I can find the right tool without opening an oversized general Insert tab.  
  *How it works:* Container offers layout boxes and nesting; Elements offers individual text, media, lists and dividers; Components offers ready-made sections, reusable parts and structured items such as tables and forms. Each command has one home in a labelled group. Visible tools and labelled group menus remain reachable with a keyboard at 1,024, 1,366 and 1,920 px in English and French.
- [ ] **DEV-RIB-03** · Must · Studio · **Partly built**  
  As a developer, when I select something on the canvas, I want a contextual tab to appear for that kind of element, such as Container, Image, List or Divider, so that the right tools come to me.  
  *How it works:* The tab appears at the right end in the accent colour and goes away when I deselect; it never steals focus while I type.
- [ ] **DEV-RIB-04** · Must · Studio · **Partly built**  
  As a developer, when I point at any ribbon tool, I want a tooltip with its name, shortcut and one line on what it does, so that I learn the app as I use it.  
  *How it works:* The tooltip shows after 400 ms and instantly on the next tool while I keep moving.
- [ ] **DEV-RIB-05** · Must · Studio · **Built**  
  As a developer, when I need more canvas space, I want to collapse the ribbon to tab names only, so that I can work on a small laptop.  
  *How it works:* Double-clicking a tab or pressing Ctrl+F1 toggles it, and a single click on a tab then opens it as a temporary overlay.
- [ ] **DEV-RIB-06** · Should · Studio · **Built**  
  As a developer, when my window gets narrow, I want ribbon groups to shrink in steps from large icons to small icons to a single group button, so that the app still works at 1024 px wide.  
  *How it works:* Groups collapse from the least used first and nothing is ever cut off or hidden without a way to reach it.
- [ ] **DEV-RIB-07** · Must · Studio · **Partly built**  
  As a developer, when I work on a page, I want a left panel with tabs for Layers, Insert, Pages, Assets and Components, so that structure and content stay one click away.  
  *How it works:* The panel can be resized from 220 to 480 px and collapses to an icon strip.
- [ ] **DEV-RIB-08** · Must · Studio · **Partly built**  
  As a developer, when I select an element, I want a right-hand Inspector with Layout, Style, Content, Behaviour and Advanced sections, so that I can see at a glance what is customised.  
  *How it works:* Sections open and close, remember their state per element type, and show a dot when something inside has been changed from its default.
- [ ] **DEV-RIB-09** · Should · Studio · **Missing**  
  As a developer, when I have two monitors, I want to drag any panel out into its own window, so that I can keep the canvas full screen on one display.  
  *How it works:* Torn-off panels stay linked to the active page and go back to their place when closed.
- [ ] **DEV-RIB-10** · Should · Studio · **Missing**  
  As a developer, when I have arranged the panels my way, I want to save the arrangement as a named workspace, so that I can change task without moving panels around.  
  *How it works:* I get presets for Layout, Writing, Design and Code, plus my own, in a switcher at the top right.
- [ ] **DEV-RIB-11** · Must · Studio · **Missing**  
  As a developer, when I reset a messed-up workspace, I want one command that restores the default panels, so that I never get lost in my own tool.  
  *How it works:* It asks for no confirmation because it can be undone.
- [ ] **DEV-RIB-12** · Must · Studio · **Partly built**  
  As a developer, when I hunt for a command whose place I forgot, I want a command palette that finds any tool, page, setting or element, so that I never have to memorise the ribbon.  
  *How it works:* Ctrl/Cmd+K opens it in under 100 ms, it tolerates typos, and each result shows its ribbon location and shortcut.
- [ ] **DEV-RIB-13** · Should · Studio · **Missing**  
  As a developer, when I use a few tools all day, I want a quick-access strip where I can pin any ribbon command, so that my ten favourite tools are always visible.  
  *How it works:* Right-click any tool and choose Pin; the strip holds 12 items and can sit above or below the ribbon.
- [ ] **DEV-RIB-14** · Must · Studio · **Partly built**  
  As a developer, when I look at the bottom of the window, I want a status bar with zoom, breakpoint, save state, errors, connection and selected element path, so that I can check the state of my work without opening a panel.  
  *How it works:* Each item is clickable and opens the matching control.
- [ ] **DEV-RIB-15** · Must · Studio · **Built**  
  As a developer, when I follow the element path in the status bar, I want a breadcrumb such as Page > Section > Row > Column > Image, so that I can climb out of deep nesting in one click.  
  *How it works:* Clicking any part selects that parent and the canvas outlines it.
- [ ] **DEV-RIB-16** · Must · Studio · **Missing**  
  As a developer, when I have several pages open, I want document tabs with the page name, an unsaved dot and a close button, so that I can work across pages like in a code editor.  
  *How it works:* Tabs reorder by dragging, middle-click closes, and Ctrl+Tab cycles in recent order.
- [ ] **DEV-RIB-17** · Should · Studio · **Missing**  
  As a developer, when I need to compare two pages, I want a split view showing two pages or two breakpoints side by side, so that I can keep pages consistent.  
  *How it works:* The divider drags, each side scrolls by itself, and a lock button links the scrolling.
- [ ] **DEV-RIB-18** · Must · Studio · **Missing**  
  As a developer, when I pick a theme for the app, I want light, dark, high-contrast and follow-system modes for the editor interface, so that I can work at night without misjudging my design.  
  *How it works:* Switching never changes the colours of the site I am building.
- [ ] **DEV-RIB-19** · Should · Studio · **Missing**  
  As a developer, when I find the interface too large or too small, I want a density setting with Comfortable, Compact and Touch, so that the same app suits a 13-inch laptop and a tablet.  
  *How it works:* It changes control height and spacing only and leaves the canvas alone.
- [ ] **DEV-RIB-20** · Must · Studio · **Partly built**  
  As a developer, when I type into a number field in the Inspector, I want arrow keys, Shift for tens, Alt for tenths, dragging on the label, and simple sums such as 100/3, so that I can be exact without a calculator.  
  *How it works:* The unit can be typed or picked from px, %, rem, em, vw, vh, fr and auto, and an invalid value is refused with a reason.
- [ ] **DEV-RIB-21** · Must · Studio · **Missing**  
  As a developer, when I change a value by accident, I want a small reset icon beside every changed property, so that I can clean up without guessing the default.  
  *How it works:* Click resets to the inherited value and the tooltip names where that value comes from.
- [ ] **DEV-RIB-22** · Should · Studio · **Missing**  
  As a developer, when I repeat a set of ribbon commands, I want to record them as a macro and give it a button, so that I automate chores without writing a plugin.  
  *How it works:* The macro shows its steps as a readable list that I can edit or delete.
- [ ] **DEV-RIB-23** · Could · Studio · **Missing**  
  As a developer, when I want a ribbon of my own, I want to create a custom ribbon tab with my chosen tools and groups, so that my whole team can use the same ribbon.  
  *How it works:* Drag and drop in a settings screen, with export and import as a file.
- [ ] **DEV-RIB-24** · Must · Studio · **Missing**  
  As a developer, when a task runs for more than a second, I want a progress item in the status bar with a name, a percentage and a cancel button, so that I never stare at a frozen window.  
  *How it works:* The editor stays usable while it runs and the result appears as a quiet notice.
- [ ] **DEV-RIB-25** · Must · Studio · **Partly built**  
  As a developer, when something goes wrong, I want an error message that says what failed, why, and what I can do now, so that I can fix it or report it properly.  
  *How it works:* It has a Copy details button and never shows only a code.
- [ ] **DEV-RIB-26** · Should · Studio · **Partly built**  
  As a developer, when I work late on one page, I want a focus mode that hides every panel and leaves the canvas and a floating toolbar, so that I can concentrate on the result.  
  *How it works:* F11 toggles it and Esc leaves it.
- [ ] **DEV-RIB-27** · Must · Studio · **Partly built**  
  As a developer, when I reopen Studiora, I want to return to the same site, tabs, zoom, scroll position and selected workspace, so that I carry on from where I stopped.  
  *How it works:* Restoring takes under 3 seconds on a mid-range laptop.
- [ ] **DEV-RIB-28** · Should · Studio · **Missing**  
  As a developer, when I try a tool for the first time, I want a short looping preview inside the tooltip after a longer hover, so that I understand a tool before I click it.  
  *How it works:* It is off when my system asks for reduced motion.

### 1.2 What each ribbon tab holds

**Look and feel:** Every tab answers one question: what do I want to do right now?

- [ ] **DEV-TAB-01** · Must · Studio · **Partly built**  
  As a developer, when I am on the Home tab, I want clipboard, undo, text style, quick colours, align, arrange and find, so that I rarely need to leave it.  
  *How it works:* These are the tools used in every session.
- [ ] **DEV-TAB-02** · Must · Studio · **Partly built**  
  As a developer, when I am on the Layout tab, I want column chooser, row tools, direction, gap, align, width, height, spacing and breakpoint tools, so that I can set up a layout without the Inspector.  
  *How it works:* Values show the state of the selected container, and mixed values show as 'Mixed'.
- [ ] **DEV-TAB-03** · Must · Studio · **Partly built**  
  As a developer, when I am on the Design tab, I want themes, colour sets, font sets, section styles, shadows, corners and motion, so that I can judge a look in a second.  
  *How it works:* Hovering over a set previews it on the whole page.
- [ ] **DEV-TAB-04** · Must · Studio · **Partly built**  
  As a developer, when I am on the Content tab, I want entries, media, menus, languages and publishing state, so that I can fix content while I build.  
  *How it works:* It opens the list in a side panel and keeps the canvas.
- [ ] **DEV-TAB-05** · Must · Studio · **Missing**  
  As a developer, when I am on the Data tab, I want content types, bind, filter, sort, sources and sample entry, so that I see where data flows.  
  *How it works:* Bound elements light up on the canvas while this tab is open.
- [ ] **DEV-TAB-06** · Must · Studio · **Missing**  
  As a developer, when I am on the Review tab, I want comments, checks, versions, compare, access and speed, so that I finish the page in one place.  
  *How it works:* A number shows open points.
- [ ] **DEV-TAB-07** · Must · Studio · **Built**  
  As a developer, when I am on the View tab, I want zoom, breakpoints, outlines, grid, rulers, guides, panels and preview, so that I set up my view quickly.  
  *How it works:* Each switch shows clearly whether it is on.
- [ ] **DEV-TAB-08** · Must · Studio · **Missing**  
  As a developer, when an Image is selected, I want an Image tab with replace, crop, focal point, shape, filters, caption, link and text position, so that image work stays in one place.  
  *How it works:* The text position tool turns a plain image into image with text.
- [ ] **DEV-TAB-09** · Must · Studio · **Missing**  
  As a developer, when a List is selected, I want a List tab with type, indicator, level, columns, spacing, numbering and convert, so that lists are a pleasure to style.  
  *How it works:* The indicator button opens the gallery with my recent ones first.
- [ ] **DEV-TAB-10** · Must · Studio · **Missing**  
  As a developer, when a Divider is selected, I want a Divider tab with style, weight, width, colour, icon, shape, flip and spacing, so that I find the right one in seconds.  
  *How it works:* Arrows step through the gallery in place.
- [ ] **DEV-TAB-11** · Must · Studio · **Partly built**  
  As a developer, when a Container is selected, I want a Container tab with type, rows, columns, direction, gap, alignment, wrap and convert, so that the most common action is the easiest.  
  *How it works:* Add row and Add column are the two largest buttons.
- [ ] **DEV-TAB-12** · Must · Studio · **Partly built**  
  As a developer, when a Table is selected, I want a Table tab with rows, columns, header, merge, sort and phone layout, so that tables work like in a word processor.  
  *How it works:* Plus signs also show on the table edges.

### 1.3 Starting and setting up a project

**Look and feel:** A new project takes one screen and never asks what it can work out itself.

- [ ] **DEV-PRJ-01** · Must · Studio · **Built**  
  As a developer, when I create a project, I want to choose blank, starter, import or copy of another, so that I am on the canvas in 20 seconds.  
  *How it works:* Name, folder and language are the only required fields.
- [ ] **DEV-PRJ-02** · Must · Studio · **Partly built**  
  As a developer, when I see the start page, I want my projects as large pictures with state, last change and where they are published, so that I get to the right one at once.  
  *How it works:* I can pin, sort, group and search them.
- [ ] **DEV-PRJ-03** · Should · Studio · **Missing**  
  As a developer, when I set up a site from my own checklist, I want a project starter that includes tokens, containers, header, footer and content types, so that I never repeat the first two hours.  
  *How it works:* Starters are normal projects marked as starter.
- [ ] **DEV-PRJ-04** · Must · Studio · **Missing**  
  As a developer, when I set the home page, 404 page and other special pages, I want one screen that shows which page does which job, so that no site goes out with an ugly error page.  
  *How it works:* Missing ones are offered from prefab pages.
- [ ] **DEV-PRJ-05** · Should · Studio · **Missing**  
  As a developer, when I plan the site, I want a map of pages that I can draw before designing, so that structure comes before decoration.  
  *How it works:* Boxes become real pages with state and purpose.
- [ ] **DEV-PRJ-06** · Should · Studio · **Missing**  
  As a developer, when I organise a large project, I want folders, colours and tags for pages, sections and components, so that 300 items stay tidy.  
  *How it works:* Search understands type and tag, such as 'type:page tag:draft'.
- [ ] **DEV-PRJ-07** · Should · Studio · **Missing**  
  As a developer, when I send a project to a colleague, I want one file with everything inside, so that it works on their machine.  
  *How it works:* Opening it checks versions and missing fonts first.
- [ ] **DEV-PRJ-08** · Should · Studio · **Missing**  
  As a developer, when I close a project for good, I want to pack it with its history in a small archive, so that old jobs can be woken up.  
  *How it works:* It opens again in any later version.

### 1.4 Canvas, selection and layers

**Look and feel:** The page looks exactly like the live page. Helpers such as outlines, handles and labels are thin, crisp at every zoom and vanish the moment I stop needing them.

- [ ] **DEV-CAN-01** · Must · Studio · **Built**  
  As a developer, when I look at the canvas, I want the page drawn by the same engine output that visitors will get, so that what I see is what goes live.  
  *How it works:* Published HTML and CSS are used in the canvas, with editing helpers on a separate layer above.
- [ ] **DEV-CAN-02** · Must · Studio · **Partly built**  
  As a developer, when I move the pointer over the page, I want a thin outline and a name tag on the element beneath it, so that I know what I am about to select.  
  *How it works:* The outline appears within one frame and the tag flips inside when there is no room above.
- [ ] **DEV-CAN-03** · Must · Studio · **Partly built**  
  As a developer, when I click an element, I want it to be selected with handles, its size and a small floating toolbar, so that the common actions are where my eyes are.  
  *How it works:* The toolbar has move, duplicate, style copy, component and delete, and it never covers the element.
  *Evidence:* UX-05 keeps the current Add, Move and Delete actions outside the page. Neighbor selection and intentional Add are browser-tested; remaining toolbar commands are not counted as built.
- [ ] **DEV-CAN-04** · Must · Studio · **Missing**  
  As a developer, when elements are nested tightly, I want Alt+click to cycle through everything beneath the pointer, so that I can always reach the parent or child I want.  
  *How it works:* A small list shows the stack with icons and names and I can pick from it.
- [ ] **DEV-CAN-05** · Must · Studio · **Partly built**  
  As a developer, when I drag an element, I want clear insertion lines that show exactly where it will land, so that nothing drops where I did not expect.  
  *How it works:* A solid blue line means beside and a filled outline means inside; text on the helper names the target container.
- [ ] **DEV-CAN-06** · Must · Studio · **Missing**  
  As a developer, when I drag near the edge of the window, I want the page to scroll by itself, faster the closer I get, so that I can move things across long pages.  
  *How it works:* Dragging can be cancelled with Esc and the element returns to its place.
- [ ] **DEV-CAN-07** · Must · Studio · **Missing**  
  As a developer, when I select several elements, I want Shift+click, a drag box and Select similar, so that I can change many things at once.  
  *How it works:* Select similar offers same type, same class and same style.
- [ ] **DEV-CAN-08** · Must · Studio · **Partly built**  
  As a developer, when I make any change, I want unlimited undo and redo for the session with a readable history list, so that I can experiment without fear.  
  *How it works:* Entries read like 'Padding on Hero changed to 48' and clicking one goes to that state.
- [ ] **DEV-CAN-09** · Must · Studio · **Partly built**  
  As a developer, when I zoom, I want Ctrl+wheel, pinch, fit page, fit selection and 100%, so that I can check details and the whole page.  
  *How it works:* Zoom runs from 10% to 800% toward the pointer and stays smooth on a page with 2,000 elements.
- [ ] **DEV-CAN-10** · Should · Studio · **Missing**  
  As a developer, when I line things up, I want smart guides that snap to edges, centres and equal gaps, so that alignment is right without measuring.  
  *How it works:* Guides show the distance in px and holding Ctrl turns snapping off.
- [ ] **DEV-CAN-11** · Should · Studio · **Partly built**  
  As a developer, when I need a fixed reference, I want rulers and draggable guides that I can lock, name and share across pages, so that the whole site follows the same lines.  
  *How it works:* Guides are saved with the site and never appear in the output.
- [ ] **DEV-CAN-12** · Should · Studio · **Missing**  
  As a developer, when I hold Alt with something selected, I want distances from it to its neighbours and container, so that I can check spacing against a design file.  
  *How it works:* Measurements show the real computed px values.
- [ ] **DEV-CAN-13** · Must · Studio · **Partly built**  
  As a developer, when I open the Layers panel, I want the whole page as a tree with icons, names, visibility and lock, so that I can manage complex pages.  
  *How it works:* It opens to the selected element, handles 5,000 nodes without lag, and search filters it.
- [ ] **DEV-CAN-14** · Must · Studio · **Partly built**  
  As a developer, when I drag inside the Layers panel, I want to reorder and re-parent elements with the same rules as the canvas, so that I can fix structure where the canvas is crowded.  
  *How it works:* Invalid targets are greyed out with a reason in the tooltip.
- [ ] **DEV-CAN-15** · Must · Studio · **Missing**  
  As a developer, when I rename a layer, I want the new name to be shown everywhere, including the breadcrumb and code comments if I choose, so that a colleague can understand my page.  
  *How it works:* F2 or double-click renames, Tab goes to the next one.
- [ ] **DEV-CAN-16** · Should · Studio · **Partly built**  
  As a developer, when I hide an element while I work, I want to choose between hidden in the editor only and hidden on the live site, so that I never publish a page with something missing by mistake.  
  *How it works:* The two states have different icons and the second is marked in the status bar.
- [ ] **DEV-CAN-17** · Must · Studio · **Missing**  
  As a developer, when I lock an element, I want it to ignore clicks and drags until unlocked, so that I do not move finished work.  
  *How it works:* A locked parent locks its children, and a padlock shows in Layers.
- [ ] **DEV-CAN-18** · Must · Studio · **Built**  
  As a developer, when I copy and paste, I want it to work within a page, across pages, across sites and between windows, so that I can reuse my own work.  
  *How it works:* Pasting into another site asks whether to keep styles or adopt the site's styles.
- [ ] **DEV-CAN-19** · Should · Studio · **Missing**  
  As a developer, when I like the look of one element, I want to copy only its style and paste it on others, so that I get consistency in seconds.  
  *How it works:* Ctrl+Alt+C and Ctrl+Alt+V, with a choice of which properties to bring.
- [ ] **DEV-CAN-20** · Should · Studio · **Partly built**  
  As a developer, when I right-click, I want a context menu with actions for that element and its parents, so that I can work without travelling to the ribbon.  
  *How it works:* The menu keeps to 12 items with the rest under clear submenus.
- [ ] **DEV-CAN-21** · Must · Studio · **Partly built**  
  As a developer, when I press arrow keys with an element selected, I want to move it among its siblings, or nudge it if it is freely positioned, so that I can do precise work from the keyboard.  
  *How it works:* Shift multiplies the nudge by ten.
- [ ] **DEV-CAN-22** · Should · Studio · **Missing**  
  As a developer, when I want to leave a note to myself, I want a sticky comment pinned to an element, so that I remember what to come back to.  
  *How it works:* It is visible in the editor only and listed in the Review tab.

### 1.5 Exporting to any CMS

**Look and feel:** Export is a calm conversation: what you get, what is left to do, and where the file is.

- [ ] **DEV-EXP-01** · Must · Every adapter · **Partly built**  
  As a developer, when I open Export, I want every CMS with its level, what it makes and whether it is this project's home, so that I know my options.  
  *How it works:* Planned ones are visible and cannot be chosen.
- [ ] **DEV-EXP-02** · Must · Every adapter · **Partly built**  
  As a developer, when I choose a CMS, I want a report in three groups: works, works with a step from you, and left out, so that I can decide in a minute.  
  *How it works:* Each entry leads to its element, and repeated ones are counted once.
- [ ] **DEV-EXP-03** · Must · Every adapter · **Partly built**  
  As a developer, when something unfinished is in the design, I want it named before export, such as an empty image, a link with no target or sample text, so that I never ship a broken page.  
  *How it works:* 'Everything exports' is shown only when that is true.
- [ ] **DEV-EXP-04** · Should · Every adapter · **Missing**  
  As a developer, when I have built for one CMS, I want to change the home CMS of the project later, so that the first choice is not a trap.  
  *How it works:* A comparison shows what changes, and a copy is kept.
- [ ] **DEV-EXP-05** · Should · Every adapter · **Missing**  
  As a developer, when I export for several CMSs, I want to do it in one go with one report per CMS, so that agencies can serve mixed clients.  
  *How it works:* The files are named by CMS and version.
- [ ] **DEV-EXP-06** · Should · Every adapter · **Partly built**  
  As a developer, when I export again, I want the version to rise and the notes to list what changed, so that clients can update safely.  
  *How it works:* The CMS recognises it as an update of the same theme.
- [ ] **DEV-EXP-07** · Should · Every adapter · **Missing**  
  As a developer, when the export is done, I want the next steps for that CMS, with the folder one click away, so that the person who installs it is not me.  
  *How it works:* The steps are also in the package as a short read-me.
- [ ] **DEV-EXP-08** · Should · Every adapter · **Missing**  
  As a developer, when I work for a client with a running site, I want to send the theme straight to a test site, so that I skip manual uploads.  
  *How it works:* Signing in is done at the CMS, and the live site is never the default.

### 1.6 Containers and sections

**Look and feel:** Containers feel physical. An empty one shows a soft dashed area with a plus and its name, so structure is visible before there is content.

- [ ] **DEV-CON-01** · Must · Every adapter · **Partly built**  
  As a developer, when I open the Containers group, I want a visual gallery of Section, Horizontal stack, Vertical stack, Grid, Wrap, Overlay, Free and Scroll, so that I choose by looking, with no CSS terms to translate.  
  *How it works:* Each is a small drawing of what it does with a one-line description.
- [ ] **DEV-CON-02** · Must · Every adapter · **Built**  
  As a developer, when I add a section, I want to pick its inner layout from a chooser of 1, 2, 3, 4 and 6 columns with equal and uneven splits, so that I get the skeleton in one click.  
  *How it works:* Presets are drawn to scale, such as 50/50, 33/67, 25/50/25, and I can start blank.
- [ ] **DEV-CON-03** · Must · Every adapter · **Missing**  
  As a developer, when I want a grid, I want to drag across a small cell picker to choose columns and rows, as in a word processor, so that I can define a grid in a second.  
  *How it works:* It goes up to 12 by 12 and shows the size as text, such as 4 x 3, with exact number fields below.
- [ ] **DEV-CON-04** · Must · Every adapter · **Partly built**  
  As a developer, when I select a horizontal stack, I want controls for direction, gap, alignment, distribution, wrap and reverse as picture buttons, so that I understand the effect before I commit.  
  *How it works:* Every button previews the result on the canvas while I point at it.
- [ ] **DEV-CON-05** · Must · Every adapter · **Partly built**  
  As a developer, when I select a vertical stack, I want the same controls adapted to the vertical axis, so that the words match what I see.  
  *How it works:* Labels say Top, Middle, Bottom and Left, Centre, Right, and never 'flex-start'.
- [ ] **DEV-CON-06** · Must · Every adapter · **Partly built**  
  As a developer, when I change my mind about a container, I want to convert it between horizontal, vertical, grid and wrap without losing children, so that I never rebuild a block to change its direction.  
  *How it works:* A Convert to menu keeps content, spacing and names and warns only if something cannot be carried over.
- [ ] **DEV-CON-07** · Must · Every adapter · **Partly built**  
  As a developer, when I build a section, I want separate control of the background width and the content width, so that bands of colour run edge to edge while the text stays readable.  
  *How it works:* Choices are Full, Wide, Normal, Narrow and Custom, tied to site-wide values.
- [ ] **DEV-CON-08** · Must · Every adapter · **Partly built**  
  As a developer, when I set the height of a section, I want choices of fit content, minimum height, full screen and full screen minus the header, so that hero sections look right on real devices.  
  *How it works:* Full screen uses the visible height on phones so browser bars do not cover it.
- [ ] **DEV-CON-09** · Must · Every adapter · **Partly built**  
  As a developer, when I set spacing on a container, I want a box drawing of margin, border and padding where I can type or drag each side, so that spacing is quick and stays consistent.  
  *How it works:* Links lock opposite sides or all four, and tokens such as S, M, L appear as chips.
- [ ] **DEV-CON-10** · Must · Every adapter · **Missing**  
  As a developer, when I drag the edge of a padding area on the canvas, I want the value to change live with a label, so that I can adjust by eye.  
  *How it works:* It snaps to the spacing scale and holding Ctrl frees it.
- [ ] **DEV-CON-11** · Must · Every adapter · **Partly built**  
  As a developer, when a container is empty in the editor, I want it to show a placeholder with a plus button and suggested content, so that I can always find and fill empty areas.  
  *How it works:* The placeholder never appears in the published page.
  *Evidence:* UX-06 proves the editor fallback yields to authored heights and actual static output does not inherit the hint. The complete prompt and suggestions are not yet built.
- [ ] **DEV-CON-12** · Must · Every adapter · **Missing**  
  As a developer, when I hover between two sections, I want a plus button on the line between them, so that I can insert at the exact spot.  
  *How it works:* It opens a chooser with recent, saved and prefab sections.
- [ ] **DEV-CON-13** · Must · Every adapter · **Partly built**  
  As a developer, when I press the plus inside any container, I want only the elements that make sense there, with search, so that I add things without leaving the canvas.  
  *How it works:* Recent items come first and typing filters at once.
- [ ] **DEV-CON-14** · Must · Every adapter · **Missing**  
  As a developer, when I group selected elements, I want to wrap them in a container of my choice, so that I can add structure after the fact.  
  *How it works:* Ctrl+G wraps in a vertical stack by default and Ctrl+Shift+G unwraps.
- [ ] **DEV-CON-15** · Should · Every adapter · **Missing**  
  As a developer, when a container has only one child and no styling, I want a gentle hint that it can be removed, so that the output stays light.  
  *How it works:* The hint sits in the page health panel and one click unwraps it.
- [ ] **DEV-CON-16** · Must · Every adapter · **Built**  
  As a developer, when I give a section a background, I want colour, gradient, image, video, pattern and layers of these together, so that I can build rich backgrounds without extra elements.  
  *How it works:* Layers stack in a list that I can reorder and fade.
- [ ] **DEV-CON-17** · Should · Every adapter · **Partly built**  
  As a developer, when I place text over an image background, I want an overlay control and an automatic contrast check, so that text stays readable.  
  *How it works:* The check shows pass or fail and offers the smallest overlay that passes.
- [ ] **DEV-CON-18** · Must · Every adapter · **Missing**  
  As a developer, when I set a container to Overlay, I want children to stack on top of each other with nine anchor points, so that I can place a badge on a photo corner easily.  
  *How it works:* I pick the anchor on a 3 x 3 pad and offset it in any unit.
- [ ] **DEV-CON-19** · Should · Every adapter · **Missing**  
  As a developer, when I choose a Free container, I want to place children anywhere by dragging, so that I can do poster-like layouts safely.  
  *How it works:* Positions are kept as percentages with a pin option per side, and a notice suggests checking phones.
- [ ] **DEV-CON-20** · Should · Every adapter · **Missing**  
  As a developer, when content is wider than its container, I want a Scroll container with snap points, arrows and fading edges, so that I can build a sideways row of cards.  
  *How it works:* It works with touch, wheel and keyboard.
- [ ] **DEV-CON-21** · Must · Every adapter · **Partly built**  
  As a developer, when I want a section to stay in view, I want a sticky option with top offset and an end point, so that I can make sticky side menus without code.  
  *How it works:* The canvas shows it stuck while I scroll, with the offset drawn.
- [ ] **DEV-CON-22** · Should · Every adapter · **Missing**  
  As a developer, when I nest containers deeply, I want a warning when nesting passes 8 levels, so that pages stay quick and maintainable.  
  *How it works:* It points to the branch and offers to flatten it.
- [ ] **DEV-CON-23** · Must · Every adapter · **Built**  
  As a developer, when I choose the HTML tag of a container, I want a list with section, article, aside, header, footer, main, nav and div, each explained, so that the structure is good for search engines and screen readers.  
  *How it works:* The editor suggests one from the content and refuses two main tags on a page.
- [ ] **DEV-CON-24** · Should · Every adapter · **Partly built**  
  As a developer, when I give a container an ID, I want the anchor to be checked for duplicates and offered in every link picker, so that jump links never break.  
  *How it works:* Names are cleaned as I type, such as 'Our team' to 'our-team'.
- [ ] **DEV-CON-25** · Should · Every adapter · **Missing**  
  As a developer, when I want a whole card to be clickable, I want to set a link on the container, so that cards behave as visitors expect.  
  *How it works:* Inner links still work and keyboard focus shows on the whole card.
- [ ] **DEV-CON-26** · Must · Every adapter · **Built**  
  As a developer, when I set rounded corners, borders and shadows on a container, I want each corner and side adjustable or linked, so that cards look the same across the site.  
  *How it works:* Shadows come from a shared list of elevations with a custom option.
- [ ] **DEV-CON-27** · Should · Every adapter · **Missing**  
  As a developer, when I show a container only in some cases, I want conditions by device, date, login state, language and data value, so that I can build one page for many situations.  
  *How it works:* Conditions read as a sentence and an eye icon shows that a rule is active.
- [ ] **DEV-CON-28** · Should · Every adapter · **Missing**  
  As a developer, when content overflows a container, I want choices of grow, clip, scroll and shrink text, so that nothing is cut off by surprise.  
  *How it works:* An overflow warning appears on the canvas in the breakpoint where it happens.
- [ ] **DEV-CON-29** · Should · Every adapter · **Missing**  
  As a developer, when I make cards in a row, I want equal heights with the buttons lined up at the bottom, so that cards look finished whatever the text length.  
  *How it works:* One switch called Equal height does both.
- [ ] **DEV-CON-30** · Could · Every adapter · **Missing**  
  As a developer, when I want an unusual section edge, I want shape presets such as curve, slant, wave, arrow and torn paper for top and bottom, so that I can get away from plain boxes.  
  *How it works:* Each has height, flip and colour, and it is drawn as light vector code.
- [ ] **DEV-CON-31** · Must · Every adapter · **Built**  
  As a developer, when I save a container for later, I want to store it in My sections with a name, tag and automatic picture, so that my library grows as I work.  
  *How it works:* It can be private, for the team or for one site.
- [ ] **DEV-CON-32** · Should · Every adapter · **Missing**  
  As a developer, when I look at a busy page, I want an outline mode that shows only containers and their names, so that I can check the structure by itself.  
  *How it works:* Ctrl+Y toggles it and colours tell stacks, grids and sections apart.
- [ ] **DEV-CON-33** · Should · Every adapter · **Missing**  
  As a developer, when I change the order of elements for phones only, I want to reorder visually per breakpoint while the reading order stays logical, so that the layout adapts without hurting access.  
  *How it works:* A warning appears when the visual order differs from the keyboard order.

### 1.7 Rows, columns and grids

**Look and feel:** Adding a column should feel like adding one in a spreadsheet: point at an edge, click the plus, done.

- [ ] **DEV-ROW-01** · Must · Every adapter · **Partly built**  
  As a developer, when I am inside a section that is a horizontal stack, I want to add a column before or after the selected one, so that I can grow a layout from where I am.  
  *How it works:* A plus shows on each column edge, and the context tab has Add before and Add after.
- [ ] **DEV-ROW-02** · Must · Every adapter · **Partly built**  
  As a developer, when I am inside a section that is a horizontal stack, I want to add a row beneath or above the current one, so that I can add rows without understanding the structure behind it.  
  *How it works:* Studiora wraps the rows in a vertical stack by itself and names it.
- [ ] **DEV-ROW-03** · Must · Every adapter · **Missing**  
  As a developer, when I drag the line between two columns, I want both widths to change together with live percentages, so that I can tune proportions by eye.  
  *How it works:* It snaps to the 12-column grid and to common splits, and Alt frees it.
- [ ] **DEV-ROW-04** · Must · Every adapter · **Partly built**  
  As a developer, when I select a row, I want to type or step the number of columns from 1 to 12, so that I can change a 3-column row to 4 in a second.  
  *How it works:* New columns share the width, and removing one moves its content to its neighbour after asking.
- [ ] **DEV-ROW-05** · Must · Every adapter · **Partly built**  
  As a developer, when I remove a column that has content, I want a choice to merge, move or delete the content, so that I never lose text by tidying a layout.  
  *How it works:* The default is merge and the action can be undone.
- [ ] **DEV-ROW-06** · Should · Every adapter · **Partly built**  
  As a developer, when I want columns of different kinds, I want each column set to a fixed width, a share of the space, fit to content or fill, so that a side menu stays at 280 px while the rest flexes.  
  *How it works:* Icons on the column header show which mode is on.
- [ ] **DEV-ROW-07** · Must · Every adapter · **Partly built**  
  As a developer, when I drag a column, I want to move it to another place or to another row, so that rearranging does not mean rebuilding.  
  *How it works:* The gap opens where it will land and the widths rebalance.
- [ ] **DEV-ROW-08** · Should · Every adapter · **Built**  
  As a developer, when I duplicate a row, I want an exact copy below with the content kept, so that repeating patterns are quick.  
  *How it works:* Ctrl+D does it, and a Duplicate empty option copies only the structure.
- [ ] **DEV-ROW-09** · Must · Every adapter · **Partly built**  
  As a developer, when I set gaps in a grid, I want separate row gap and column gap, linked by default, so that I know which space I am changing.  
  *How it works:* Gaps highlight in colour when I hover over the field.
- [ ] **DEV-ROW-10** · Should · Every adapter · **Missing**  
  As a developer, when I need an item to span cells, I want to drag its corner across columns and rows, so that I can make magazine layouts.  
  *How it works:* Spans show as 2 x 1 and the other items move out of the way.
- [ ] **DEV-ROW-11** · Should · Every adapter · **Missing**  
  As a developer, when I want named areas in a grid, I want to paint areas and name them, such as photo, text and price, so that I can rearrange a card for phones cleanly.  
  *How it works:* Children can be assigned to an area by name per breakpoint.
- [ ] **DEV-ROW-12** · Should · Every adapter · **Missing**  
  As a developer, when I build a grid of unknown length, I want an automatic column count from a minimum card width, so that the grid adapts with no breakpoints to set.  
  *How it works:* I type the minimum width and see how many fit at each size.
- [ ] **DEV-ROW-13** · Should · Every adapter · **Missing**  
  As a developer, when I need photos of mixed heights, I want a masonry grid option, so that galleries look natural.  
  *How it works:* Items keep their reading order and gaps stay even.
- [ ] **DEV-ROW-14** · Must · Every adapter · **Built**  
  As a developer, when I align items in one column, I want to align that column differently from the rest of the row, so that one exception does not need a new container.  
  *How it works:* A per-item override shows in the Inspector with a reset.
- [ ] **DEV-ROW-15** · Should · Every adapter · **Missing**  
  As a developer, when I need a table-like block, I want to turn a grid into a real data table and back, so that data is accessible and not faked with boxes.  
  *How it works:* Tables have header rows, column types and a phone layout choice.
- [ ] **DEV-ROW-16** · Must · Every adapter · **Built**  
  As a developer, when a row reaches phone width, I want it to stack by default in a sensible order, so that phones look right with no extra effort.  
  *How it works:* I can pick stack, keep, scroll or 2-up per row, with a preview of each.
- [ ] **DEV-ROW-17** · Should · Every adapter · **Missing**  
  As a developer, when I stack image-left and image-right rows on phones, I want a switch called Image always first, so that phone pages do not show two images in a row.  
  *How it works:* It applies to all alternate rows at once.
- [ ] **DEV-ROW-18** · Should · Every adapter · **Partly built**  
  As a developer, when I want a site-wide layout grid, I want 12, 8 and 4 column guides with margins that I set once, so that every page shares the same rhythm.  
  *How it works:* An overlay toggles with Ctrl+' and columns snap to it.
- [ ] **DEV-ROW-19** · Should · Every adapter · **Partly built**  
  As a developer, when I select several columns, I want to distribute widths evenly or copy one width to the others, so that I can tidy a row at once.  
  *How it works:* Both are buttons on the context tab.
- [ ] **DEV-ROW-20** · Could · Every adapter · **Missing**  
  As a developer, when I work with rows from a spreadsheet, I want to paste copied cells and get a grid or a table, so that moving data in takes seconds.  
  *How it works:* A small dialog asks which one and whether the first row is a heading.
- [ ] **DEV-ROW-21** · Should · Every adapter · **Missing**  
  As a developer, when I use a nested grid, I want to line its tracks up with the parent grid, so that titles and prices line up across cards.  
  *How it works:* A switch called Follow parent columns does this.

### 1.8 Container details that save time

**Look and feel:** Small things that a builder does fifty times a day.

- [ ] **DEV-CTD-01** · Must · Every adapter · **Missing**  
  As a developer, when I double-click a container edge, I want it to fit its content or fill its parent, so that sizing takes no typing.  
  *How it works:* The label says which of the two it will do.
- [ ] **DEV-CTD-02** · Should · Every adapter · **Missing**  
  As a developer, when I hold a key while adding a column, I want the same content to be copied into it, so that repeating blocks is quick.  
  *How it works:* The default adds an empty one.
- [ ] **DEV-CTD-03** · Should · Every adapter · **Missing**  
  As a developer, when I select the gap between two items, I want to drag it and change all gaps at once, so that spacing is direct.  
  *How it works:* The gap is shown as a soft coloured band.
- [ ] **DEV-CTD-04** · Should · Every adapter · **Missing**  
  As a developer, when I want one item pushed to the far side, I want a Push away button, so that a header with a button on the right is one click.  
  *How it works:* The editor sets the automatic margin for me.
- [ ] **DEV-CTD-05** · Should · Every adapter · **Missing**  
  As a developer, when I move content from one column to another, I want Alt+arrow to send it left or right, so that I rearrange from the keyboard.  
  *How it works:* Focus follows the element.
- [ ] **DEV-CTD-06** · Should · Every adapter · **Missing**  
  As a developer, when I need thin lines between grid cells, I want borders that show only inside the grid, so that feature grids look clean.  
  *How it works:* They stay right when the grid wraps.
- [ ] **DEV-CTD-07** · Should · Every adapter · **Missing**  
  As a developer, when I wonder why an element is this wide, I want a Why this size? note, so that I stop guessing.  
  *How it works:* It names the rule and the container that decide it.
- [ ] **DEV-CTD-08** · Should · Every adapter · **Missing**  
  As a developer, when I want rows with alternate colours, I want a rule for odd and even children, so that lists stay readable.  
  *How it works:* It holds when items are added or sorted.
- [ ] **DEV-CTD-09** · Should · Every adapter · **Missing**  
  As a developer, when I need the first or last item to be different, I want styles for first, last and nth without extra classes, so that data lists can be fine-tuned.  
  *How it works:* The rule is shown as a small tag.
- [ ] **DEV-CTD-10** · Should · Every adapter · **Missing**  
  As a developer, when a container holds bound data, I want to see sample counts of 0, 1, 3 and 50 items, so that my layout survives real life.  
  *How it works:* A slider changes the count in the editor only.

### 1.9 Ready-made layout patterns

**Look and feel:** Patterns are skeletons: no text, no colour, only good proportions that I fill.

- [ ] **DEV-LAY-01** · Must · Every adapter · **Partly built**  
  As a developer, when I open Layout patterns, I want common structures such as sidebar left or right, holy grail, split screen, bento, magazine, dashboard and card deck, so that I start from a proven structure.  
  *How it works:* Each shows how it changes from desktop to phone.
- [ ] **DEV-LAY-02** · Should · Every adapter · **Missing**  
  As a developer, when I choose a bento layout, I want 6 to 12 arrangements of large and small tiles, so that modern feature pages take minutes.  
  *How it works:* Tiles can be swapped by dragging and keep their content.
- [ ] **DEV-LAY-03** · Should · Every adapter · **Missing**  
  As a developer, when I choose a split screen, I want two halves that can scroll on their own or pin one side, so that stories with pictures work well.  
  *How it works:* On phones the order can be set.
- [ ] **DEV-LAY-04** · Should · Every adapter · **Missing**  
  As a developer, when I choose a sidebar layout, I want the side to be sticky, collapsible or a drawer on phones, so that documents and shops are easy to build.  
  *How it works:* The main part always comes first in reading order.
- [ ] **DEV-LAY-05** · Should · Every adapter · **Missing**  
  As a developer, when I build a magazine front page, I want a lead story with smaller ones filled from a collection, so that the page stays fresh.  
  *How it works:* The lead can be fixed by hand or be the newest.
- [ ] **DEV-LAY-06** · Should · Every adapter · **Missing**  
  As a developer, when I need overlapping blocks, I want patterns with controlled overlap between neighbours, so that depth comes without fragile offsets.  
  *How it works:* Overlap is set in one field and goes away on phones if I want.
- [ ] **DEV-LAY-07** · Should · Every adapter · **Partly built**  
  As a developer, when I apply a pattern to existing content, I want my blocks to flow into the new places, so that I can try structures late in a project.  
  *How it works:* A preview shows where each goes, and I can swap them.
- [ ] **DEV-LAY-08** · Should · Every adapter · **Missing**  
  As a developer, when I invent a good structure, I want to save it as a pattern without its content, so that my best structures are reused.  
  *How it works:* It gets a drawn picture by itself.
- [ ] **DEV-LAY-09** · Could · Every adapter · **Missing**  
  As a developer, when I want to explore, I want a Shuffle button that shows other good arrangements of the same content, so that I find ideas that I would not have drawn.  
  *How it works:* Only arrangements that fit the content are offered.

### 1.10 Dividers and separators

**Look and feel:** Dividers are a small craft of their own. The gallery should feel like a type specimen: generous space, each one shown on a light and a dark band.

- [ ] **DEV-DIV-01** · Must · Every adapter · **Partly built**  
  As a developer, when I open the Dividers gallery, I want prefab dividers sorted into Lines, Icons, Text, Shapes, Space and Decorative, so that I pick one that already fits.  
  *How it works:* At least 60 are ready on day one, each previewed in my site's own colours.
- [ ] **DEV-DIV-02** · Must · Every adapter · **Partly built**  
  As a developer, when I add a line divider, I want control of style, thickness, width, colour and alignment, so that a simple rule takes two clicks.  
  *How it works:* Styles are solid, dashed, dotted, double, groove and gradient fade.
- [ ] **DEV-DIV-03** · Must · Every adapter · **Missing**  
  As a developer, when I want something in the middle of a line, I want a divider with an icon, a word or a small image between two lines, so that I can mark a change of topic with style.  
  *How it works:* I can move it left, centre or right and set the gap.
- [ ] **DEV-DIV-04** · Must · Every adapter · **Partly built**  
  As a developer, when I need an edge between two sections, I want shape dividers such as wave, slant, curve, steps, zigzag, cloud and torn edge, so that the join is never a mismatched colour.  
  *How it works:* Colours are taken from the two sections and update when those change.
- [ ] **DEV-DIV-05** · Must · Every adapter · **Partly built**  
  As a developer, when I only need room to breathe, I want a spacer element with token sizes per breakpoint, so that I avoid piling up empty paragraphs.  
  *How it works:* It shows as a light striped block in the editor and as empty space on the site.
- [ ] **DEV-DIV-06** · Should · Every adapter · **Missing**  
  As a developer, when I place stacks side by side, I want vertical dividers between columns, so that the divider follows the layout.  
  *How it works:* One switch on the row adds lines between all columns and they turn horizontal when stacked.
- [ ] **DEV-DIV-07** · Should · Every adapter · **Partly built**  
  As a developer, when I use the same divider in many places, I want to make it a shared style, so that one change refreshes the whole site.  
  *How it works:* Editing the shared style updates every place and shows the count first.
- [ ] **DEV-DIV-08** · Must · Every adapter · **Missing**  
  As a developer, when I replace a divider, I want to flick through alternatives with the arrow keys while it stays selected, so that I can compare in place.  
  *How it works:* Width, spacing and colour are kept when the new type supports them.
- [ ] **DEV-DIV-09** · Should · Every adapter · **Missing**  
  As a developer, when I want my own divider, I want to upload an SVG or draw one from simple parts, so that my brand ornament works like a built-in one.  
  *How it works:* Uploads are cleaned of scripts and recoloured with site tokens.
- [ ] **DEV-DIV-10** · Should · Every adapter · **Built**  
  As a developer, when the divider is only decoration, I want it to be hidden from screen readers by default, so that readers do not hear 'separator' twenty times.  
  *How it works:* A switch marks it as a true topic break when needed.
- [ ] **DEV-DIV-11** · Could · Every adapter · **Missing**  
  As a developer, when I want some life in a divider, I want slight motion such as a line that draws itself or a drifting wave, so that the page feels crafted and not busy.  
  *How it works:* Motion stops when the visitor has asked for less movement.
- [ ] **DEV-DIV-12** · Should · Every adapter · **Missing**  
  As a developer, when I work on a long article, I want text dividers such as three stars, a small ornament or a chapter number, so that writers can use them too.  
  *How it works:* They are offered inside the text editor as well as on the canvas.
- [ ] **DEV-DIV-13** · Should · Every adapter · **Partly built**  
  As a developer, when I change the site palette, I want dividers to follow the new tokens, so that rebranding does not leave old lines behind.  
  *How it works:* None of the prefab dividers stores a fixed colour.
- [ ] **DEV-DIV-14** · Should · Every adapter · **Missing**  
  As a developer, when I search the gallery, I want words such as 'wave', 'gold' or 'minimal' to find dividers, so that I find the right one without scrolling.  
  *How it works:* Search covers names and tags in the language of the interface.
- [ ] **DEV-DIV-15** · Should · Every adapter · **Missing**  
  As a developer, when a tall shape divider is seen on a phone, I want its height to scale down by itself with a minimum, so that waves do not eat half the screen.  
  *How it works:* I can override the height per breakpoint.
- [ ] **DEV-DIV-16** · Could · Every adapter · **Missing**  
  As a developer, when I browse dividers for a theme, I want matching sets with a line, an icon and a shape in one style, so that the page has one voice.  
  *How it works:* Applying a set changes all dividers on the page after a preview.

### 1.11 Prefab sections and image-with-text

**Look and feel:** Every prefab looks designed for my site from the first second because it takes on my colours, fonts and spacing as it lands.

- [ ] **DEV-SEC-01** · Must · Every adapter · **Partly built**  
  As a developer, when I open the Sections library, I want categories for Hero, Image with text, Features, Cards, Gallery, Testimonials, Pricing, Team, Logos, Steps, FAQ, Contact, Call to action, Blog, Events and Footer, so that I can assemble a page in minutes.  
  *How it works:* Each has at least 8 options with large previews and phone previews on hover.
- [ ] **DEV-SEC-02** · Must · Every adapter · **Missing**  
  As a developer, when I preview a section, I want it shown with my own colours, fonts and logo, so that I judge it as it will really look.  
  *How it works:* A switch shows the original style for comparison.
- [ ] **DEV-SEC-03** · Must · Every adapter · **Partly built**  
  As a developer, when I choose Image with text, I want image left, right, top, bottom, behind, overlapping and wrapped by text, so that I can explore positions freely.  
  *How it works:* These are small drawings in one row and I can change between them later without losing content.
- [ ] **DEV-SEC-04** · Must · Every adapter · **Missing**  
  As a developer, when I have an image-with-text section selected, I want a Layout strip on the canvas with the other arrangements, so that I find the best layout in seconds.  
  *How it works:* Arrow keys step through them and the content stays the same.
- [ ] **DEV-SEC-05** · Must · Every adapter · **Missing**  
  As a developer, when I set the share between image and text, I want steps of 30/70, 40/60, 50/50, 60/40 and 70/30 plus free dragging, so that the balance suits the content.  
  *How it works:* The text column never falls below a readable width.
- [ ] **DEV-SEC-06** · Should · Every adapter · **Missing**  
  As a developer, when the image sits behind the text, I want controls for overlay, text side and focal point, so that the copy stays readable on any photo.  
  *How it works:* The text box can be plain, a panel or frosted glass.
- [ ] **DEV-SEC-07** · Should · Every adapter · **Missing**  
  As a developer, when I want the image to run to the edge, I want a bleed option on the outer side only, so that I get an editorial look easily.  
  *How it works:* The text still lines up with the site's content width.
- [ ] **DEV-SEC-08** · Should · Every adapter · **Partly built**\
  As a developer, when I repeat image-with-text sections, I want an Alternate sides option for the group, so that the page has rhythm without manual work.  
  *How it works:* New ones added to the group keep alternating.
  *Evidence:* Studio can opt in a contiguous direct-page run and continue from its eligible tail after save/reopen, with Undo/Redo and opt-out. That is not an independently named group or a native adapter control.
- [ ] **DEV-SEC-09** · Must · Every adapter · **Partly built**  
  As a developer, when I drop a hero section, I want choices such as centred, split, background video, with form, with slider and text only, so that the top of the page is strong at once.  
  *How it works:* Each has a headline, text, up to two buttons and optional badge slots.
  *Evidence:* UX-06 offers five Hero patterns. Sections adds form and manually controlled slideshow compositions, an optional editable badge and an optional second action to another published page. Studio preserves authored content when rearranging. Static HTML reports unavailable contact delivery; WordPress and WooCommerce use the existing optional contact plugin; Drupal theme export does not install page content. See STATUS for verification limits.
- [ ] **DEV-SEC-10** · Must · Every adapter · **Partly built**\
  As a developer, when I replace one section with another of the same category, I want my text, images and links to be carried over, so that I can change the design late.  
  *How it works:* Slots are matched by role, and anything left over waits in a tray so nothing is lost.
  *Evidence:* Hero and Call to action can change the supported composition without replacing their existing lead or link roles. Supported authored bodies can be moved into the private tray by explicit choice. Ineligible bodies remain editable in the page; malformed or ambiguous roles are not guessed. Other categories and media parking are not implied.
- [ ] **DEV-SEC-11** · Must · Every adapter · **Partly built**
  As a developer, when I add a pricing section, I want 2 to 5 plans with a highlighted one and a monthly or yearly switch, so that comparing plans is easy to maintain.  
  *How it works:* Features are a shared list where each plan ticks what it has.
  *Evidence:* Section Library creates or edits two to five plans and one ordered shared feature list without changing inclusion on reorder. Studio and Static HTML provide the native billing choice with both labelled periods visible without styles. WordPress and WooCommerce keep one editable Table with both periods. The generated theme adds an optional keyboard switch when the native period labels still match; both remain visible without scripts, in print, or if the labels no longer match. Drupal theme export reports pricing content omitted. Pricing is display content, not checkout.
- [ ] **DEV-SEC-12** · Should · Every adapter · **Missing**  
  As a developer, when I add testimonials, I want single quote, grid, slider, wall and video versions, so that I can start simple and grow.  
  *How it works:* They can read from a Testimonials collection or hold fixed text.
- [ ] **DEV-SEC-13** · Should · Every adapter · **Missing**  
  As a developer, when I add a team section, I want cards, list, hover bio and grouped by department, so that staff changes are painless.  
  *How it works:* People come from a collection so one edit updates every page.
- [ ] **DEV-SEC-14** · Should · Every adapter · **Missing**  
  As a developer, when I add a logo strip, I want logos evened out in size and tone, still or moving, so that mismatched logos look tidy.  
  *How it works:* An option makes them one colour and shows full colour on hover.
- [ ] **DEV-SEC-15** · Should · Every adapter · **Missing**  
  As a developer, when I add a steps section, I want numbers, icons, a connecting line, vertical or horizontal, so that processes are clear.  
  *How it works:* Adding a step renumbers the rest.
- [ ] **DEV-SEC-16** · Must · Every adapter · **Partly built**  
  As a developer, when I add an FAQ section, I want an accordion with open-one or open-many behaviour, so that the answers are useful to people and to search engines.  
  *How it works:* The search engine FAQ data is added by itself.
- [ ] **DEV-SEC-17** · Should · Every adapter · **Missing**  
  As a developer, when I add statistics, I want numbers that count up once when seen, so that the effect never hides the fact.  
  *How it works:* The real number is in the page from the start for search and screen readers.
- [ ] **DEV-SEC-18** · Should · Every adapter · **Partly built**  
  As a developer, when I add a contact section, I want form, map, address, hours and links in several arrangements, so that the phone number is changed in one place.  
  *How it works:* Contact details come from site settings.
- [ ] **DEV-SEC-19** · Should · Every adapter · **Missing**  
  As a developer, when I add a call-to-action band, I want compact, split, boxed and sticky-bottom versions, so that it helps without annoying.  
  *How it works:* The sticky one can be closed by visitors and stays closed.
- [ ] **DEV-SEC-20** · Should · Every adapter · **Missing**  
  As a developer, when I build a timeline, I want vertical, horizontal and alternating versions with dates, so that history pages are easy to read.  
  *How it works:* It becomes a simple list on phones.
- [ ] **DEV-SEC-21** · Should · Every adapter · **Missing**  
  As a developer, when I show before and after photos, I want a slider with a handle between the two images, so that I can show results.  
  *How it works:* It works by touch, mouse and keyboard.
- [ ] **DEV-SEC-22** · Must · Every adapter · **Partly built**
  As a developer, when I add a gallery, I want grid, masonry, mosaic, slider and filmstrip with a full-screen viewer, so that I manage thirty photos at once.  
  *How it works:* Captions, order and cropping are edited in one window. Studio and Static HTML have the five modes; Static HTML has the Studiora viewer. On supporting WordPress core, portable published Site content with an eligible photo-only body of 2–30 direct images can use a native Gallery viewer. Other cases and the stock WooCommerce theme keep editable fallbacks. Studio’s specialized layouts and cropping are not native WordPress parity. Drupal theme export does not install gallery content.
- [ ] **DEV-SEC-23** · Should · Every adapter · **Missing**  
  As a developer, when I save my own section, I want to mark which parts are editable and which are fixed, so that my library is safe to hand over.  
  *How it works:* Editors see only the editable slots.
- [ ] **DEV-SEC-24** · Should · Every adapter · **Missing**  
  As a developer, when I browse saved sections, I want folders, tags, favourites, recent and search, so that a library of 300 stays usable.  
  *How it works:* Pictures refresh by themselves when the section changes.
- [ ] **DEV-SEC-25** · Could · Every adapter · **Missing**  
  As a developer, when I start from an empty page, I want to describe the page in a sentence and get a draft made of library sections, so that I skip the blank page.  
  *How it works:* It uses only real sections, lists what it chose, and everything stays editable.
- [ ] **DEV-SEC-26** · Should · Every adapter · **Partly built**  
  As a developer, when I build a full page, I want page templates such as Home, About, Services, Contact, Landing, Article and Event, so that I take what I need.  
  *How it works:* Adding a template shows each section as a tick box so I can leave some out.
- [ ] **DEV-SEC-27** · Should · Every adapter · **Missing**  
  As a developer, when I update a section in the team library, I want the sites using it to be offered the update, so that improvements travel without breaking anything.  
  *How it works:* Each site shows a before and after and can accept, skip or detach.
- [ ] **DEV-SEC-28** · Should · Every adapter · **Missing**  
  As a developer, when I fill a prefab with no content yet, I want neutral placeholder images and text that are clearly marked, so that sample text never goes live.  
  *How it works:* The publish check lists every placeholder still on the page.

### 1.12 Lists and list indicators

**Look and feel:** A list is designed like typography: indicators line up optically with the first line of text, and nesting reads clearly at a glance.

- [ ] **DEV-LST-01** · Must · Every adapter · **Partly built**  
  As a developer, when I open the Lists group, I want a gallery of Bullets, Numbers, Checks, Icons, Images, Descriptions, Steps and Cards, so that I choose a way to present a list by seeing it.  
  *How it works:* Each tile shows three real lines in my site's font.
- [ ] **DEV-LST-02** · Must · Every adapter · **Partly built**  
  As a developer, when I pick a list indicator, I want disc, circle, square, dash, arrow, chevron, tick, cross, star, diamond, emoji, icon or my own image, so that the indicator suits the content.  
  *How it works:* The choice sits in a small grid beside the list and previews on hover.
- [ ] **DEV-LST-03** · Must · Every adapter · **Partly built**  
  As a developer, when I use numbered lists, I want 1 2 3, 01 02 03, a b c, A B C, i ii iii, I II III, and prefix or suffix such as 'Step 1.', so that legal, recipe and ranking lists are all possible.  
  *How it works:* Start number and reverse order are settings.
- [ ] **DEV-LST-04** · Must · Every adapter · **Missing**  
  As a developer, when I nest a list, I want up to 6 levels with Tab and Shift+Tab and an indicator per level, so that outlines look right at every depth.  
  *How it works:* Level styles are kept as one list style.
- [ ] **DEV-LST-05** · Must · Every adapter · **Missing**  
  As a developer, when I style the indicator, I want its colour, size, gap and vertical alignment apart from the text, so that lists look professional without fiddling.  
  *How it works:* Optical alignment is on by default so a big icon centres on the first line.
- [ ] **DEV-LST-06** · Should · Every adapter · **Missing**  
  As a developer, when one line needs a different sign, I want to change the indicator on a single item, so that I can show included and not included.  
  *How it works:* A cross among ticks is one click, and a reset returns it to the list style.
- [ ] **DEV-LST-07** · Should · Every adapter · **Missing**  
  As a developer, when I mark features as included or not, I want a list type with tick, cross and partly states, so that everyone understands the comparison.  
  *How it works:* Colour is never the only signal; each state has text for screen readers.
- [ ] **DEV-LST-08** · Must · Every adapter · **Missing**  
  As a developer, when a list is long, I want to flow it in 2, 3 or 4 columns that balance by themselves, so that long lists take less height.  
  *How it works:* Items do not split across columns and it returns to one column on phones.
- [ ] **DEV-LST-09** · Should · Every adapter · **Missing**  
  As a developer, when I want a list laid out sideways, I want an inline list with a separator such as dot, bar or slash, so that tag lines and footers look neat.  
  *How it works:* The separator does not appear at line ends when it wraps.
- [ ] **DEV-LST-10** · Should · Every adapter · **Missing**  
  As a developer, when I show terms with explanations, I want a description list in stacked, two-column and table-like layouts, so that specifications and glossaries read well.  
  *How it works:* Each pair stays together when it wraps.
- [ ] **DEV-LST-11** · Should · Every adapter · **Missing**  
  As a developer, when I show steps, I want numbers in circles, boxes or large type joined by a line, so that processes look designed.  
  *How it works:* The line stops at the last step and adapts to text height.
- [ ] **DEV-LST-12** · Must · Every adapter · **Missing**  
  As a developer, when I change a list from one type to another, I want the text, links and nesting to be kept, so that I can try ten looks in a minute.  
  *How it works:* The whole list, or the selected items, can be converted.
- [ ] **DEV-LST-13** · Must · Every adapter · **Missing**  
  As a developer, when I paste a list from Word, Google Docs or a web page, I want it to become a clean list in my style, so that I do not clean text by hand.  
  *How it works:* Fake bullets typed as characters are recognised and converted.
- [ ] **DEV-LST-14** · Should · Every adapter · **Missing**  
  As a developer, when I have a list of links, I want a link list with icons, hover style and an outside-link sign, so that resource pages stay up to date.  
  *How it works:* It can be filled from a menu, a folder of files or a collection.
- [ ] **DEV-LST-15** · Should · Every adapter · **Missing**  
  As a developer, when I have files to offer, I want a download list with file type icon, size and date, so that details are never wrong.  
  *How it works:* Size and date are read from the file itself.
- [ ] **DEV-LST-16** · Should · Every adapter · **Missing**  
  As a developer, when list items carry more than text, I want rich items with a title, text, image, badge and button, so that structure stays correct while the look is rich.  
  *How it works:* The list still exports as a true list.
- [ ] **DEV-LST-17** · Should · Every adapter · **Missing**  
  As a developer, when a list comes from a collection, I want to bind it and design one item as the pattern, so that I design once and the data fills it.  
  *How it works:* Filters, sort, limit and an empty message are set in the Inspector.
- [ ] **DEV-LST-18** · Should · Every adapter · **Missing**  
  As a developer, when visitors face a long list, I want optional search, filters, A to Z jump and Show more, so that people find the item they want.  
  *How it works:* It works without a page reload and has shareable addresses.
- [ ] **DEV-LST-19** · Should · Every adapter · **Partly built**  
  As a developer, when I reorder items, I want to drag them, sort A to Z, or move with Alt+arrow, so that ordering is quick.  
  *How it works:* Numbers update as I go.
- [ ] **DEV-LST-20** · Should · Every adapter · **Partly built**  
  As a developer, when I have a favourite list look, I want to save it as a list style with its levels, so that writers get good lists by default.  
  *How it works:* It appears in the text editor for writers.
- [ ] **DEV-LST-21** · Could · Every adapter · **Missing**  
  As a developer, when I want a checklist that visitors can tick, I want ticks stored in the visitor's browser with a reset, so that guides are useful in practice.  
  *How it works:* It prints cleanly with empty boxes.
- [ ] **DEV-LST-22** · Should · Every adapter · **Missing**  
  As a developer, when I design for right-to-left languages, I want indicators, indents and arrows to mirror by themselves, so that Arabic pages look native.  
  *How it works:* A preview switch shows it without changing the site language.
- [ ] **DEV-LST-23** · Could · Every adapter · **Missing**  
  As a developer, when I want lists to appear with some motion, I want items to fade in one after the other, so that the effect is felt and does not delay reading.  
  *How it works:* The total time stays under 600 ms and respects reduced motion.

### 1.13 Cards, buttons, tables and text blocks

**Look and feel:** Everyday parts get the most care, because they are on every page.

- [ ] **DEV-ELM-01** · Must · Every adapter · **Missing**  
  As a developer, when I open the Cards gallery, I want cards with image on top, at the side, behind, overlapping, icon-led, price, profile and link-only, so that I start from a good card and own it fully.  
  *How it works:* Each is made of normal containers that I can open and change.
- [ ] **DEV-ELM-02** · Must · Every adapter · **Partly built**  
  As a developer, when I group buttons, I want a button group with main, second and text styles, so that button rows always look right.  
  *How it works:* Gap, wrap and full width on phones are set once.
- [ ] **DEV-ELM-03** · Should · Every adapter · **Missing**  
  As a developer, when I add a badge or label, I want badges for new, sale, date or category on any corner, so that highlights take one click.  
  *How it works:* They can read their text from data.
- [ ] **DEV-ELM-04** · Must · Every adapter · **Partly built**  
  As a developer, when I add a table, I want header rows, fixed columns, stripes, alignment by column and sorting, so that data is readable everywhere.  
  *How it works:* I can paste from a spreadsheet and choose how it shows on phones.
- [ ] **DEV-ELM-05** · Should · Every adapter · **Partly built**  
  As a developer, when I add a quote block, I want styles with a bar, large marks, portrait or background, so that quotes are complete.  
  *How it works:* Source and link are separate fields.
- [ ] **DEV-ELM-06** · Should · Every adapter · **Partly built**  
  As a developer, when I add social links, I want a set where I paste addresses and icons are recognised, so that the row is done in a minute.  
  *How it works:* Order, shape and colour can be changed for all.
- [ ] **DEV-ELM-07** · Should · Every adapter · **Missing**  
  As a developer, when I show code on a page, I want a code block with colours, line numbers and a copy button, so that technical pages stay light.  
  *How it works:* Colouring is done when publishing, with no script for visitors.
- [ ] **DEV-ELM-08** · Should · Every adapter · **Missing**  
  As a developer, when I need a chart, I want bar, line, area and ring charts from a table or collection, so that figures are clear and accessible.  
  *How it works:* The numbers are also there as a table for screen readers.
- [ ] **DEV-ELM-09** · Should · Every adapter · **Missing**  
  As a developer, when I show progress or ratings, I want bars, rings and stars with values, so that states are visible.  
  *How it works:* They can be bound to a field.
- [ ] **DEV-ELM-10** · Could · Every adapter · **Missing**  
  As a developer, when I want a marquee, I want a moving line of text or logos with speed and direction, so that the effect stays civil.  
  *How it works:* It pauses on hover and stands still for reduced motion.
- [ ] **DEV-ELM-11** · Should · Every adapter · **Built**  
  As a developer, when I style default text, I want links, quotes, tables and code inside rich text as a set, so that articles look designed without extra work.  
  *How it works:* A sample article shows all of them while I adjust.
- [ ] **DEV-ELM-12** · Should · Every adapter · **Missing**  
  As a developer, when I add hours, address or contact details, I want blocks that read from site settings, so that facts stay right.  
  *How it works:* Today's hours can be highlighted.

### 1.14 Headers, menus and footers

**Look and feel:** Navigation should feel solid: no flicker, no jump when it sticks, no gap that closes a menu under the pointer.

- [ ] **DEV-NAV-01** · Must · Every adapter · **Partly built**  
  As a developer, when I create a header, I want prefab headers with logo, menu, buttons, search, language and cart slots, so that the top of the site is done in minutes.  
  *How it works:* I can switch header designs while the slots keep their content.
- [ ] **DEV-NAV-02** · Must · Every adapter · **Partly built**  
  As a developer, when I edit the menu, I want to drag pages, links, anchors and labels into a tree, so that the menu matches the site.  
  *How it works:* New pages can be added to the menu by themselves if I tick it.
- [ ] **DEV-NAV-03** · Must · Every adapter · **Partly built**  
  As a developer, when a menu has children, I want dropdown, mega menu and side-panel styles, so that everyone can use them.  
  *How it works:* Submenus open on hover with a short delay, on click, and by keyboard.
- [ ] **DEV-NAV-04** · Should · Every adapter · **Missing**  
  As a developer, when I design a mega menu, I want to build it with normal containers and elements, so that rich menus need no special tool.  
  *How it works:* It keeps to the content width and has its own phone version.
- [ ] **DEV-NAV-05** · Must · Every adapter · **Partly built**  
  As a developer, when the site is viewed on a phone, I want a phone menu that I can design: drawer, full screen, dropdown or bottom bar, so that phone navigation feels native.  
  *How it works:* Targets are at least 44 px and the page behind does not scroll.
- [ ] **DEV-NAV-06** · Must · Every adapter · **Partly built**  
  As a developer, when I want the header to stay visible, I want sticky, hide on scroll down and show on scroll up, and shrink options, so that the effect is smooth.  
  *How it works:* The height is reserved so content never jumps.
- [ ] **DEV-NAV-07** · Should · Every adapter · **Partly built**  
  As a developer, when the header sits over a hero image, I want a transparent version that turns solid on scroll, so that it is readable at all times.  
  *How it works:* Logo and text can have two versions for dark and light backgrounds.
- [ ] **DEV-NAV-08** · Must · Every adapter · **Partly built**  
  As a developer, when I need different headers on some pages, I want to assign headers and footers by page, type or folder, so that landing pages can be bare.  
  *How it works:* A site-wide default applies elsewhere and the rule is shown on the page.
- [ ] **DEV-NAV-09** · Should · Every adapter · **Built**  
  As a developer, when visitors are deep in the site, I want breadcrumbs that build themselves from the page tree, so that people know where they are.  
  *How it works:* The last item is the current page and search engine data is included.
- [ ] **DEV-NAV-10** · Should · Every adapter · **Missing**  
  As a developer, when I add an announcement bar, I want text, link, colour, schedule and a close button, so that notices reach people and then go away.  
  *How it works:* Closing is remembered until the message changes.
- [ ] **DEV-NAV-11** · Must · Every adapter · **Partly built**  
  As a developer, when I build a footer, I want prefab footers with columns, menus, contact details, social links, newsletter and legal line, so that the bottom of the site is complete.  
  *How it works:* The year updates itself.
- [ ] **DEV-NAV-12** · Should · Every adapter · **Partly built**  
  As a developer, when I link to a page, I want a picker that searches pages, posts, files, anchors, email and phone, so that links do not break.  
  *How it works:* Links are stored by ID so they follow when an address changes.
- [ ] **DEV-NAV-13** · Should · Every adapter · **Missing**  
  As a developer, when a page is long, I want an on-page table of contents built from headings, so that readers can jump.  
  *How it works:* It highlights the current heading and can be sticky.
- [ ] **DEV-NAV-14** · Should · Every adapter · **Missing**  
  As a developer, when I want a search box, I want site search as an icon, a field or a full-screen panel, so that visitors get answers fast.  
  *How it works:* Results show as I type with title, excerpt and type.
- [ ] **DEV-NAV-15** · Could · Every adapter · **Missing**  
  As a developer, when I run a one-page site, I want the menu to highlight the section in view, so that single-page sites feel polished.  
  *How it works:* Scrolling is smooth and the address changes so links can be shared.

### 1.15 Images, video, audio and embeds

**Look and feel:** Media appears instantly as a soft preview, never as a hole in the page.

- [ ] **DEV-MED-01** · Must · Every adapter · **Partly built**  
  As a developer, when I drop a file on the canvas, I want it to be uploaded and placed where I dropped it, so that I keep working.  
  *How it works:* A preview shows at once while the upload carries on behind.
- [ ] **DEV-MED-02** · Must · Every adapter · **Missing**  
  As a developer, when I place an image, I want crop, focal point, fit, shape and ratio controls on the image itself, so that faces are not cut off on phones.  
  *How it works:* The original is never changed, and the focal point is kept at every size.
- [ ] **DEV-MED-03** · Must · Every adapter · **Partly built**
  As a developer, when I publish a page with images, I want modern formats and several sizes made by themselves, so that pages load fast with no effort from me.  
  *How it works:* The browser gets the right size, with width and height set so nothing jumps.
  *Evidence:* PERF-06 builds responsive variants for supported local images in static output; the WordPress target preserves native attachment sizing and supplies intrinsic ratios for its own theme assets. Modern encoding and complete cross-adapter coverage are not claimed.
- [ ] **DEV-MED-04** · Should · Every adapter · **Missing**  
  As a developer, when I set a different image for phones, I want an image per breakpoint, so that portrait screens get a suitable picture.  
  *How it works:* The unused one is not downloaded.
- [ ] **DEV-MED-05** · Must · Every adapter · **Partly built**  
  As a developer, when I place an icon, I want a searchable set of at least 1,500 icons with weight, size and colour, so that I do not need a separate icon tool.  
  *How it works:* Only the icons used are shipped.
- [ ] **DEV-MED-06** · Should · Every adapter · **Partly built**  
  As a developer, when I place an SVG, I want to recolour its parts with site tokens, so that brand drawings stay sharp and safe.  
  *How it works:* Scripts inside the file are removed on upload.
- [ ] **DEV-MED-07** · Must · Every adapter · **Partly built**  
  As a developer, when I add a video, I want uploads, YouTube, Vimeo and direct links with one element, so that videos do not slow the page.  
  *How it works:* Outside players load only after a click, with a poster image.
- [ ] **DEV-MED-08** · Should · Every adapter · **Partly built**  
  As a developer, when a video plays as a background, I want it to be muted, looped, light, and replaced by an image on weak connections, so that motion does not cost visitors their data.  
  *How it works:* A pause button is present.
- [ ] **DEV-MED-09** · Should · Every adapter · **Missing**  
  As a developer, when I add audio, I want a player with title, cover, speed and transcript, so that sermons, podcasts and lessons work well.  
  *How it works:* It keeps playing while visitors change page if I choose.
- [ ] **DEV-MED-10** · Should · Every adapter · **Built**  
  As a developer, when I add a map, I want an address or pin with zoom, style and a directions link, so that maps are quick and private.  
  *How it works:* A still picture shows first and the live map loads on click.
- [ ] **DEV-MED-11** · Must · Every adapter · **Partly built**  
  As a developer, when I embed outside code, I want a sandboxed embed element with a clear list of what it may do, so that a bad widget cannot harm my site or my computer.  
  *How it works:* It runs in an isolated frame on another origin and can never reach Studiora's own functions.
- [ ] **DEV-MED-12** · Should · Every adapter · **Missing**  
  As a developer, when I paste a link to a known service, I want it to become the right embed by itself, so that I do not hunt for embed codes.  
  *How it works:* Posts, forms, calendars and documents are recognised, with a plain link as an option.
- [ ] **DEV-MED-13** · Should · Every adapter · **Missing**  
  As a developer, when I show a PDF, I want an inline viewer, a cover with a link, or a plain link, so that documents are comfortable to read.  
  *How it works:* Phones get the cover version by default.
- [ ] **DEV-MED-14** · Could · Every adapter · **Missing**  
  As a developer, when I work with animation files, I want support for Lottie and animated SVG with play rules, so that small animations stay light.  
  *How it works:* Play on view, hover, click or scroll, with a still frame as fallback.
- [ ] **DEV-MED-15** · Should · Every adapter · **Missing**  
  As a developer, when I replace an image used in many places, I want to swap the file once and have it change everywhere, so that the old logo is gone in one action.  
  *How it works:* A list shows the places before I confirm.

### 1.16 Interactive elements

**Look and feel:** Interactions answer within a tenth of a second, move in a way that explains what happened, and all work from the keyboard.

- [ ] **DEV-INT-01** · Must · Every adapter · **Missing**  
  As a developer, when I add tabs, I want horizontal, vertical, pills and underline styles with any content inside, so that dense content is easy to browse.  
  *How it works:* Tabs become an accordion on phones if I choose, and each has a shareable link.
- [ ] **DEV-INT-02** · Must · Every adapter · **Partly built**  
  As a developer, when I add an accordion, I want icons, position, open-one or open-many, and first-open settings, so that hidden text is still findable.  
  *How it works:* Content is in the page source and can be found by browser search.
- [ ] **DEV-INT-03** · Must · Every adapter · **Missing**  
  As a developer, when I add a popup, I want a designer for modal, drawer, bar and corner card, so that popups are polite and accessible.  
  *How it works:* Triggers are click, time, scroll, exit and address; focus returns to the trigger on close.
- [ ] **DEV-INT-04** · Must · Every adapter · **Built**  
  As a developer, when I add a slider, I want any element as a slide, with arrows, dots, drag, loop and autoplay, so that sliders work well and do not slow the page.  
  *How it works:* Autoplay pauses on hover and focus, and the first slide loads first.
- [ ] **DEV-INT-05** · Must · Every adapter · **Partly built**  
  As a developer, when I design a button, I want states for normal, hover, focus, pressed, loading and disabled, so that every button is complete.  
  *How it works:* I can see all states side by side and they come from a shared button style.
- [ ] **DEV-INT-06** · Should · Every adapter · **Missing**  
  As a developer, when I want a simple behaviour, I want to build it as a sentence: when this happens, do that to this element, so that I can make interactions without script.  
  *How it works:* Actions are show, hide, toggle, scroll to, play, set a value, add a class and go to.
- [ ] **DEV-INT-07** · Should · Every adapter · **Missing**  
  As a developer, when I add a tooltip or popover, I want to attach it to any element and choose its side, so that help text is available to all.  
  *How it works:* It moves to stay on screen and opens on focus and tap too.
- [ ] **DEV-INT-08** · Should · Every adapter · **Missing**  
  As a developer, when I add a countdown, I want a date, time zone and what happens at zero, so that campaign pages end properly.  
  *How it works:* It can hide itself, show another element or send to a page.
- [ ] **DEV-INT-09** · Should · Every adapter · **Missing**  
  As a developer, when I need a before-you-leave message, I want an exit trigger with a limit on how often it appears, so that it is not hostile.  
  *How it works:* The default is once every 14 days and never on phones.
- [ ] **DEV-INT-10** · Should · Every adapter · **Missing**  
  As a developer, when I build filters for a grid, I want buttons, dropdowns or ticks that filter items in place, so that visitors can share a filtered view.  
  *How it works:* The result count is announced and the address keeps the choice.
- [ ] **DEV-INT-11** · Should · Every adapter · **Missing**  
  As a developer, when I make a comparison table, I want fixed first column, highlighted column and phone layout, so that tables stay usable on small screens.  
  *How it works:* Phones compare two columns with a chooser.
- [ ] **DEV-INT-12** · Could · Every adapter · **Missing**  
  As a developer, when I build a quiz or calculator, I want fields, simple formulas and result screens, so that I can offer useful tools without code.  
  *How it works:* Formulas are checked while I type and tested with sample values.
- [ ] **DEV-INT-13** · Should · Every adapter · **Missing**  
  As a developer, when I test interactions, I want an Interact mode in the canvas that behaves as the live page, so that I check behaviour without publishing.  
  *How it works:* Pressing P toggles it and a frame colour shows that editing is off.
- [ ] **DEV-INT-14** · Should · Every adapter · **Missing**  
  As a developer, when I look for what an element does, I want a list of all interactions on the page, so that old behaviours are easy to find.  
  *How it works:* Clicking one selects its trigger and highlights its target.
- [ ] **DEV-INT-15** · Could · Every adapter · **Missing**  
  As a developer, when I want scroll effects, I want reveal, parallax, pin and progress linked to scrolling, so that the page stays smooth on cheap phones.  
  *How it works:* A timeline shows the start and end, and a limit warns if too many run together.

### 1.17 Reusable components

**Look and feel:** Main components and their copies are marked in one distinct colour, so I always know what I am about to change.

- [ ] **DEV-CMP-01** · Must · Studio · **Missing**  
  As a developer, when I repeat a block, I want to turn it into a component with linked copies, so that one edit updates all copies.  
  *How it works:* Right-click > Make component; copies show a purple outline.
- [ ] **DEV-CMP-02** · Must · Studio · **Missing**  
  As a developer, when I edit a component, I want a focused edit view that shows how many places use it, so that I do not break pages I forgot.  
  *How it works:* Changes preview in two or three real uses before I save.
- [ ] **DEV-CMP-03** · Must · Studio · **Missing**  
  As a developer, when copies need different content, I want to expose text, image, link, colour and on-off properties, so that one component serves many cases.  
  *How it works:* Exposed properties show in the Inspector with the names I give.
- [ ] **DEV-CMP-04** · Should · Studio · **Missing**  
  As a developer, when a component has versions, I want variants such as size, style and state with a chooser, so that buttons and cards are managed in one place.  
  *How it works:* Variants sit in a grid and share what is common.
- [ ] **DEV-CMP-05** · Should · Studio · **Missing**  
  As a developer, when I change a copy locally, I want overrides to be marked and easy to reset or push to the main component, so that I control differences on purpose.  
  *How it works:* A list shows each override with both values.
- [ ] **DEV-CMP-06** · Should · Studio · **Missing**  
  As a developer, when a component should accept any content, I want slots where other elements can be dropped, so that cards and modals are flexible and safe.  
  *How it works:* A slot can limit which elements it takes.
- [ ] **DEV-CMP-07** · Must · Studio · **Missing**  
  As a developer, when I detach a copy, I want it to become normal elements with the same look, so that I have a way out.  
  *How it works:* The action says that it will no longer receive updates.
- [ ] **DEV-CMP-08** · Should · Studio · **Missing**  
  As a developer, when I place components inside components, I want it to work to any depth with no loops, so that I can build a real system.  
  *How it works:* A loop is refused with a clear explanation.
- [ ] **DEV-CMP-09** · Should · Studio · **Missing**  
  As a developer, when I delete a component in use, I want a list of uses and a choice to detach or replace, so that pages never show holes.  
  *How it works:* It cannot be deleted silently.
- [ ] **DEV-CMP-10** · Should · Studio · **Missing**  
  As a developer, when I publish components to a team library, I want version numbers and notes, so that updates are calm and deliberate.  
  *How it works:* Sites choose when to update, with a visual comparison.
- [ ] **DEV-CMP-11** · Could · Studio · **Missing**  
  As a developer, when I write a component in code, I want to give it properties that appear as normal controls, so that coded and visual parts work the same way.  
  *How it works:* The definition is a small typed file and reloads as I save.
- [ ] **DEV-CMP-12** · Should · Studio · **Missing**  
  As a developer, when I clean up a project, I want a list of components never used and near-duplicates, so that the library stays small.  
  *How it works:* Merging shows both side by side.

### 1.18 Responsive design

**Look and feel:** Moving between devices feels like one page stretching, with changes for each size clearly marked.

- [ ] **DEV-RSP-01** · Must · Every adapter · **Partly built**  
  As a developer, when I design for several screens, I want breakpoints for desktop, laptop, tablet, phone landscape and phone, so that I can match my real audience.  
  *How it works:* Widths can be changed and added, up to 7, with icons in the status bar.
- [ ] **DEV-RSP-02** · Must · Every adapter · **Partly built**  
  As a developer, when I change a value at a smaller size, I want it to apply only there and below, with a coloured mark, so that I always know what comes from where.  
  *How it works:* Hovering over the mark shows the value at each size.
- [ ] **DEV-RSP-03** · Must · Every adapter · **Missing**  
  As a developer, when I drag the canvas edge, I want the page to resize fluidly with the width shown, so that I find the exact width where a layout breaks.  
  *How it works:* Markers on the ruler show the breakpoints and content problems.
- [ ] **DEV-RSP-04** · Should · Every adapter · **Missing**  
  As a developer, when I check every size at once, I want a wall view with all breakpoints next to each other, so that I compare without switching.  
  *How it works:* Selecting an element selects it in all, and I can edit in any.
- [ ] **DEV-RSP-05** · Must · Every adapter · **Missing**  
  As a developer, when I hide something on phones, I want a warning that it is still downloaded, with an option to leave it out, so that phones are not slowed by invisible content.  
  *How it works:* The second option removes it from the phone output when possible.
- [ ] **DEV-RSP-06** · Should · Every adapter · **Missing**  
  As a developer, when I set text sizes, I want fluid sizes that grow between a minimum and a maximum, so that headings fit without five manual sizes.  
  *How it works:* A small curve shows the size at each width.
- [ ] **DEV-RSP-07** · Should · Every adapter · **Missing**  
  As a developer, when a component sits in a narrow column, I want it to respond to its own width, so that cards adapt wherever I put them.  
  *How it works:* I choose between page width and container width for each rule.
- [ ] **DEV-RSP-08** · Must · Every adapter · **Missing**  
  As a developer, when a page has phone problems, I want a list of overflow, tiny text and small tap targets, so that I catch them before visitors do.  
  *How it works:* Each item jumps to the element and offers a fix.
- [ ] **DEV-RSP-09** · Must · Every adapter · **Missing**  
  As a developer, when I want to see a page on my own phone, I want a QR code that opens a live preview, so that I test on a real device.  
  *How it works:* Changes appear on the phone within 2 seconds over the local network.
- [ ] **DEV-RSP-10** · Should · Every adapter · **Missing**  
  As a developer, when I design for print, I want a print breakpoint with page breaks and hidden parts, so that forms and recipes print well.  
  *How it works:* A page preview shows A4 and Letter.
- [ ] **DEV-RSP-11** · Should · Every adapter · **Missing**  
  As a developer, when I design for dark mode, I want a dark set of tokens with a preview switch, so that the site respects the visitor's choice.  
  *How it works:* Images can have a dark version.
- [ ] **DEV-RSP-12** · Should · Every adapter · **Partly built**  
  As a developer, when I choose a device preview, I want common device frames with notch, browser bars and keyboard, so that full-height sections are judged properly.  
  *How it works:* Sizes come from a list that is updated with the app.
- [ ] **DEV-RSP-13** · Should · Every adapter · **Missing**  
  As a developer, when I copy a layout from one size to another, I want copy or clear the changes of a breakpoint, so that I can start a size again.  
  *How it works:* It works for an element, a section or the page.

### 1.19 Content types and dynamic data

**Look and feel:** Data modelling looks like drawing cards and connecting them. The word 'schema' is never needed to get started.

**Across CMSs:** Studiora describes the model once. Each adapter creates it with the CMS's own content types and fields, or reports it. The entries live in the CMS.

- [ ] **DEV-DAT-01** · Must · CMS runs it · **Planned**  
  As a developer, when I need structured content, I want to create a content type with named fields, so that news, staff and courses each have their form.  
  *How it works:* Field types are text, rich text, number, date, choice, image, file, link, colour, place, yes/no, list, relation and blocks.
- [ ] **DEV-DAT-02** · Must · CMS runs it · **Planned**  
  As a developer, when I set up a field, I want label, help text, default, required, limits and unique, so that editors get clear forms.  
  *How it works:* The form preview beside it updates live.
- [ ] **DEV-DAT-03** · Must · CMS runs it · **Planned**  
  As a developer, when two types belong together, I want relations of one-to-one, one-to-many and many-to-many, so that a teacher links to classes both ways.  
  *How it works:* I draw a line between cards and name both sides.
- [ ] **DEV-DAT-04** · Must · CMS runs it · **Partly built**  
  As a developer, when I design a detail page, I want one template that fills from each entry, so that I design for real data.  
  *How it works:* A picker at the top lets me preview any entry, including the longest and the emptiest.
- [ ] **DEV-DAT-05** · Must · CMS runs it · **Planned**  
  As a developer, when I bind an element to a field, I want a small data icon on every property that can be bound, so that linking data is visual.  
  *How it works:* Bound values show as chips and fall back to a text I set.
- [ ] **DEV-DAT-06** · Must · CMS runs it · **Partly built**  
  As a developer, when I show many entries, I want a collection list with filter, sort, limit, offset and paging, so that I can build any listing.  
  *How it works:* Filters read as sentences and the result count is live.
- [ ] **DEV-DAT-07** · Should · CMS runs it · **Planned**  
  As a developer, when a list has no results, I want to design the empty state, so that visitors never see a blank hole.  
  *How it works:* The editor can show it on demand.
- [ ] **DEV-DAT-08** · Should · CMS runs it · **Planned**  
  As a developer, when I want addresses that make sense, I want address patterns such as /news/{year}/{title}, so that links keep working.  
  *How it works:* Changing a pattern creates redirects for old addresses.
- [ ] **DEV-DAT-09** · Must · CMS runs it · **Planned**  
  As a developer, when I have data in a file, I want to import CSV, Excel or JSON with field matching, so that moving in is safe.  
  *How it works:* It shows the first rows, flags errors by line, and can be undone as a whole.
- [ ] **DEV-DAT-10** · Must · CMS runs it · **Planned**  
  As a developer, when I want my data out, I want to export any type as CSV or JSON, so that I am never locked in.  
  *How it works:* Files and relations are included as links or in a ZIP.
- [ ] **DEV-DAT-11** · Should · CMS runs it · **Planned**  
  As a developer, when data lives in another system, I want to read from a REST or GraphQL address, so that I can show outside data.  
  *How it works:* Secrets stay on the server, results are cached, and a sample response is shown.
- [ ] **DEV-DAT-12** · Should · CMS runs it · **Planned**  
  As a developer, when I need computed values, I want simple formulas on fields, such as price with tax or reading time, so that I do not need a script for basics.  
  *How it works:* Suggestions appear as I type and errors are in plain words.
- [ ] **DEV-DAT-13** · Should · CMS runs it · **Planned**  
  As a developer, when I rename or remove a field, I want to see every page and template that uses it, so that the site does not break quietly.  
  *How it works:* The change is blocked until each use is fixed or accepted.
- [ ] **DEV-DAT-14** · Should · CMS runs it · **Partly built**  
  As a developer, when content belongs in groups, I want categories in a tree and free tags, so that browsing works by topic.  
  *How it works:* Each has its own page, image and description.
- [ ] **DEV-DAT-15** · Should · CMS runs it · **Planned**  
  As a developer, when I want global values, I want site-wide fields such as phone, address, opening hours and social links, so that facts are changed once.  
  *How it works:* They can be used in any text by typing @.
- [ ] **DEV-DAT-16** · Should · CMS runs it · **Planned**  
  As a developer, when I need one-off structured pages, I want single types such as Home or Contact with their own fields, so that editors find them at once.  
  *How it works:* They sit apart from lists in the sidebar.
- [ ] **DEV-DAT-17** · Should · CMS runs it · **Planned**  
  As a developer, when an entry needs free layout, I want a blocks field where editors add allowed sections in any order, so that freedom stays within the design.  
  *How it works:* I choose which sections are allowed and how many.
- [ ] **DEV-DAT-18** · Should · CMS runs it · **Planned**  
  As a developer, when I run several sites, I want to share content types between them as packages, so that I do not model the same thing twice.  
  *How it works:* Updates are offered with a list of changes.
- [ ] **DEV-DAT-19** · Should · CMS runs it · **Planned**  
  As a developer, when I check a data model, I want a diagram of all types and relations, so that I can explain it to a client.  
  *How it works:* I can arrange, print and export it as an image.
- [ ] **DEV-DAT-20** · Must · CMS runs it · **Planned**  
  As a developer, when I change the model on a live site, I want the change to run as a safe step with a backup first, so that live data is not lost.  
  *How it works:* It reports how many entries change and can be rolled back.
- [ ] **DEV-DAT-21** · Should · CMS runs it · **Planned**  
  As a developer, when entries are visible to some people only, I want rules by role, owner and state on each type, so that private data stays private.  
  *How it works:* A View as switch shows what each role sees.
- [ ] **DEV-DAT-22** · Could · CMS runs it · **Planned**  
  As a developer, when I have thousands of entries, I want lists of 100,000 entries that filter in under 300 ms, so that large sites stay quick.  
  *How it works:* Useful indexes are suggested with one click to add.

### 1.20 Forms

**Look and feel:** Forms are kind: clear labels, errors beside the field in plain words, and nothing typed is ever lost.

**Across CMSs:** Studiora designs the form. Sending, storing and spam checks belong to the CMS or a companion, and a CMS with no delivery says so.

- [ ] **DEV-FRM-01** · Must · CMS runs it · **Partly built**  
  As a developer, when I add a form, I want prefab forms for contact, quote, booking, signup, survey, application and feedback, so that I get a working form in one minute.  
  *How it works:* They take on site styles and work when dropped in.
- [ ] **DEV-FRM-02** · Must · CMS runs it · **Partly built**  
  As a developer, when I build a form, I want fields for text, email, phone, number, date, time, choices, file, signature, rating, address and consent, so that layouts are as free as the page.  
  *How it works:* Fields drag into rows and columns like any other element.
- [ ] **DEV-FRM-03** · Must · CMS runs it · **Partly built**  
  As a developer, when a visitor makes a mistake, I want checks that run when leaving a field, with messages I can edit, so that people can finish.  
  *How it works:* The first error gets focus on submit.
- [ ] **DEV-FRM-04** · Should · CMS runs it · **Missing**  
  As a developer, when the form is long, I want several steps with progress, back and saved answers, so that visitors do not start again.  
  *How it works:* Answers are kept on the device until submitted.
- [ ] **DEV-FRM-05** · Should · CMS runs it · **Missing**  
  As a developer, when some questions depend on others, I want rules to show, hide or require fields, so that short forms stay short.  
  *How it works:* Rules read as sentences and can be tested in the editor.
- [ ] **DEV-FRM-06** · Must · CMS runs it · **Partly built**  
  As a developer, when a form is submitted, I want entries kept by the site's CMS and an email sent, so that no enquiry is lost.  
  *How it works:* The adapter uses the CMS's own storage or a small companion, and a failed email never loses the entry.
- [ ] **DEV-FRM-07** · Should · CMS runs it · **Missing**  
  As a developer, when I handle submissions, I want a table with search, filter, notes, status, export and delete, so that I can run a small process.  
  *How it works:* Columns can be picked and saved as views.
- [ ] **DEV-FRM-08** · Must · CMS runs it · **Partly built**  
  As a developer, when bots attack a form, I want quiet spam protection that asks nothing of people, so that real messages are not thrown away.  
  *How it works:* Suspected spam goes to its own folder for 30 days.
- [ ] **DEV-FRM-09** · Should · CMS runs it · **Missing**  
  As a developer, when someone submits a form, I want an automatic reply with their answers, so that people know that it worked.  
  *How it works:* The template uses fields as chips and has a test send.
- [ ] **DEV-FRM-10** · Should · CMS runs it · **Missing**  
  As a developer, when I connect other tools, I want webhooks and ready connections for spreadsheets, mail lists and chat, so that data goes where it is needed.  
  *How it works:* Each delivery is logged and can be sent again.
- [ ] **DEV-FRM-11** · Must · CMS runs it · **Missing**  
  As a developer, when visitors upload files, I want limits on size and type, with a virus scan when available, so that uploads are not a risk.  
  *How it works:* Files are stored privately and links expire.
- [ ] **DEV-FRM-12** · Should · CMS runs it · **Missing**  
  As a developer, when a form ends, I want a choice of message, page or next form, so that the ending feels deliberate.  
  *How it works:* The message replaces the form with no jump.
- [ ] **DEV-FRM-13** · Should · CMS runs it · **Missing**  
  As a developer, when personal data is collected, I want a retention period per form with automatic deletion, so that privacy rules are met by default.  
  *How it works:* The editor shows what is kept and for how long.
- [ ] **DEV-FRM-14** · Could · CMS runs it · **Missing**  
  As a developer, when a form takes payment, I want an amount that is fixed, chosen or calculated, so that donations and fees need no shop.  
  *How it works:* Card and mobile money use the shop's payment settings.
- [ ] **DEV-FRM-15** · Should · CMS runs it · **Missing**  
  As a developer, when the connection drops while submitting, I want the form to keep the answers and retry, so that work is not lost on weak networks.  
  *How it works:* A message explains it and offers to copy the answers.

### 1.21 Ready-made modules

**Look and feel:** A module is a content type, its pages and its sections, working together from the first click.

**Across CMSs:** A module is a content model plus designed pages. The CMS or its usual add-on runs it.

- [ ] **DEV-APP-01** · Should · CMS runs it · **Partly built**  
  As a developer, when I add a blog, I want articles, authors, categories, list, detail, feed and related posts, so that news is ready in ten minutes.  
  *How it works:* All parts are normal sections that I can redesign.
- [ ] **DEV-APP-02** · Should · CMS runs it · **Missing**  
  As a developer, when I add events, I want dates, repeats, places, tickets, calendar, list and map views, so that events are complete.  
  *How it works:* Calendar files and reminders are included.
- [ ] **DEV-APP-03** · Should · CMS runs it · **Missing**  
  As a developer, when I add booking, I want services, staff, hours, breaks, buffers and confirmations, so that double bookings do not happen.  
  *How it works:* It reads busy times from common calendars.
- [ ] **DEV-APP-04** · Should · CMS runs it · **Missing**  
  As a developer, when I add courses, I want lessons, progress, quizzes, files and certificates, so that a school or trainer can start.  
  *How it works:* Lessons can open by date or by progress.
- [ ] **DEV-APP-05** · Should · CMS runs it · **Missing**  
  As a developer, when I add a directory, I want entries with filters, map, categories and submit form, so that associations can list their members.  
  *How it works:* New entries wait for approval.
- [ ] **DEV-APP-06** · Should · CMS runs it · **Missing**  
  As a developer, when I add a portfolio, I want projects with large pictures, facts and next project links, so that creative work is shown well.  
  *How it works:* Pages share one template with free parts.
- [ ] **DEV-APP-07** · Should · CMS runs it · **Missing**  
  As a developer, when I add a knowledge base, I want articles in a tree with search, feedback and versions, so that questions are answered once.  
  *How it works:* It can be public or for members.
- [ ] **DEV-APP-08** · Should · CMS runs it · **Missing**  
  As a developer, when I add a podcast or sermon archive, I want episodes with audio, notes, series and speakers, so that one upload reaches all.  
  *How it works:* A feed for podcast apps is made.
- [ ] **DEV-APP-09** · Should · CMS runs it · **Missing**  
  As a developer, when I add jobs, I want openings with place, type, end date and application form, so that vacancies are found.  
  *How it works:* Search data for job posts is added.
- [ ] **DEV-APP-10** · Should · CMS runs it · **Missing**  
  As a developer, when I add a donations module, I want campaigns with goal, progress, one-off and monthly gifts, so that fundraising is clear.  
  *How it works:* Givers can stay anonymous.
- [ ] **DEV-APP-11** · Should · CMS runs it · **Missing**  
  As a developer, when I remove a module, I want a choice to keep, export or delete its content, so that there are no remains.  
  *How it works:* Pages that depend on it are listed.

### 1.22 Code, output and export

**Look and feel:** Code is welcome everywhere and required nowhere. The output reads as if a careful person wrote it.

- [ ] **DEV-COD-01** · Must · Studio · **Partly built**  
  As a developer, when I select an element, I want to see and edit its HTML and CSS in a side drawer, so that I switch between both worlds.  
  *How it works:* Edits update the canvas at once, and what the visual tools cannot show is kept and marked.
- [ ] **DEV-COD-02** · Must · Studio · **Partly built**  
  As a developer, when I write custom CSS, I want an editor with completion, colour chips, errors and my tokens, so that I am not limited by the controls.  
  *How it works:* It can apply to an element, a page or the site.
- [ ] **DEV-COD-03** · Should · Studio · **Partly built**  
  As a developer, when I write script, I want a scoped script per element, page or site with type hints, so that I can extend safely.  
  *How it works:* Scripts run in preview only when I allow them.
- [ ] **DEV-COD-04** · Must · Studio · **Built**  
  As a developer, when I look at the published code, I want meaningful tags, short class names, no empty wrappers and no inline styles, so that it is fast and I am proud of it.  
  *How it works:* A simple page has no framework script at all.
- [ ] **DEV-COD-05** · Must · Studio · **Built**  
  As a developer, when I want to leave or self-host, I want to export the whole site as plain files, so that I own my work.  
  *How it works:* The export opens without Studiora and includes fonts, images and redirects.
- [ ] **DEV-COD-06** · Should · Studio · **Missing**  
  As a developer, when I hand over to a framework project, I want to export components for common frameworks, so that the design does not need to be rebuilt.  
  *How it works:* Names, properties and tokens are kept.
- [ ] **DEV-COD-07** · Should · Studio · **Missing**  
  As a developer, when I have an existing HTML page, I want to import it and get editable containers, so that I can modernise old sites.  
  *How it works:* Parts that could not be mapped stay as code blocks and are listed.
- [ ] **DEV-COD-08** · Must · Studio · **Partly built**  
  As a developer, when I prefer my own code editor, I want the project stored as readable files in a folder, so that I can use any tool.  
  *How it works:* Changes made outside appear in Studiora within a second, and unsaved work is never thrown away.
- [ ] **DEV-COD-09** · Should · Studio · **Missing**  
  As a developer, when I need server logic, I want small functions compiled into an extension for the home CMS, so that I do not run a second backend.  
  *How it works:* They use that CMS's own routes, schedules and logs.
- [ ] **DEV-COD-10** · Must · Studio · **Missing**  
  As a developer, when I store secret keys, I want an environment area apart from site files, so that keys do not leak.  
  *How it works:* Secrets are never exported, never sent to the browser and are hidden after saving.
- [ ] **DEV-COD-11** · Must · Studio · **Missing**  
  As a developer, when I need the data from outside, I want the CMS's own content API to be found and described, so that a mobile app can use the same content.  
  *How it works:* The adapter lists the addresses with examples using my own types.
- [ ] **DEV-COD-12** · Should · Studio · **Missing**  
  As a developer, when I need scoped API access, I want keys with read or write per type, an end date and a log of use, so that I can give partners exactly what they need.  
  *How it works:* The key is shown once.
- [ ] **DEV-COD-13** · Should · Studio · **Missing**  
  As a developer, when I need events sent elsewhere, I want signed webhooks for publish, entry, form and order events, so that connections are reliable.  
  *How it works:* Failed ones retry and can be replayed by hand.
- [ ] **DEV-COD-14** · Must · Studio · **Missing**  
  As a developer, when I work from a terminal, I want a command line tool to create, run, build, publish, import, export and back up, so that I can automate everything.  
  *How it works:* Every command has a plain help text and a machine-readable output.
- [ ] **DEV-COD-15** · Should · Studio · **Missing**  
  As a developer, when I add head or body code, I want a managed list with name, place, pages and consent category, so that I know what runs on the site.  
  *How it works:* Each can be switched off without deleting it.
- [ ] **DEV-COD-16** · Should · Studio · **Missing**  
  As a developer, when my CSS conflicts with a style, I want an explanation of which rule wins and why, so that I fix it in seconds.  
  *How it works:* It lists the rules in order with a link to each.
- [ ] **DEV-COD-17** · Could · Studio · **Missing**  
  As a developer, when I use the app with an AI assistant, I want a documented way for it to read and change a page with my approval, so that I stay in charge.  
  *How it works:* Every change appears as a reviewable step with undo.

### 1.23 Versions, branches and testing

**Look and feel:** History looks like a calm timeline of pictures and names that anyone can read.

- [ ] **DEV-VER-01** · Must · Studio · **Partly built**  
  As a developer, when I save, I want automatic saving every few seconds and on every blur, with a clear saved sign, so that I stop thinking about saving.  
  *How it works:* A power cut costs me at most 5 seconds of work.
- [ ] **DEV-VER-02** · Must · Studio · **Built**  
  As a developer, when I reach a good point, I want to name a version, so that I can go back with confidence.  
  *How it works:* Versions show a picture, author and time and can be compared side by side.
- [ ] **DEV-VER-03** · Must · Studio · **Partly built**  
  As a developer, when I restore an old version, I want to restore the site, a page or one element, so that going back is safe.  
  *How it works:* Restoring makes a new version and never deletes newer work.
- [ ] **DEV-VER-04** · Should · Studio · **Missing**  
  As a developer, when I try a big redesign, I want a branch of the site with its own preview address, so that the live site is left alone.  
  *How it works:* Merging shows a visual list of differences with keep mine or theirs.
- [ ] **DEV-VER-05** · Should · Studio · **Partly built**  
  As a developer, when I use Git, I want the project folder to work with it and give clean differences, so that reviews are readable.  
  *How it works:* Files are stable in order and one element per block.
- [ ] **DEV-VER-06** · Should · Studio · **Partly built**  
  As a developer, when I compare versions, I want a visual comparison with a slider and a list of changes, so that I can say what changed.  
  *How it works:* It works for layout, text, data and settings.
- [ ] **DEV-VER-07** · Must · Studio · **Missing**  
  As a developer, when I am about to publish, I want a check for broken links, missing alt text, placeholders, errors and slow parts, so that I publish without surprises.  
  *How it works:* Problems are sorted into Must fix and Good to know with a button to each.
- [ ] **DEV-VER-08** · Should · Studio · **Missing**  
  As a developer, when I want to test on many browsers, I want screenshots of a page in the main browsers and sizes, so that I catch visual breakage.  
  *How it works:* Differences from the last version are highlighted.
- [ ] **DEV-VER-09** · Should · Studio · **Missing**  
  As a developer, when a page feels slow, I want a breakdown by image, font, script and data with the saving for each, so that I know what to do first.  
  *How it works:* Fix buttons are offered where the fix is safe.
- [ ] **DEV-VER-10** · Should · Studio · **Missing**  
  As a developer, when I need a staging site, I want a private copy with its own data and password, so that clients test without touching live data.  
  *How it works:* I can push design, content or both, in either direction.
- [ ] **DEV-VER-11** · Should · Studio · **Missing**  
  As a developer, when something breaks in preview, I want a console with errors in plain words and the element concerned, so that I debug inside the app.  
  *How it works:* Clicking selects the element or opens the code line.

### 1.24 Keyboard and speed

**Look and feel:** An expert should be able to build a page with barely a touch of the mouse.

- [ ] **DEV-KEY-01** · Must · Studio · **Partly built**  
  As a developer, when I learn shortcuts, I want a searchable shortcut sheet on the ? key, so that I get faster every week.  
  *How it works:* It shows what works in the current place first.
- [ ] **DEV-KEY-02** · Should · Studio · **Missing**  
  As a developer, when I come from another tool, I want shortcut sets like Figma, InDesign and VS Code, so that my habits still work.  
  *How it works:* Conflicts are listed and can be changed.
- [ ] **DEV-KEY-03** · Must · Studio · **Partly built**  
  As a developer, when I press / on the canvas, I want quick insert at the current place, so that I build at typing speed.  
  *How it works:* Typing '3col' or 'wave' finds the matching layout or divider.
- [ ] **DEV-KEY-04** · Should · Studio · **Missing**  
  As a developer, when I type a short formula such as row>col*3>img+h3+p, I want it to expand into that structure, so that complex structures take one line.  
  *How it works:* A live preview shows the tree before I press Enter.
- [ ] **DEV-KEY-05** · Should · Studio · **Missing**  
  As a developer, when I need the same edit on many elements, I want find and replace for text, links, styles and classes across the site, so that site-wide changes are safe.  
  *How it works:* It lists matches with previews and ticks, and can be undone.
- [ ] **DEV-KEY-06** · Should · Studio · **Partly built**  
  As a developer, when I work on a huge site, I want the editor to open a 500-page project in under 4 seconds, so that size does not slow me down.  
  *How it works:* Pages load when needed and memory stays below 600 MB.
- [ ] **DEV-KEY-07** · Must · Studio · **Partly built**  
  As a developer, when I type or drag, I want feedback within 16 ms and no dropped letters, so that the tool feels alive in my hands.  
  *How it works:* This is measured in every release on a low-cost reference laptop.

### 1.25 The desktop app as a good citizen

**Look and feel:** On each system it feels at home: right menus, right shortcuts, right file dialogs.

**Across CMSs:** DEV-DSK-07 follows the one-window decision (ADR 0010).

- [ ] **DEV-DSK-01** · Must · App · **Partly built**  
  As a developer, when I install Studiora, I want a signed installer under 60 MB with no extra runtime to look for, so that I start in two minutes.  
  *How it works:* A missing web view is installed with one click.
- [ ] **DEV-DSK-02** · Must · App · **Partly built**  
  As a developer, when I use macOS, Windows or Linux, I want the menus, shortcuts and window buttons of that system, so that my habits work.  
  *How it works:* Cmd and Ctrl, title bar and dialogs follow the system.
- [ ] **DEV-DSK-03** · Must · App · **Missing**  
  As a developer, when I double-click a project file, I want it to open in Studiora, so that I start from where the file is.  
  *How it works:* Recent projects also appear in the system's recent list.
- [ ] **DEV-DSK-04** · Must · App · **Built**  
  As a developer, when I have no internet, I want everything except online services to work, so that I can work on a plane or during an outage.  
  *How it works:* Fonts, icons, sections and help are on the disk.
- [ ] **DEV-DSK-05** · Should · App · **Missing**  
  As a developer, when I drop files on the app icon or canvas, I want them to be imported in the right place, so that I skip the import menu.  
  *How it works:* Images, documents, fonts and projects are recognised.
- [ ] **DEV-DSK-06** · Should · App · **Missing**  
  As a developer, when I close the window while publishing, I want the work to go on in the tray with a notice at the end, so that long tasks do not hold me up.  
  *How it works:* I can switch this off.
- [ ] **DEV-DSK-07** · Should · App · **Partly built**  
  As a developer, when I work on two projects, I want to move quickly between them, so that I can borrow from an older project.  
  *How it works:* One window stays the rule, with a project switcher, and copy and paste works across projects.
- [ ] **DEV-DSK-08** · Should · App · **Missing**  
  As a developer, when my disk or computer dies, I want to open my projects on another machine from sync or backup, so that I am back at work the same day.  
  *How it works:* The start page lists what is available.
- [ ] **DEV-DSK-09** · Should · App · **Missing**  
  As a developer, when my laptop runs on battery, I want the app to use less power, so that I get through the afternoon.  
  *How it works:* Previews and background work slow down and a small sign shows it.
- [ ] **DEV-DSK-10** · Should · App · **Missing**  
  As a developer, when I work on a screen with fractional scaling, I want sharp icons, lines and text, so that the tool looks precise.  
  *How it works:* It is tested at 100, 125, 150, 175 and 200%.

### 1.26 Working across desktop, browser and phone

**Look and feel:** One project, any device, no thinking about where the latest version is.

**Across CMSs:** Not started, and not needed for local work.

- [ ] **DEV-SYN-01** · Must · Later service · **Missing**  
  As a developer, when I connect the desktop app to a server, I want to sign in once and choose the site, so that no password lies in a file.  
  *How it works:* The sign-in opens in my browser and the key is kept in the system's safe store.
- [ ] **DEV-SYN-02** · Must · Later service · **Missing**  
  As a developer, when I work offline and come back, I want my changes and those of others to be joined, so that I never overwrite a colleague.  
  *How it works:* Only true conflicts are shown, side by side with pictures.
- [ ] **DEV-SYN-03** · Must · Later service · **Partly built**  
  As a developer, when I look at the sync sign, I want one of four states: saved here, sending, in sync, needs a decision, so that I know where my work is.  
  *How it works:* A click shows the list of changes.
- [ ] **DEV-SYN-04** · Should · Later service · **Missing**  
  As a developer, when the connection is slow, I want only changed parts to be sent, small things first, so that I stay in touch on mobile data.  
  *How it works:* Pictures wait in a queue that I can pause.
- [ ] **DEV-SYN-05** · Should · Later service · **Missing**  
  As a developer, when I start on the desktop and go to a meeting, I want to open the same page in the browser at the same place, so that I carry on without searching.  
  *How it works:* My open tabs are offered on the other device.
- [ ] **DEV-SYN-06** · Should · Later service · **Missing**  
  As a developer, when I choose what stays on my computer, I want to keep some sites only online, so that my disk does not fill up.  
  *How it works:* Small previews remain in the list.
- [ ] **DEV-SYN-07** · Should · Later service · **Built**  
  As a developer, when I do not want any cloud, I want to work only with local files for good, so that it is my choice.  
  *How it works:* The app does not nag.

### 1.27 AI help for building

**Look and feel:** A quiet assistant that proposes and shows its work. It never publishes.

- [ ] **DEV-AIH-01** · Should · Studio · **Missing**  
  As a developer, when I ask for a layout in words, I want a proposal made of real containers, rows and tokens, so that I can edit it like my own work.  
  *How it works:* It appears as a draft over the page with Accept, Change and Reject.
- [ ] **DEV-AIH-02** · Should · Studio · **Missing**  
  As a developer, when I select a section, I want to ask for changes such as 'calmer' or 'three columns with icons', so that I direct and choose.  
  *How it works:* Two or three versions are shown next to each other.
- [ ] **DEV-AIH-03** · Should · Studio · **Missing**  
  As a developer, when I bring a sketch or screenshot, I want it turned into containers with placeholder content, so that ideas become pages quickly.  
  *How it works:* Uncertain parts are marked, and others' logos and pictures are not copied.
- [ ] **DEV-AIH-04** · Should · Studio · **Missing**  
  As a developer, when I do not understand why something looks wrong, I want to ask 'Why is this not centred?', so that I learn while I work.  
  *How it works:* The answer names the property and the element with a fix button.
- [ ] **DEV-AIH-05** · Must · Studio · **Missing**  
  As a developer, when I worry about privacy, I want to see what is sent and to turn it off for a site, so that client work stays private.  
  *How it works:* A local model can be used, and off means no calls at all.
- [ ] **DEV-AIH-06** · Should · Studio · **Missing**  
  As a developer, when the assistant changes many places, I want one list of changes and one undo, so that I keep control.  
  *How it works:* Each can be taken or left.

### 1.28 Building on a tablet or touch screen

**Look and feel:** Touch gets its own way of working, with no tiny handles.

- [ ] **DEV-TCH-01** · Should · App · **Missing**  
  As a developer, when I build on a tablet, I want the ribbon to become a bottom bar with the same groups, so that I can work without a desk.  
  *How it works:* Tools are at least 44 px and the Inspector slides in from the side.
- [ ] **DEV-TCH-02** · Should · App · **Missing**  
  As a developer, when I move things with a finger, I want to hold, lift and drop with clear targets, so that I drop it right the first time.  
  *How it works:* A light vibration marks each valid place.
- [ ] **DEV-TCH-03** · Should · App · **Missing**  
  As a developer, when I use a pen, I want to write on the page as a comment or sketch a box that becomes a container, so that ideas flow in a meeting.  
  *How it works:* Finger moves the page while the pen draws.
- [ ] **DEV-TCH-04** · Should · App · **Missing**  
  As a developer, when I use a keyboard with the tablet, I want the same shortcuts as on the desktop, so that I do not relearn anything.  
  *How it works:* Holding Cmd shows them.
- [ ] **DEV-TCH-05** · Could · App · **Missing**  
  As a developer, when I show a page to a client on the tablet, I want a guided mode that hides all tools, so that it looks like the finished site.  
  *How it works:* A hidden corner gesture brings them back.
- [ ] **DEV-TCH-06** · Should · App · **Missing**  
  As a developer, when the app goes to the background, I want my state to be kept exactly, so that a phone call does not cost me my place.  
  *How it works:* It returns to the same element and zoom.

### 1.29 The premium feel

**Look and feel:** Premium means calm, precise and quick. These stories are tested like any other.

- [ ] **DEV-PRM-01** · Must · Studio · **Partly built**  
  As a developer, when I use the app all day, I want one family of icons, spaces and type in every screen, so that it feels made by one hand.  
  *How it works:* An interface kit is the only source for screens.
- [ ] **DEV-PRM-02** · Must · Studio · **Not checked**  
  As a developer, when I press, drag or drop, I want small physical responses such as a soft settle of 120 ms, so that the tool feels solid.  
  *How it works:* Motion never delays the next action.
- [ ] **DEV-PRM-03** · Must · Studio · **Partly built**  
  As a developer, when a screen is empty, I want a helpful picture, one sentence and the next action, so that I always know how to begin.  
  *How it works:* No empty screen is blank.
- [ ] **DEV-PRM-04** · Should · Studio · **Missing**  
  As a developer, when something loads, I want shapes of the coming content rather than a spinner, so that waiting feels short.  
  *How it works:* It appears only after 300 ms.
- [ ] **DEV-PRM-05** · Must · Studio · **Partly built**  
  As a developer, when I read texts in the app, I want short sentences in the same friendly tone, so that I never wonder what OK means.  
  *How it works:* Buttons say what they do, such as 'Publish 3 pages'.
- [ ] **DEV-PRM-06** · Should · Studio · **Missing**  
  As a developer, when I finish something big, I want a small sign of joy such as a neat animation at the first publish, so that the work feels rewarded.  
  *How it works:* It happens once and can be turned off.
- [ ] **DEV-PRM-07** · Should · Studio · **Not checked**  
  As a developer, when I look at the editor beside my page, I want neutral greys that do not change how colours look, so that my colour decisions are right.  
  *How it works:* The grey is measured.
- [ ] **DEV-PRM-08** · Should · Studio · **Not checked**  
  As a developer, when I zoom, scroll and pan, I want 60 images per second on a normal laptop, so that my hand and the page move as one.  
  *How it works:* It is measured with a page of 300 elements.

## Part 2. Adapter maker

*Teaches Studiora a new CMS. Works only inside one target folder, and is done when a stock install of that CMS proves it.*

47 stories.

### 2.1 Saying what the CMS can do

**Look and feel:** An adapter is honest first and clever second. The app never offers what the chosen CMS cannot deliver without saying so.

- [ ] **ADP-CAP-01** · Must · Every adapter · **Missing**  
  As an adapter maker, when I describe a CMS, I want one capability list that says, for every design feature, whether it is native, emulated, needs a companion or is not possible, so that nobody keeps three versions of the truth.  
  *How it works:* The list is data in the adapter, is checked by a test, and Studio, the export report and the docs all read the same list.
- [ ] **ADP-CAP-02** · Must · Every adapter · **Partly built**  
  As an adapter maker, when a feature cannot be carried, I want it to be reported by path, in plain words, with what to do instead, so that the person knows before exporting.  
  *How it works:* Each entry names the element, the effect on the visitor and the next step, and equal entries are grouped with a count.
- [ ] **ADP-CAP-03** · Must · Every adapter · **Partly built**  
  As an adapter maker, when a new element or setting is added to the design, I want every adapter to compile it or report it before it can be merged, so that no CMS falls behind in silence.  
  *How it works:* The coverage test runs over every registered adapter, with no hand-written list.
- [ ] **ADP-CAP-04** · Must · Every adapter · **Missing**  
  As an adapter maker, when the CMS changes between versions, I want capabilities by version range, so that old projects stay correct.  
  *How it works:* A project remembers the version it was made for, and the report uses it.
- [ ] **ADP-CAP-05** · Should · Every adapter · **Partly built**  
  As an adapter maker, when a feature needs an add-on in the CMS, I want to name the companion, why it is needed and what happens without it, so that no one is forced to install a plugin.  
  *How it works:* The exported theme still works without it, in a reduced form that is shown in the report.
- [ ] **ADP-CAP-06** · Should · Every adapter · **Missing**  
  As an adapter maker, when I compare CMSs for a client, I want a table of features by CMS made from the capability lists, so that we pick the CMS with open eyes.  
  *How it works:* It can be filtered to the features this project uses.
- [ ] **ADP-CAP-07** · Should · Every adapter · **Missing**  
  As an adapter maker, when Studio shows a command, I want it to carry a small sign when the home CMS only emulates or lacks it, so that designers are not surprised at export.  
  *How it works:* The sign explains itself on hover and never blocks the design.

### 2.2 Turning the design into native parts

**Look and feel:** The result looks as if an expert in that CMS had built it by hand.

- [ ] **ADP-MAP-01** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compile containers, rows and columns, I want the CMS's own layout parts where they exist and clean HTML and CSS where they do not, so that the design survives the trip.  
  *How it works:* Sizes, gaps and breakpoints match the canvas to the pixel at three widths.
- [ ] **ADP-MAP-02** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compile colours, fonts, sizes and spacing, I want the CMS's own design settings, so that the owner can adjust without Studiora.  
  *How it works:* Changing a colour in the CMS later changes the whole site.
- [ ] **ADP-MAP-03** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compile header, footer and sidebar, I want the CMS's regions, parts or positions, so that people recognise what they designed.  
  *How it works:* Each can be edited in the CMS under the name used in Studio.
- [ ] **ADP-MAP-04** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compile a menu, I want a native menu with its levels and links, so that the menu stays alive.  
  *How it works:* Links to pages stay links to pages, and the owner can edit the menu in the CMS.
- [ ] **ADP-MAP-05** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compile a named area, I want the place that the CMS lets owners fill, such as a region, position or widget area, so that areas work from the first minute.  
  *How it works:* The default content shows until it is filled.
- [ ] **ADP-MAP-06** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compile lists of posts and single posts, I want the CMS's own loop, fields and paging, so that content stays in the CMS.  
  *How it works:* An adapter for a CMS with no posts reports it.
- [ ] **ADP-MAP-07** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compile links, anchors and buttons, I want addresses that fit the CMS's own rules for pretty links, so that there are no dead links on day one.  
  *How it works:* A test visits every link on a fresh install.
- [ ] **ADP-MAP-08** · Should · Every adapter · **Partly built**  
  As an adapter maker, when I compile lists, dividers and icons, I want native parts when they can carry the style and shared CSS when not, so that small details are not lost.  
  *How it works:* Indicators, shapes and colours match the canvas.
- [ ] **ADP-MAP-09** · Should · Every adapter · **Partly built**  
  As an adapter maker, when I compile motion, sliders and popups, I want the shared, script-light version used by the canvas and the static export, so that each CMS behaves the same.  
  *How it works:* Without script everything is readable.
- [ ] **ADP-MAP-10** · Should · Every adapter · **Partly built**  
  As an adapter maker, when I compile forms, I want the CMS's own form or comment handling if it has one, or a companion, so that no message is lost.  
  *How it works:* Without delivery the form says so and never pretends to send.
- [ ] **ADP-MAP-11** · Should · Every adapter · **Partly built**  
  As an adapter maker, when I compile several languages, I want the CMS's own language system or the most used add-on, so that translations arrive linked.  
  *How it works:* The report says which add-on is needed and what is left to do by hand.
- [ ] **ADP-MAP-12** · Should · Every adapter · **Partly built**  
  As an adapter maker, when I compile search and sharing details, I want native titles, descriptions, social cards and sitemap, so that search results are clean.  
  *How it works:* Nothing is written twice when an add-on already does it.
- [ ] **ADP-MAP-13** · Should · Every adapter · **Partly built**  
  As an adapter maker, when I compile shop pages, I want the layout around the CMS's own product, cart and checkout parts, so that money is never in our hands.  
  *How it works:* Prices, stock, payment and orders always stay with the shop system.
- [ ] **ADP-MAP-14** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I write names into files, I want every name to be made safe for that CMS, so that installs do not fail on a name.  
  *How it works:* Very long names, accents and Arabic are tested.
- [ ] **ADP-MAP-15** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I put text into output, I want it escaped for the exact place where it lands, so that no text can break or attack a site.  
  *How it works:* Tests try quotes, tags, emoji and right-to-left text in every field.

### 2.3 Moving content with the design

**Look and feel:** Theme and content travel in two separate boxes, and neither breaks without the other.

- [ ] **ADP-CNT-01** · Must · Every adapter · **Partly built**  
  As an adapter maker, when a website is exported, I want pages, menus and media as a separate content package in the CMS's own import form, so that owners choose what they take.  
  *How it works:* The theme can be installed alone, and the content can be imported alone.
- [ ] **ADP-CNT-02** · Must · Every adapter · **Partly built**  
  As an adapter maker, when content is imported twice, I want the second run to update its own items and leave all others alone, so that nothing is doubled or overwritten.  
  *How it works:* Each item has a stable mark, and a dry run lists what would change.
- [ ] **ADP-CNT-03** · Must · Every adapter · **Partly built**  
  As an adapter maker, when the target site already has content, I want a warning and a list of clashes first, so that live sites are safe.  
  *How it works:* The default never changes the home page or existing pages.
- [ ] **ADP-CNT-04** · Should · Every adapter · **Missing**  
  As an adapter maker, when the CMS has no import, I want a small companion or a clear manual with the files in order, so that people are not left with a zip they cannot use.  
  *How it works:* The report tells this before export.
- [ ] **ADP-CNT-05** · Should · Every adapter · **Partly built**  
  As an adapter maker, when media is moved, I want files to arrive once, with their descriptions and the right sizes, so that pictures work at once.  
  *How it works:* Links in the content point to the new place.
- [ ] **ADP-CNT-06** · Should · Every adapter · **Missing**  
  As an adapter maker, when an existing site should come into Studiora, I want an importer for pages, menus, media, colours and fonts of that CMS, so that people can start from what they have.  
  *How it works:* It lists what came across and what could not.
- [ ] **ADP-CNT-07** · Could · Every adapter · **Missing**  
  As an adapter maker, when a site moves from one CMS to another, I want to import from the first and export for the second through the same neutral design, so that Studiora becomes the bridge.  
  *How it works:* A report compares pages, links and media before and after.

### 2.4 Seeing it on the real CMS

**Look and feel:** The preview is the real thing, running quietly on this computer.

- [ ] **ADP-RUN-01** · Should · Every adapter · **Partly built**  
  As an adapter maker, when the CMS can run locally, I want a live preview through one shared runtime contract, so that Studio needs no special cases.  
  *How it works:* Start, status, refresh and stop behave the same for every CMS.
- [ ] **ADP-RUN-02** · Must · Every adapter · **Partly built**  
  As an adapter maker, when the runtime is missing, I want one clear sentence and one button that fixes it, so that people are not stopped by a tool they have never heard of.  
  *How it works:* Technical details are folded away and can be copied.
  *Evidence:* UX-15 separates localized setup guidance from the full, selectable diagnostics and lists eligible tools. Automatic installation is not available.
- [ ] **ADP-RUN-03** · Should · Every adapter · **Partly built**  
  As an adapter maker, when the first start needs a download, I want the size, the progress and the option to do it later, so that slow connections are respected.  
  *How it works:* Later starts work offline.
  *Evidence:* UX-15 uses a read-only preflight and explicit Download now/Later. It shows an estimate only when known. Detailed download progress and offline coverage on every platform remain separate.
- [ ] **ADP-RUN-04** · Must · Every adapter · **Built**  
  As an adapter maker, when Studio closes, I want every local CMS to be stopped, so that the computer stays clean.  
  *How it works:* A test looks for anything left running.
- [ ] **ADP-RUN-05** · Should · Every adapter · **Partly built**  
  As an adapter maker, when I save while the preview runs, I want only changed files to be written, so that the preview keeps up.  
  *How it works:* A change is visible within 2 seconds with 500 MB of media in the project.
- [ ] **ADP-RUN-06** · Should · Every adapter · **Missing**  
  As an adapter maker, when a CMS cannot run locally, I want the canvas to say so and offer a private test address instead, so that there is no dead button.  
  *How it works:* The button for a live preview is not shown.

### 2.5 Adding and proving an adapter

**Look and feel:** A new CMS is one folder, one line in the registry and one proof.

- [ ] **ADP-NEW-01** · Must · Every adapter · **Missing**  
  As an adapter maker, when I start a new adapter, I want a command that creates the folder, the capability list, tests and docs from a template, so that I fill in one feature after the other.  
  *How it works:* It compiles at once and reports every feature as not yet supported.
- [ ] **ADP-NEW-02** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I work on it, I want to touch nothing outside my folder except the registry line, so that the core stays neutral.  
  *How it works:* A test fails when the core names a CMS.
- [ ] **ADP-NEW-03** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I claim that it works, I want a stock install of the CMS to prove it, so that 'supported' has a meaning.  
  *How it works:* The test installs the export, visits every page, checks the parts and looks for errors.
- [ ] **ADP-NEW-04** · Must · Every adapter · **Partly built**  
  As an adapter maker, when I compare the result, I want the canvas and the real CMS to be measured at phone, tablet and desktop width, so that what people see is what they get.  
  *How it works:* Differences above the agreed limit fail the test and come with pictures.
- [ ] **ADP-NEW-05** · Should · Every adapter · **Missing**  
  As an adapter maker, when the CMS publishes a new version, I want a scheduled run against it, so that we hear of it before our users.  
  *How it works:* A failure opens a task with the log.
- [ ] **ADP-NEW-06** · Should · Every adapter · **Missing**  
  As an adapter maker, when someone outside the team writes an adapter, I want to load it as an extension with the same contract, so that the list of CMSs can grow without us.  
  *How it works:* It runs without access to files or network beyond what it was given.
- [ ] **ADP-NEW-07** · Should · Every adapter · **Partly built**  
  As an adapter maker, when an adapter is young, I want a level shown everywhere: planned, trial, supported, so that trust matches the facts.  
  *How it works:* Each level has written conditions.
- [ ] **ADP-NEW-08** · Should · Every adapter · **Partly built**  
  As an adapter maker, when an adapter is added, I want the app to need no change in its screens, so that Studio stays generic.  
  *How it works:* Names, icons, pins and texts come from the adapter in each interface language.

### 2.6 Extensions for a CMS

**Look and feel:** A design can move between CMSs and hand-written code cannot, and the app is clear about the difference.

- [ ] **ADP-PLG-01** · Must · Every adapter · **Built**  
  As an adapter maker, when I choose to build an extension, I want to see that it is for one CMS and cannot be converted, so that there is no false hope.  
  *How it works:* The choice is explained in one line in the wizard.
- [ ] **ADP-PLG-02** · Should · Every adapter · **Planned**  
  As an adapter maker, when I build one from parts, I want to describe fields, forms, roles and blocks once and compile them per CMS, so that simple extensions become portable.  
  *How it works:* It starts with one CMS and is proven on a second.
- [ ] **ADP-PLG-03** · Should · Every adapter · **Missing**  
  As an adapter maker, when I write code by hand, I want checks for that CMS's rules on every save, so that reviews go through.  
  *How it works:* Problems link to the line and the rule.
- [ ] **ADP-PLG-04** · Should · Every adapter · **Missing**  
  As an adapter maker, when I test it, I want it loaded in the live preview with a button that reloads, so that I need no second tool.  
  *How it works:* Errors show in Studio.

## Part 3. Designer

*Cares about type, colour, rhythm and brand. Comes from Figma, InDesign or Illustrator and judges the tool in the first ten minutes.*

60 stories.

### 3.1 Design tokens and themes

**Look and feel:** The design system opens as a beautiful specimen page that I would be happy to show a client.

- [ ] **DSN-TOK-01** · Must · Every adapter · **Partly built**  
  As a designer, when I start a site, I want one place for colours, type, spacing, corners, shadows and motion, so that I set the look before building pages.  
  *How it works:* The page shows each token in use on real samples.
- [ ] **DSN-TOK-02** · Must · Every adapter · **Built**  
  As a designer, when I change a token, I want every page to update at once, so that a brand change takes minutes.  
  *How it works:* The canvas updates live, with the number of affected places shown.
- [ ] **DSN-TOK-03** · Must · Every adapter · **Built**  
  As a designer, when I name tokens, I want names by purpose such as Primary, Surface, Text and Line, so that the system survives a rebrand.  
  *How it works:* Raw values sit one level below for those who want them.
- [ ] **DSN-TOK-04** · Should · Every adapter · **Missing**  
  As a designer, when I try directions, I want several themes on one site with quick switching, so that clients can choose with their own eyes.  
  *How it works:* Themes can be compared side by side on the same page.
- [ ] **DSN-TOK-05** · Should · Every adapter · **Missing**  
  As a designer, when I need a campaign look, I want a theme for one page or one section, so that special pages stay in the system.  
  *How it works:* Children take on the section's theme by themselves.
- [ ] **DSN-TOK-06** · Must · Every adapter · **Missing**  
  As a designer, when a value is typed by hand, I want it to be flagged as off-system with the nearest token offered, so that the design does not drift.  
  *How it works:* A report lists all such values with a fix-all after preview.
- [ ] **DSN-TOK-07** · Should · Every adapter · **Missing**  
  As a designer, when I work across brands, I want to export and import tokens in a common JSON format, so that tokens travel between tools.  
  *How it works:* The import shows what will change.
- [ ] **DSN-TOK-08** · Should · Every adapter · **Missing**  
  As a designer, when I hand the site to others, I want to lock tokens so only designers can change them, so that the brand is protected.  
  *How it works:* Others see the swatches and a short note on who to ask.
- [ ] **DSN-TOK-09** · Should · Every adapter · **Missing**  
  As a designer, when I document the system, I want a style guide page made from live tokens and components, so that everybody uses the same reference.  
  *How it works:* It can be shared by link or PDF.
- [ ] **DSN-TOK-10** · Should · Every adapter · **Missing**  
  As a designer, when I start with no brand, I want a starter kit from a logo, a photo or three words, so that I have a good base to refine.  
  *How it works:* It proposes three complete themes that pass contrast checks.

### 3.2 Typography

**Look and feel:** Type controls belong to a typesetter's tool: precise, visual, with good defaults.

- [ ] **DSN-TYP-01** · Must · Every adapter · **Missing**  
  As a designer, when I choose fonts, I want a browser with my sentence shown in each font, so that I choose with real words.  
  *How it works:* Filters cover style, width, weights and languages, with favourites and pairings.
- [ ] **DSN-TYP-02** · Must · Every adapter · **Partly built**  
  As a designer, when I have licensed fonts, I want to upload them with their licence note, so that brand fonts load quickly.  
  *How it works:* Files are converted for the web and reduced to the characters needed.
- [ ] **DSN-TYP-03** · Must · Every adapter · **Partly built**  
  As a designer, when I set the type scale, I want sizes from a base and a ratio that I can adjust by hand, so that sizes relate to each other.  
  *How it works:* A preview shows all headings and body text together.
- [ ] **DSN-TYP-04** · Must · Every adapter · **Built**  
  As a designer, when I style text, I want size, weight, line height, letter spacing, case, colour and decoration, so that I have full control.  
  *How it works:* Variable fonts show sliders for each axis.
- [ ] **DSN-TYP-05** · Should · Every adapter · **Missing**  
  As a designer, when I set a headline, I want balanced line breaks and no lonely last word, so that titles look set by hand.  
  *How it works:* One switch, on by default for headings.
- [ ] **DSN-TYP-06** · Should · Every adapter · **Missing**  
  As a designer, when I set long text, I want control of line length, paragraph spacing, indent, drop cap and hyphenation by language, so that reading is pleasant.  
  *How it works:* A meter shows characters per line with the comfortable range.
- [ ] **DSN-TYP-07** · Should · Every adapter · **Missing**  
  As a designer, when a font has special features, I want switches for ligatures, small caps, old-style figures and tabular figures, so that details are right.  
  *How it works:* Only features present in the font are listed with a sample.
- [ ] **DSN-TYP-08** · Must · Every adapter · **Not checked**  
  As a designer, when fonts are loading, I want text to be visible at once with a matching fallback, so that the first view is stable.  
  *How it works:* The fallback is adjusted to the same width so lines do not jump.
- [ ] **DSN-TYP-09** · Should · Every adapter · **Partly built**  
  As a designer, when I want text effects, I want gradient fill, outline, highlight and text on a curve, so that effects do not hurt search or access.  
  *How it works:* The text stays real text.
- [ ] **DSN-TYP-10** · Should · Every adapter · **Partly built**  
  As a designer, when I save a text style, I want it to be used by name everywhere, including the writers' toolbar, so that writers never pick raw sizes.  
  *How it works:* Headings 1 to 6, lead, body, small and quote exist from the start.
- [ ] **DSN-TYP-11** · Should · Every adapter · **Missing**  
  As a designer, when I place text in columns, I want 2 to 4 balanced text columns, so that long copy can look like a magazine.  
  *How it works:* They fall back to one on small screens.
- [ ] **DSN-TYP-12** · Should · Every adapter · **Missing**  
  As a designer, when I mix languages, I want font choices per script, so that all languages look cared for.  
  *How it works:* Arabic, Chinese or Amharic text picks its own font by itself.

### 3.3 Colour

**Look and feel:** Colour picking is quick, and contrast is visible all the time rather than checked at the end.

- [ ] **DSN-COL-01** · Must · Studio · **Partly built**  
  As a designer, when I pick a colour, I want a picker with hex, RGB, HSL and OKLCH, site tokens first and an eyedropper, so that I find the exact shade quickly.  
  *How it works:* Recent colours are kept per site.
- [ ] **DSN-COL-02** · Must · Studio · **Missing**  
  As a designer, when I define a brand colour, I want a full range of light to dark steps made from it, so that I have enough tones for a whole interface.  
  *How it works:* Steps are even to the eye and can be adjusted.
- [ ] **DSN-COL-03** · Must · Studio · **Missing**  
  As a designer, when I set text on a background, I want the contrast result beside the picker, so that readability is part of the choice.  
  *How it works:* It shows AA and AAA and offers the nearest passing colour.
- [ ] **DSN-COL-04** · Should · Studio · **Partly built**  
  As a designer, when I design gradients, I want linear, radial, conic and mesh with editable stops on the canvas, so that gradients look rich.  
  *How it works:* Colours mix without a grey middle.
- [ ] **DSN-COL-05** · Should · Studio · **Missing**  
  As a designer, when I check my palette, I want previews for common colour-vision differences, so that meaning never rests on colour alone.  
  *How it works:* It works over the live canvas.
- [ ] **DSN-COL-06** · Should · Studio · **Missing**  
  As a designer, when I want dark mode, I want a proposed dark theme from my tokens, so that dark mode is designed and not just inverted.  
  *How it works:* I can fix each colour and compare both side by side.
- [ ] **DSN-COL-07** · Should · Studio · **Missing**  
  As a designer, when I pull colours from a photo, I want a palette of 5 to 8 colours, so that the site matches the pictures.  
  *How it works:* One click turns any into a token.
- [ ] **DSN-COL-08** · Should · Studio · **Missing**  
  As a designer, when I look at colours in use, I want a list of all colours on the site by frequency, so that the palette stays tight.  
  *How it works:* Near-duplicates can be merged.

### 3.4 Spacing, effects and finish

**Look and feel:** Finish is what people call premium: soft shadows, steady rhythm, nothing one pixel off.

- [ ] **DSN-SPC-01** · Must · Every adapter · **Built**  
  As a designer, when I set spacing, I want one scale used by margins, padding and gaps, so that the rhythm is the same everywhere.  
  *How it works:* The scale has names and can be fluid between phone and desktop.
- [ ] **DSN-SPC-02** · Should · Every adapter · **Missing**  
  As a designer, when I judge vertical rhythm, I want an overlay that shows spacing between sections, so that the page breathes evenly.  
  *How it works:* Uneven gaps are marked.
- [ ] **DSN-SPC-03** · Must · Every adapter · **Partly built**  
  As a designer, when I apply shadows, I want five levels made of soft layered shadows, so that depth looks natural.  
  *How it works:* Colour follows the surface so shadows never look dirty.
- [ ] **DSN-SPC-04** · Should · Every adapter · **Missing**  
  As a designer, when I use effects, I want blur, frosted glass, blend modes, filters, masks and noise, so that I use them with care.  
  *How it works:* Each shows its cost to speed as light, medium or heavy.
- [ ] **DSN-SPC-05** · Should · Every adapter · **Missing**  
  As a designer, when I use corners, I want radius tokens and nested corners that match, so that cards inside cards look right.  
  *How it works:* The inner radius is worked out from the padding.
- [ ] **DSN-SPC-06** · Should · Every adapter · **Missing**  
  As a designer, when I mask an image, I want shapes such as circle, arch, blob, hexagon or my own SVG, so that photos can match the brand's shapes.  
  *How it works:* The image can be moved inside the mask.
- [ ] **DSN-SPC-07** · Should · Every adapter · **Built**  
  As a designer, when I need a texture, I want patterns and grain from a small library, so that backgrounds feel rich and stay light.  
  *How it works:* They are vector or tiny files and use my tokens.
- [ ] **DSN-SPC-08** · Should · Every adapter · **Partly built**  
  As a designer, when I set borders, I want side by side control, gradient borders and fine hairlines, so that detail holds up close.  
  *How it works:* Hairlines look sharp on all screens.
- [ ] **DSN-SPC-09** · Should · Every adapter · **Missing**  
  As a designer, when I polish a page, I want a finishing checklist for alignment, spacing, widows, contrast and image quality, so that I do not rely on tired eyes.  
  *How it works:* Each item links to the place and can be ignored with a note.

### 3.5 Motion

**Look and feel:** Motion is short, physical and purposeful, with 150 to 400 ms as the default range.

- [ ] **DSN-ANI-01** · Must · Every adapter · **Built**  
  As a designer, when I add an entrance, I want presets such as fade, rise, scale, wipe and blur with a live preview, so that pages come alive quickly.  
  *How it works:* Delay, time and easing can be set, and groups can be staggered.
- [ ] **DSN-ANI-02** · Should · Every adapter · **Partly built**  
  As a designer, when I design hover states, I want to edit the hover look directly on the canvas, so that cards feel responsive.  
  *How it works:* Both states are shown and the transition plays between them.
- [ ] **DSN-ANI-03** · Should · Every adapter · **Missing**  
  As a designer, when I make a longer animation, I want a timeline with tracks, keyframes and easing curves, so that I can tell a small story.  
  *How it works:* It can be started by load, view, click or scroll.
- [ ] **DSN-ANI-04** · Must · Every adapter · **Built**  
  As a designer, when a visitor prefers less motion, I want all my animations to calm down by themselves, so that nobody feels unwell on my site.  
  *How it works:* I can preview this and design the still version.
- [ ] **DSN-ANI-05** · Should · Every adapter · **Missing**  
  As a designer, when I set motion for the brand, I want tokens for speed and easing, so that the whole site moves in one manner.  
  *How it works:* Changing 'standard' changes every transition.
- [ ] **DSN-ANI-06** · Should · Every adapter · **Missing**  
  As a designer, when pages change, I want soft transitions between pages with a shared image or title, so that the site feels like one piece.  
  *How it works:* Unsupported browsers simply change page.
- [ ] **DSN-ANI-07** · Could · Every adapter · **Missing**  
  As a designer, when I overdo it, I want a notice when many things move at once or a page drops frames, so that effects do not spoil the visit.  
  *How it works:* It names the heaviest one.

### 3.6 Image editing and illustration

**Look and feel:** Small image jobs happen in place, with the original always safe.

- [ ] **DSN-IMG-01** · Should · Studio · **Missing**  
  As a designer, when a photo is too dark, I want brightness, contrast, warmth, saturation and presets, so that a set of photos looks consistent.  
  *How it works:* Changes are stored as settings and can be copied to other photos.
- [ ] **DSN-IMG-02** · Should · Studio · **Missing**  
  As a designer, when I need a cut-out, I want the background removed with a brush to correct it, so that I do not leave the app for a small job.  
  *How it works:* The work can run on my own computer.
- [ ] **DSN-IMG-03** · Should · Studio · **Missing**  
  As a designer, when all photos need one look, I want a site-wide photo treatment such as duotone or soft grey, so that mixed sources feel like one shoot.  
  *How it works:* It can be turned off for single images.
- [ ] **DSN-IMG-04** · Should · Studio · **Missing**  
  As a designer, when I need stock pictures, I want a search in free photo libraries with credit handled, so that rights are clear.  
  *How it works:* The licence and author are stored with the file.
- [ ] **DSN-IMG-05** · Could · Studio · **Missing**  
  As a designer, when I need illustrations, I want an editable set of scenes and shapes in my colours, so that pages include everyone.  
  *How it works:* People vary in skin tone, age and ability.
- [ ] **DSN-IMG-06** · Should · Studio · **Partly built**  
  As a designer, when I design a social picture, I want templates filled from the page title and image, so that shared links look good.  
  *How it works:* They are made for every page and can be edited.
- [ ] **DSN-IMG-07** · Should · Studio · **Partly built**  
  As a designer, when I build icons into the brand, I want one weight and corner style for all icons, so that icons look like one family.  
  *How it works:* A mixed set is flagged.

### 3.7 Working with other design tools

**Look and feel:** Import respects the work already done.

- [ ] **DSN-FIG-01** · Should · Studio · **Missing**  
  As a designer, when I have designs in Figma, I want to import frames as real containers, text and images, so that I do not draw it twice.  
  *How it works:* Auto layout becomes stacks and styles become tokens; a report lists what needs a look.
- [ ] **DSN-FIG-02** · Should · Studio · **Missing**  
  As a designer, when I copy from a vector tool, I want to paste shapes as SVG, so that small assets move in seconds.  
  *How it works:* They arrive at the right size and colour.
- [ ] **DSN-FIG-03** · Should · Studio · **Missing**  
  As a designer, when I have an InDesign or PDF brochure, I want to bring in its text and images as a draft page, so that print work gets a start online.  
  *How it works:* Text order is kept and images are extracted.
- [ ] **DSN-FIG-04** · Should · Studio · **Missing**  
  As a designer, when I compare to my design, I want an overlay of a picture on the canvas with opacity and difference modes, so that I can match it closely.  
  *How it works:* It stays at its position per breakpoint.
- [ ] **DSN-FIG-05** · Should · Studio · **Missing**  
  As a designer, when I present work, I want a presentation view with pages, device frames and notes, so that meetings go well.  
  *How it works:* It runs full screen and offline.
- [ ] **DSN-FIG-06** · Should · Studio · **Missing**  
  As a designer, when I ask for feedback, I want a link where people comment on the live page, so that remarks have a clear place.  
  *How it works:* Comments are pinned to elements and sizes.
- [ ] **DSN-FIG-07** · Should · Studio · **Missing**  
  As a designer, when I export visuals, I want PNG, JPG, SVG and PDF of any element, section or page, so that slides and documents use the real design.  
  *How it works:* Scale and background can be set.

## Part 4. Average Joe

*Runs a shop, a church, a club or a small school. Has no interest in the tool. Expects the site to just work, often from a phone and on a weak connection.*

75 stories.

### 4.1 First hour

**Look and feel:** Warm, short and free of jargon. One question per screen, a big button, and a visible way back.

- [ ] **JOE-ONB-01** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I open Studiora for the first time, I want to be asked what my site is for in plain words, so that I get going in under two minutes.  
  *How it works:* Four short questions at most, each can be skipped.
- [ ] **JOE-ONB-02** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I have answered, I want three finished-looking sites to choose from, with my name and my kind of business in them, so that I see a real result at once.  
  *How it works:* Each can be clicked through before choosing.
- [ ] **JOE-ONB-03** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I have no logo, I want a simple, decent one made from my name, so that missing pieces do not stop me.  
  *How it works:* I can change the font, colour and symbol and replace it later.
- [ ] **JOE-ONB-04** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I have chosen a site, I want a short list of what to do next, with three to five steps, so that I know when I am done.  
  *How it works:* Steps tick themselves off and can be hidden.
- [ ] **JOE-ONB-05** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I do not know a word, I want plain terms everywhere with a small explanation on hover or tap, so that I never feel stupid.  
  *How it works:* Words such as 'cache', 'DNS' and 'breakpoint' do not appear in Simple mode.
- [ ] **JOE-ONB-06** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I start, I want a Simple mode that hides builder tools, so that I am not scared by the panels.  
  *How it works:* It shows text, pictures, pages, colours and publish; a switch opens the full tools without losing anything.
- [ ] **JOE-ONB-07** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I already have a site elsewhere, I want to paste its address and have my text and pictures brought over, so that I do not start from zero.  
  *How it works:* It tells me what came across and what did not.
- [ ] **JOE-ONB-08** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I have a Facebook or Google page for my business, I want to fill in my hours, address and photos from what I confirm, so that I type less.  
  *How it works:* Nothing is taken without my yes.
- [ ] **JOE-ONB-09** · Must · Studio · **Built**  
  As an average Joe who owns a site, when I want to try it first, I want to use it without an account or card, so that I can trust it before I commit.  
  *How it works:* Desktop use works straight away and an account is only needed for online services.
- [ ] **JOE-ONB-10** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I get stuck in the first hour, I want a short video or a guided step for the very thing on my screen, so that I do not go searching the web.  
  *How it works:* It plays in the app, has captions and lasts less than 60 seconds.
- [ ] **JOE-ONB-11** · Should · Studio · **Partly built**  
  As an average Joe who owns a site, when I choose my language, I want the app in English, French, Spanish, Portuguese, Arabic and more, so that I work in the language I think in.  
  *How it works:* It is picked from my system and can be changed on the first screen.
- [ ] **JOE-ONB-12** · Should · Studio · **Partly built**  
  As an average Joe who owns a site, when I come back after three weeks, I want a friendly start page with my site, what changed and one suggestion, so that I remember where I was.  
  *How it works:* There are no popups in the way.

### 4.2 Changing my site

**Look and feel:** It should feel like editing a document, where what I see is what people get.

- [ ] **JOE-EDS-01** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I want to change a text, I want to click it and type, so that it is as easy as writing an email.  
  *How it works:* The text keeps its style and saving happens by itself.
- [ ] **JOE-EDS-02** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I want to change a picture, I want to click it and pick another from my computer or phone, so that it looks right the first time.  
  *How it works:* It fits by itself and I can slide it around in its frame.
- [ ] **JOE-EDS-03** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I add something, I want a big Add button with simple things such as text, picture, button, list, gallery, map and video, so that I find what I need.  
  *How it works:* Each is shown as a picture with a plain name.
- [ ] **JOE-EDS-04** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I make a mistake, I want one obvious Undo button that always works, so that I am not afraid to try.  
  *How it works:* It says what it undid, such as 'Text put back'.
- [ ] **JOE-EDS-05** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I delete something, I want it to wait in a bin for 30 days, so that I cannot destroy my site by accident.  
  *How it works:* I can look inside it and put things back.
- [ ] **JOE-EDS-06** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I change the look, I want a handful of ready-made colour and font sets, so that I cannot make it ugly.  
  *How it works:* Every set looks good with every page.
- [ ] **JOE-EDS-07** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I move a section, I want Move up and Move down buttons as well as dragging, so that I do not fight with the mouse.  
  *How it works:* Buttons are large enough for a thumb.
- [ ] **JOE-EDS-08** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I add a page, I want to pick from examples such as Prices, Opening hours, Team and Events, so that visitors can find it.  
  *How it works:* It is added to the menu and I can untick that.
- [ ] **JOE-EDS-09** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I change my phone number, I want to change it in one place, so that there is never an old number left.  
  *How it works:* Every page, the footer and the contact button follow.
- [ ] **JOE-EDS-10** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I change opening hours, I want a simple week table with holidays and special days, so that customers do not come for nothing.  
  *How it works:* The site shows Open now or Closed by itself.
- [ ] **JOE-EDS-11** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I write text, I want spelling help and a gentle offer to make it shorter or clearer, so that my site reads well.  
  *How it works:* It suggests and I decide.
- [ ] **JOE-EDS-12** · Should · Studio · **Partly built**  
  As an average Joe who owns a site, when I do not know what to write, I want example sentences for my kind of business that I can change, so that I beat the blank page.  
  *How it works:* They are marked as examples until I edit them.
- [ ] **JOE-EDS-13** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when something looks wrong on phones, I want the app to tell me and offer to fix it, so that I do not need to know why.  
  *How it works:* One button, with before and after.
- [ ] **JOE-EDS-14** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when I want to see it as a customer does, I want a Preview button that shows phone and computer, so that I check before others see.  
  *How it works:* It opens instantly and has a big Back button.
- [ ] **JOE-EDS-15** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I add a photo from my phone, I want to send it straight to my site library, so that I skip cables and emails.  
  *How it works:* I scan a code or use the app, and the photo arrives in seconds.
- [ ] **JOE-EDS-16** · Should · Studio · **Partly built**  
  As an average Joe who owns a site, when I have many photos, I want to select twenty at once and get a gallery, so that my event is online the same evening.  
  *How it works:* They are turned the right way and made smaller by themselves.
- [ ] **JOE-EDS-17** · Must · Studio · **Missing**  
  As an average Joe who owns a site, when I post news, I want a simple form with title, text, picture and date, so that my site stays alive.  
  *How it works:* It appears in the right places and looks like the rest.
- [ ] **JOE-EDS-18** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I have an event, I want a form with date, time, place and picture, so that I do not need to tidy up.  
  *How it works:* Past events move away by themselves and visitors can add it to their calendar.
- [ ] **JOE-EDS-19** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I want a notice on top, I want a banner with an end date, so that last year's holiday message is not still there.  
  *How it works:* It disappears on that date.
- [ ] **JOE-EDS-20** · Must · Studio · **Partly built**  
  As an average Joe who owns a site, when two of us change the same page, I want a clear notice that says who is editing, so that we do not erase each other's work.  
  *How it works:* It offers to wait, take over or work on another part.
- [ ] **JOE-EDS-21** · Should · Studio · **Missing**  
  As an average Joe who owns a site, when I print my menu or price list, I want a print button that gives a tidy page, so that I update one thing and not two.  
  *How it works:* It uses the site's content.

### 4.3 Going live and staying live

**Look and feel:** Publishing is a moment of pride: one button, a clear yes, and a link to share.

**Across CMSs:** Today Studiora exports files. Direct publishing to a host or a CMS is the missing step.

- [ ] **JOE-PUB-01** · Must · Every adapter · **Missing**  
  As an average Joe who owns a site, when I am ready, I want one Publish button, so that I am not asked technical questions.  
  *How it works:* It shows what will change, takes less than 30 seconds and ends with the link.
- [ ] **JOE-PUB-02** · Must · Every adapter · **Missing**  
  As an average Joe who owns a site, when I have published, I want a friendly success screen with share buttons and a QR code, so that people get to know my site.  
  *How it works:* The QR code can be saved for posters.
- [ ] **JOE-PUB-03** · Must · Every adapter · **Missing**  
  As an average Joe who owns a site, when I need an address, I want to search, buy or connect a name with help at each step, so that I get my own name without a technician.  
  *How it works:* If I own one, it explains exactly what to copy and checks it for me.
- [ ] **JOE-PUB-04** · Must · Every adapter · **Missing**  
  As an average Joe who owns a site, when I connected my name, I want to be told when it works, so that I do not keep checking.  
  *How it works:* A message comes by email or phone, and the old address keeps working meanwhile.
- [ ] **JOE-PUB-05** · Must · Every adapter · **Missing**  
  As an average Joe who owns a site, when my site is online, I want the padlock to be there by itself, so that visitors trust the site.  
  *How it works:* It is renewed without me.
- [ ] **JOE-PUB-06** · Must · Every adapter · **Partly built**  
  As an average Joe who owns a site, when I publish something wrong, I want a button that puts back yesterday's site, so that a mistake lasts one minute.  
  *How it works:* It shows pictures of earlier versions with dates.
- [ ] **JOE-PUB-07** · Must · Every adapter · **Missing**  
  As an average Joe who owns a site, when my site stops working, I want to hear it from the app before my customers tell me, so that I can stay calm.  
  *How it works:* The message says what happened, what is being done and whether I need to act.
- [ ] **JOE-PUB-08** · Should · Every adapter · **Missing**  
  As an average Joe who owns a site, when I want to prepare a change, I want to choose a day and time for it to go live, so that my sale starts at midnight while I sleep.  
  *How it works:* It shows in a small calendar and can be cancelled.
- [ ] **JOE-PUB-09** · Should · Every adapter · **Missing**  
  As an average Joe who owns a site, when I am renovating, I want to show a simple Back soon page, so that visitors get an answer.  
  *How it works:* I can still see my real site.
- [ ] **JOE-PUB-10** · Must · Every adapter · **Built**  
  As an average Joe who owns a site, when the internet is down, I want to carry on editing on my computer, so that a bad connection does not stop my day.  
  *How it works:* My changes wait and go online later when I say so.
- [ ] **JOE-PUB-11** · Should · Every adapter · **Missing**  
  As an average Joe who owns a site, when data is expensive where I live, I want to see how big an upload is and to wait for Wi-Fi, so that I control my costs.  
  *How it works:* Pictures are made smaller before they are sent.
- [ ] **JOE-PUB-12** · Should · Every adapter · **Missing**  
  As an average Joe who owns a site, when I look at my site's condition, I want a traffic light with plain words, so that I know if all is well.  
  *How it works:* Green means nothing to do, and orange or red comes with one button.
- [ ] **JOE-PUB-13** · Must · Every adapter · **Missing**  
  As an average Joe who owns a site, when there is an update, I want it to happen by itself at a quiet time, so that I never hear of updates.  
  *How it works:* My site is copied first and put back if anything breaks.

### 4.4 Hearing from customers

**Look and feel:** Every message from a customer feels like a message, with nothing that looks like a database.

**Across CMSs:** The CMS receives and stores these. Studiora makes them visible and easy to reach.

- [ ] **JOE-CUS-01** · Must · CMS runs it · **Partly built**  
  As an average Joe who owns a site, when someone writes to me through the site, I want to get it on my phone and by email, so that I reply while it matters.  
  *How it works:* I can answer directly from there.
- [ ] **JOE-CUS-02** · Must · CMS runs it · **Missing**  
  As an average Joe who owns a site, when I look at messages, I want a simple inbox with new, answered and done, so that I do not miss one.  
  *How it works:* Spam is kept out of the way.
- [ ] **JOE-CUS-03** · Should · CMS runs it · **Missing**  
  As an average Joe who owns a site, when people prefer to chat, I want a WhatsApp, call or message button on every page, so that talking to me takes one tap.  
  *How it works:* It opens with a first sentence about the page they were on.
- [ ] **JOE-CUS-04** · Should · CMS runs it · **Missing**  
  As an average Joe who owns a site, when people book time with me, I want a simple booking page with my free hours, so that I make fewer phone calls.  
  *How it works:* Reminders are sent and they can move the time themselves.
- [ ] **JOE-CUS-05** · Should · CMS runs it · **Missing**  
  As an average Joe who owns a site, when customers are happy, I want to ask for a review and show the ones I like, so that new customers trust me.  
  *How it works:* Their permission is asked and the name can be shortened.
- [ ] **JOE-CUS-06** · Must · CMS runs it · **Missing**  
  As an average Joe who owns a site, when I ask if anyone visits my site, I want three numbers: visitors, most seen page and where they came from, so that I understand it in ten seconds.  
  *How it works:* They are put in sentences, such as 'More people than last week'.
- [ ] **JOE-CUS-07** · Should · CMS runs it · **Missing**  
  As an average Joe who owns a site, when a week has passed, I want a short summary by email or phone, so that I stay in touch without logging in.  
  *How it works:* It has one useful suggestion and can be turned off.
- [ ] **JOE-CUS-08** · Should · CMS runs it · **Missing**  
  As an average Joe who owns a site, when I want to be found on Google, I want a short checklist in plain words, so that I do not pay someone for the basics.  
  *How it works:* It fills in what it can and tells me what only I can do.
- [ ] **JOE-CUS-09** · Should · CMS runs it · **Missing**  
  As an average Joe who owns a site, when I sell a few things, I want to add a product with a picture, price and buy button, so that I can sell today.  
  *How it works:* Cards and mobile money are offered depending on my country.
- [ ] **JOE-CUS-10** · Should · CMS runs it · **Missing**  
  As an average Joe who owns a site, when I collect donations, I want a donate button with fixed and free amounts, so that giving is easy.  
  *How it works:* The giver gets a thank-you and a receipt.

### 4.5 Using my phone

**Look and feel:** The phone app feels made for a thumb: large targets, bottom buttons, no tiny desktop panels.

- [ ] **JOE-MOB-01** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when I use only a phone, I want to change texts, pictures, hours and news, so that I can run my site from the counter.  
  *How it works:* Editing opens the keyboard with the line in view and saves by itself.
- [ ] **JOE-MOB-02** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when I tap a section, I want a small sheet from the bottom with Edit, Move, Hide and Delete, so that I can work with one hand.  
  *How it works:* The sheet can be pulled up for more.
- [ ] **JOE-MOB-03** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when I take a photo in the app, I want to crop it and place it at once, so that news is online while it is new.  
  *How it works:* It is sent in the background, even if I close the app.
- [ ] **JOE-MOB-04** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when I get a message on the phone, I want a notification that opens that message, so that I am informed and not disturbed.  
  *How it works:* I choose which kinds I receive and the quiet hours.
- [ ] **JOE-MOB-05** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when my phone loses signal, I want my changes to be kept and sent later, so that I can work on the bus.  
  *How it works:* A small sign shows what is waiting.
- [ ] **JOE-MOB-06** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when I hand over my phone, I want a lock with fingerprint, face or PIN, so that nobody changes my site for fun.  
  *How it works:* It can be set to ask after 5 minutes.
- [ ] **JOE-MOB-07** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when I share a photo from another app, I want Studiora to appear in the share menu, so that it is faster than opening the app.  
  *How it works:* I choose library, gallery or news.

### 4.6 Help, money and trust

**Look and feel:** Honest and calm. Prices are whole, help is human, and leaving is as easy as joining.

- [ ] **JOE-TRU-01** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when I need help, I want to ask in my own words and get an answer about my own site, so that I do not read manuals.  
  *How it works:* It shows me where to click and can do it after I agree.
- [ ] **JOE-TRU-02** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when the answer does not help, I want to reach a person, so that I do not repeat myself.  
  *How it works:* I see the waiting time and they already know what I tried.
- [ ] **JOE-TRU-03** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when I let someone help me, I want to give access for a set time, so that I feel safe.  
  *How it works:* I see what they did and can end it at any moment.
- [ ] **JOE-TRU-04** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when I look at the price, I want one clear table with everything included and not included, so that there are no surprises.  
  *How it works:* The renewal price is shown as large as the first price.
- [ ] **JOE-TRU-05** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when my payment fails, I want a kind reminder and at least 14 days before anything changes, so that a lost card does not close my shop.  
  *How it works:* The site stays online in that time.
- [ ] **JOE-TRU-06** · Must · Later service · **Partly built**  
  As an average Joe who owns a site, when I want to stop, I want to cancel in two clicks and take my site with me, so that I am a customer by choice.  
  *How it works:* I get a ZIP that works elsewhere and my name stays mine.
- [ ] **JOE-TRU-07** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when I worry about losing my site, I want copies made every day without me, so that I sleep well.  
  *How it works:* The date of the last copy is shown on the home screen.
- [ ] **JOE-TRU-08** · Must · Later service · **Missing**  
  As an average Joe who owns a site, when I forget my password, I want a way back in under two minutes, so that I am never locked out for long.  
  *How it works:* Email, phone or a saved code can be used.
- [ ] **JOE-TRU-09** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when someone else signs in to my account, I want a warning with place and device, so that I can react at once.  
  *How it works:* One button signs everybody out.
- [ ] **JOE-TRU-10** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when the law asks for privacy texts, I want a guided page for privacy, cookies and legal notice, so that I have a decent start.  
  *How it works:* It asks plain questions and reminds me that it is no substitute for a lawyer.
- [ ] **JOE-TRU-11** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when someone else will look after my site, I want to pass it to them fully, so that handing over is clean.  
  *How it works:* Both sides confirm and the name, files and bills are listed.
- [ ] **JOE-TRU-12** · Should · Later service · **Missing**  
  As an average Joe who owns a site, when I pay someone to help with my site, I want to invite them without giving my password, so that I stay the owner.  
  *How it works:* They get their own access that I can remove.

## Part 5. Editor and author

*Writes and updates all day. Wants a calm page, good structure and no way to break the layout.*

42 stories.

### 5.1 Writing

**Look and feel:** The writing screen is quiet: one column, good type, tools that appear only when text is selected.

- [ ] **EDT-WRI-01** · Must · Studio · **Missing**  
  As a content editor, when I start an article, I want a clean page with title, lead and body, so that I can think about the words.  
  *How it works:* Tools appear on selection or with the / key.
- [ ] **EDT-WRI-02** · Must · Studio · **Partly built**  
  As a content editor, when I format text, I want headings, bold, italic, links, quotes, lists, tables, code and notes using the site's styles, so that everything I write fits the design.  
  *How it works:* There is no font or size menu, so the look cannot drift.
- [ ] **EDT-WRI-03** · Must · Studio · **Partly built**  
  As a content editor, when I paste from Word, Google Docs or email, I want clean text with headings, links, lists, tables and images kept, so that I do not repair pasted text.  
  *How it works:* A small bar offers plain text or keep as is.
- [ ] **EDT-WRI-04** · Must · Studio · **Partly built**  
  As a content editor, when I type, I want shortcuts such as # for a heading, - for a list and > for a quote, so that my hands stay on the keys.  
  *How it works:* They can be turned off.
- [ ] **EDT-WRI-05** · Must · Studio · **Missing**  
  As a content editor, when I add an image to an article, I want to drop it in and choose normal, wide, full or beside the text, so that pictures are complete.  
  *How it works:* Caption, credit and description are asked right there.
- [ ] **EDT-WRI-06** · Should · Studio · **Partly built**  
  As a content editor, when I need a special block, I want callout, quote, gallery, download, video, table, button, FAQ and related articles, so that I have variety and the design is safe.  
  *How it works:* Only blocks allowed by the designer are offered.
- [ ] **EDT-WRI-07** · Must · Studio · **Missing**  
  As a content editor, when I link to other content, I want to type [[ or paste an address and find it by title, so that linking inside the site is quick.  
  *How it works:* Linked pages show a preview on hover.
- [ ] **EDT-WRI-08** · Should · Studio · **Missing**  
  As a content editor, when I need to check facts later, I want highlights and private notes in the text, so that doubts are not published.  
  *How it works:* They never appear on the site, and the publish check lists those still open.
- [ ] **EDT-WRI-09** · Should · Studio · **Missing**  
  As a content editor, when I edit a long article, I want an outline of headings that I can drag to reorder, so that I can shape long texts.  
  *How it works:* The outline shows word counts per part.
- [ ] **EDT-WRI-10** · Should · Studio · **Missing**  
  As a content editor, when I watch length and clarity, I want words, reading time and long sentences marked softly, so that I can tighten the text without nagging.  
  *How it works:* It is hidden until I ask.
- [ ] **EDT-WRI-11** · Should · Studio · **Missing**  
  As a content editor, when I write in two languages, I want spelling and typography rules by language, including French spacing, so that punctuation is right in both.  
  *How it works:* The language can be set per paragraph.
- [ ] **EDT-WRI-12** · Must · Studio · **Partly built**  
  As a content editor, when the app closes suddenly, I want my text to be there down to the last sentence, so that I trust it with my work.  
  *How it works:* A message says what was recovered.
- [ ] **EDT-WRI-13** · Should · Studio · **Missing**  
  As a content editor, when I need footnotes, I want notes that number themselves and open in place on phones, so that serious articles are possible.  
  *How it works:* They can be moved with the text.
- [ ] **EDT-WRI-14** · Should · Studio · **Missing**  
  As a content editor, when I dictate, I want voice input where my system allows it, so that I can draft while walking.  
  *How it works:* Commands for new line and punctuation work.
- [ ] **EDT-WRI-15** · Should · Studio · **Missing**  
  As a content editor, when I ask for help with a draft, I want suggestions for titles, summaries and shorter versions, so that the voice stays mine.  
  *How it works:* They appear beside my text and are never applied without my click.

### 5.2 Managing content

**Look and feel:** Lists of content read like a well-kept desk diary.

**Across CMSs:** Editorial work happens in the CMS after launch. The adapter must leave content in a form that the CMS can manage, and Studio must not break what editors changed there.

- [ ] **EDT-MGT-01** · Must · CMS runs it · **Missing**  
  As a content editor, when I open Content, I want a list with title, status, author, date and language, so that I find anything in seconds.  
  *How it works:* I can filter, save views and change columns.
- [ ] **EDT-MGT-02** · Must · CMS runs it · **Partly built**  
  As a content editor, when I work on an entry, I want clear states of Draft, In review, Scheduled, Published and Archived, so that everyone knows where it stands.  
  *How it works:* The state has a colour and a word, and changes are logged.
- [ ] **EDT-MGT-03** · Must · CMS runs it · **Missing**  
  As a content editor, when I want to update a live article, I want to prepare a new version while the old one stays online, so that readers never see half-finished edits.  
  *How it works:* A label says 'Live version differs from this draft'.
- [ ] **EDT-MGT-04** · Must · CMS runs it · **Missing**  
  As a content editor, when I plan a publication, I want a date and time with time zone, and an end date if needed, so that publishing happens without me.  
  *How it works:* The calendar shows it and warns when two big items clash.
- [ ] **EDT-MGT-05** · Should · CMS runs it · **Missing**  
  As a content editor, when I plan the month, I want a calendar that I can drag entries around in, so that the rhythm is steady.  
  *How it works:* Empty days and topics are visible.
- [ ] **EDT-MGT-06** · Must · CMS runs it · **Missing**  
  As a content editor, when I need an older text, I want a search through titles and bodies, so that I can reuse past work.  
  *How it works:* It forgives accents and typos and shows the matching line.
- [ ] **EDT-MGT-07** · Must · CMS runs it · **Missing**  
  As a content editor, when I change many entries, I want to edit category, author, state or tag for all selected, so that tidying takes minutes.  
  *How it works:* A summary shows before I confirm.
- [ ] **EDT-MGT-08** · Should · CMS runs it · **Missing**  
  As a content editor, when I use the same snippet often, I want reusable content blocks such as a disclaimer or a bio, so that facts stay current.  
  *How it works:* An edit updates every article.
- [ ] **EDT-MGT-09** · Should · CMS runs it · **Missing**  
  As a content editor, when an article is old, I want a reminder on a date I choose, so that outdated advice is found.  
  *How it works:* A list shows what is due for review.
- [ ] **EDT-MGT-10** · Should · CMS runs it · **Missing**  
  As a content editor, when I look at an entry, I want its history with who changed what, so that I can follow decisions.  
  *How it works:* Changes are marked in the text and any version can be restored.
- [ ] **EDT-MGT-11** · Should · CMS runs it · **Missing**  
  As a content editor, when I delete an entry, I want to choose where its visitors should go, so that old links do not end in an error.  
  *How it works:* A redirect is suggested from similar content.
- [ ] **EDT-MGT-12** · Must · CMS runs it · **Missing**  
  As a content editor, when I fill in a content form, I want clear labels, examples and limits with a counter, so that I do it right the first time.  
  *How it works:* Required fields are marked from the start.

### 5.3 Media library

**Look and feel:** The library loads like a light table: fast, large previews, no clutter.

- [ ] **EDT-MLB-01** · Must · Studio · **Partly built**  
  As a content editor, when I open the library, I want large previews with search, filter by type, date, size, tag and folder, so that I find pictures by sight.  
  *How it works:* 10,000 files scroll without delay.
- [ ] **EDT-MLB-02** · Must · Studio · **Partly built**  
  As a content editor, when I upload files, I want to drop many at once, with progress and the option to continue, so that the library stays clean.  
  *How it works:* Duplicates are recognised and reported.
- [ ] **EDT-MLB-03** · Must · Studio · **Partly built**  
  As a content editor, when I add a picture, I want to be reminded of its description with a suggestion, so that all readers are served.  
  *How it works:* I can mark it as decoration.
- [ ] **EDT-MLB-04** · Should · Studio · **Partly built**  
  As a content editor, when I look at a file, I want where it is used, with links to the pages, so that I can clean up without risk.  
  *How it works:* Unused files can be listed and put in the bin.
- [ ] **EDT-MLB-05** · Should · Studio · **Missing**  
  As a content editor, when a picture has rights, I want author, licence and end date on file, so that we do not break agreements.  
  *How it works:* A warning comes before the licence ends.
- [ ] **EDT-MLB-06** · Should · Studio · **Missing**  
  As a content editor, when I look for a picture, I want to search by what is in it, such as 'children reading', so that old pictures are useful again.  
  *How it works:* Tags are suggested and can be corrected.
- [ ] **EDT-MLB-07** · Should · Studio · **Missing**  
  As a content editor, when I have group photos, I want a consent note per picture, with people who do not agree marked, so that wishes are respected.  
  *How it works:* Such files cannot be published.
- [ ] **EDT-MLB-08** · Should · Studio · **Missing**  
  As a content editor, when I organise an event album, I want folders and collections that can overlap, so that order suits the work.  
  *How it works:* A file can be in several without being copied.

### 5.4 Working with others

**Look and feel:** Collaboration is visible but quiet: small initials in the margin, no noise.

- [ ] **EDT-COL-01** · Must · Later service · **Missing**  
  As a content editor, when I finish a draft, I want to send it for review to a person or a group, so that it does not rest in my drafts.  
  *How it works:* They are told and a due date can be set.
- [ ] **EDT-COL-02** · Must · Later service · **Missing**  
  As a content editor, when I get comments, I want them beside the exact words, with replies and Done, so that rounds are short.  
  *How it works:* Suggested changes can be accepted with one click.
- [ ] **EDT-COL-03** · Should · Later service · **Missing**  
  As a content editor, when we write together, I want to see others' cursors and changes as they happen, so that we can finish on time.  
  *How it works:* Each has a name and colour, and offline edits are merged later.
- [ ] **EDT-COL-04** · Should · Later service · **Missing**  
  As a content editor, when I mention a colleague, I want to type @ and a name, so that questions get answers.  
  *How it works:* They get one message that leads to the line.
- [ ] **EDT-COL-05** · Should · Later service · **Missing**  
  As a content editor, when I am asked to review, I want a list of what is waiting for me, oldest first, so that I do not block others.  
  *How it works:* Each shows reading time and due date.
- [ ] **EDT-COL-06** · Should · Later service · **Missing**  
  As a content editor, when something urgent must change, I want a fast lane for people with that right, so that corrections are quick and traceable.  
  *How it works:* It is noted in the log with a reason.
- [ ] **EDT-COL-07** · Should · Later service · **Missing**  
  As a content editor, when I come back from leave, I want a summary of what changed in my content, so that I am up to date in minutes.  
  *How it works:* It is grouped by article.

## Part 6. Marketer and SEO specialist

*Measured on visits, leads and sales. Wants to launch quickly, test and learn without waiting for a developer.*

31 stories.

### 6.1 Being found

**Look and feel:** Advice is ranked by effect and written as tasks, with no scores for their own sake.

- [ ] **MKT-SEO-01** · Must · Every adapter · **Partly built**  
  As a marketer, when I edit a page, I want title, description, address and social picture in one panel with live previews, so that links look right everywhere.  
  *How it works:* Previews show search, WhatsApp, Facebook and X, with length limits.
- [ ] **MKT-SEO-02** · Must · Every adapter · **Built**  
  As a marketer, when pages go live, I want the sitemap, canonical links and language links made by themselves, so that the basics are never forgotten.  
  *How it works:* They can be inspected and adjusted.
- [ ] **MKT-SEO-03** · Must · Every adapter · **Missing**  
  As a marketer, when an address changes, I want a redirect made by itself, so that rankings survive a rebuild.  
  *How it works:* A table lists all redirects, finds chains and loops, and imports CSV.
- [ ] **MKT-SEO-04** · Should · Every adapter · **Missing**  
  As a marketer, when I want rich results, I want structured data for articles, events, products, FAQ, local business and more, so that results stand out.  
  *How it works:* It is filled from content fields and checked for errors.
- [ ] **MKT-SEO-05** · Should · Every adapter · **Missing**  
  As a marketer, when I audit the site, I want a list of missing titles, duplicates, thin pages, broken links and orphans, so that an audit ends in action.  
  *How it works:* Each can be fixed from the list.
- [ ] **MKT-SEO-06** · Should · Every adapter · **Missing**  
  As a marketer, when I work on a topic, I want suggestions for links between related pages, so that visitors and crawlers find more.  
  *How it works:* Each is shown in its sentence and I accept or ignore it.
- [ ] **MKT-SEO-07** · Must · Every adapter · **Built**  
  As a marketer, when a page should stay hidden, I want a switch that keeps it out of search engines, so that private campaigns stay private.  
  *How it works:* A clear label is shown on the page list.
- [ ] **MKT-SEO-08** · Should · Every adapter · **Missing**  
  As a marketer, when I watch visibility, I want search clicks, views and positions from Search Console in the app, so that I see what worked.  
  *How it works:* Changes to pages are marked on the chart.
- [ ] **MKT-SEO-09** · Should · Every adapter · **Missing**  
  As a marketer, when AI assistants send visitors, I want control over which bots may read the site and a clean text version of pages, so that I decide how content is used.  
  *How it works:* Settings are by bot with an explanation of the effect.
- [ ] **MKT-SEO-10** · Should · Every adapter · **Missing**  
  As a marketer, when I handle local business, I want one profile for name, address, phone and hours per branch, so that people nearby find us.  
  *How it works:* Each branch gets its page and map data.

### 6.2 Campaigns and conversion

**Look and feel:** From idea to live landing page in under an hour.

**Across CMSs:** Studiora designs the pages and places. The CMS or a connected service runs the campaign.

- [ ] **MKT-CPG-01** · Must · CMS runs it · **Missing**  
  As a marketer, when I launch a campaign, I want landing page templates by goal such as signup, download, event and offer, so that I start the same day.  
  *How it works:* Menus can be hidden and the form is in place.
- [ ] **MKT-CPG-02** · Must · CMS runs it · **Missing**  
  As a marketer, when I want to learn, I want A/B tests of a headline, section or page, so that decisions rest on evidence.  
  *How it works:* I set a goal, the traffic is shared, and the result is explained in words with its certainty.
- [ ] **MKT-CPG-03** · Should · CMS runs it · **Missing**  
  As a marketer, when a test is running, I want a warning if I try to stop it too early, so that I do not fool myself.  
  *How it works:* It shows how many more visitors are needed.
- [ ] **MKT-CPG-04** · Should · CMS runs it · **Missing**  
  As a marketer, when I share links, I want a builder for campaign tags with saved names, so that reports are clean.  
  *How it works:* Spelling is kept the same across the team.
- [ ] **MKT-CPG-05** · Should · CMS runs it · **Missing**  
  As a marketer, when I run offers, I want popups and bars with audience, page, time and limit, so that visitors are not bombarded.  
  *How it works:* A preview lists when each would appear, and overlaps are flagged.
- [ ] **MKT-CPG-06** · Should · CMS runs it · **Missing**  
  As a marketer, when visitors come from a campaign, I want text that changes with the campaign or place, so that the page speaks to the reader.  
  *How it works:* There is always a default, and previews exist for each version.
- [ ] **MKT-CPG-07** · Must · CMS runs it · **Missing**  
  As a marketer, when I collect leads, I want forms that send straight to my mail list or CRM, so that follow-up starts at once.  
  *How it works:* Source and campaign are stored with each lead.
- [ ] **MKT-CPG-08** · Should · CMS runs it · **Missing**  
  As a marketer, when I send a newsletter, I want to build it from site content with the same styles, so that one tool covers both.  
  *How it works:* It is tested in common mail apps and has an unsubscribe link.
- [ ] **MKT-CPG-09** · Should · CMS runs it · **Missing**  
  As a marketer, when I need short links and QR codes, I want to make them and count their use, so that posters keep working.  
  *How it works:* The target can be changed after printing.
- [ ] **MKT-CPG-10** · Should · CMS runs it · **Missing**  
  As a marketer, when I plan social posts, I want drafts made from an article for each network, so that each article goes further.  
  *How it works:* They can be copied, or sent through a connected service.
- [ ] **MKT-CPG-11** · Should · CMS runs it · **Missing**  
  As a marketer, when a campaign ends, I want the page to expire or lead elsewhere by itself, so that no dead offers remain.  
  *How it works:* The end date is visible in the calendar.
- [ ] **MKT-CPG-12** · Should · CMS runs it · **Missing**  
  As a marketer, when I build many similar pages, I want one template with a table of values, so that I cover ten towns without copying by hand.  
  *How it works:* Each page is checked for enough unique content.

### 6.3 Measuring

**Look and feel:** Charts are few, honest and readable. Each one answers a question.

**Across CMSs:** Planned as M4: a provider is chosen once, loaded only with consent, and compiled by each adapter.

- [ ] **MKT-ANL-01** · Must · CMS runs it · **Planned**  
  As a marketer, when I open Analytics, I want visits, sources, pages, devices and places without cookies, so that I get facts without a banner.  
  *How it works:* It works from day one and respects Do Not Track.
- [ ] **MKT-ANL-02** · Must · CMS runs it · **Planned**  
  As a marketer, when I set goals, I want to mark a form, click, purchase or page as a goal, so that no tagging tool is needed.  
  *How it works:* I point at the element on the page to choose it.
- [ ] **MKT-ANL-03** · Should · CMS runs it · **Planned**  
  As a marketer, when I look at a page, I want clicks and scroll depth drawn over it, so that I see what people ignore.  
  *How it works:* Data is grouped and never shows a person.
- [ ] **MKT-ANL-04** · Should · CMS runs it · **Planned**  
  As a marketer, when I follow a path, I want a funnel from first page to goal, so that effort goes where it counts.  
  *How it works:* Drop-offs are shown with the likely page to fix.
- [ ] **MKT-ANL-05** · Should · CMS runs it · **Planned**  
  As a marketer, when I use outside tools, I want Google Analytics, Matomo, Plausible and ad pixels from a list, so that measuring is legal.  
  *How it works:* They respect consent without extra work.
- [ ] **MKT-ANL-06** · Must · CMS runs it · **Planned**  
  As a marketer, when consent is required, I want a consent banner that matches the site and is fair, so that we follow the rules.  
  *How it works:* Reject is as easy as accept, and scripts wait for the answer.
- [ ] **MKT-ANL-07** · Should · CMS runs it · **Planned**  
  As a marketer, when I report to my manager, I want a report by email or PDF on a fixed day, so that reporting takes no morning.  
  *How it works:* I choose the numbers and add a comment.
- [ ] **MKT-ANL-08** · Should · CMS runs it · **Planned**  
  As a marketer, when numbers change suddenly, I want a notice with the likely cause, so that I react early.  
  *How it works:* It links to changes, campaigns or errors at that time.
- [ ] **MKT-ANL-09** · Should · CMS runs it · **Planned**  
  As a marketer, when the site slows down, I want real speed figures from visitors by page and device, so that I can defend speed with numbers.  
  *How it works:* They are compared with the last 30 days.

## Part 7. Shop owner

*Sells products, services or tickets. Needs orders, stock and money to be right every single time.*

29 stories.

### 7.1 Products

**Look and feel:** Adding a product should feel like filling in a price tag, with more depth when needed.

**Across CMSs:** The shop system of the CMS owns products. Studiora designs how they look.

- [ ] **SHP-PRD-01** · Must · CMS runs it · **Missing**  
  As a shop owner, when I add a product, I want name, photos, price, description and stock on one screen, so that my first product is on sale in two minutes.  
  *How it works:* Extra fields open only when needed.
- [ ] **SHP-PRD-02** · Must · CMS runs it · **Missing**  
  As a shop owner, when a product has options, I want size, colour and other options with their own price, photo and stock, so that thirty variants are no burden.  
  *How it works:* A table lets me fill many at once.
- [ ] **SHP-PRD-03** · Must · CMS runs it · **Missing**  
  As a shop owner, when I have a price list, I want to import products from a spreadsheet, so that 200 products take an afternoon.  
  *How it works:* Matching, errors and photos by file name are shown before saving.
- [ ] **SHP-PRD-04** · Should · CMS runs it · **Missing**  
  As a shop owner, when I sell files or courses, I want products delivered by link or account, so that nothing is sent by hand.  
  *How it works:* Links expire and the number of downloads is limited.
- [ ] **SHP-PRD-05** · Should · CMS runs it · **Missing**  
  As a shop owner, when I sell services, I want products with time, place and staff to choose, so that appointments are paid ahead.  
  *How it works:* They connect to booking hours.
- [ ] **SHP-PRD-06** · Should · CMS runs it · **Missing**  
  As a shop owner, when I organise products, I want categories, brands, tags and collections that fill themselves by rule, so that offers stay current.  
  *How it works:* A rule reads such as 'price below 20 and in stock'.
- [ ] **SHP-PRD-07** · Must · CMS runs it · **Partly built**  
  As a shop owner, when I design the shop, I want product pages and lists built with the same containers as the rest, so that the shop does not look like another site.  
  *How it works:* Prefab versions exist for both.
- [ ] **SHP-PRD-08** · Should · CMS runs it · **Missing**  
  As a shop owner, when I raise prices, I want to change many by percentage or amount with rounding, so that no price is missed.  
  *How it works:* A preview shows old and new and it can be planned for a date.
- [ ] **SHP-PRD-09** · Should · CMS runs it · **Missing**  
  As a shop owner, when something sells out, I want to choose hide, show as sold out, or take back-orders, so that interest is not lost.  
  *How it works:* Visitors can ask to be told when it returns.
- [ ] **SHP-PRD-10** · Must · CMS runs it · **Missing**  
  As a shop owner, when stock runs low, I want a warning at a level I set, so that I reorder in time.  
  *How it works:* The list can be printed as an order.
- [ ] **SHP-PRD-11** · Should · CMS runs it · **Missing**  
  As a shop owner, when I sell the same stock in a shop and online, I want one count for both, so that I never sell what I do not have.  
  *How it works:* Sales at the counter can be entered on the phone app.
- [ ] **SHP-PRD-12** · Should · CMS runs it · **Missing**  
  As a shop owner, when I sell by weight, length or pack, I want prices per unit with a minimum and step, so that cloth and rice are as easy as shirts.  
  *How it works:* The unit price is displayed as the law requires.
- [ ] **SHP-PRD-13** · Should · CMS runs it · **Missing**  
  As a shop owner, when I sell together, I want bundles, extras and related products, so that baskets grow.  
  *How it works:* The saving is shown in the cart.

### 7.2 Orders, payment and delivery

**Look and feel:** An order reads like a paper order slip: who, what, where, paid or not.

**Across CMSs:** Orders, tax and money always stay with the shop system. Studiora never stores them.

- [ ] **SHP-ORD-01** · Must · CMS runs it · **Missing**  
  As a shop owner, when an order comes in, I want a notification and a clear order page, so that I can pack at once.  
  *How it works:* It shows items, address, payment and the next step as one button.
- [ ] **SHP-ORD-02** · Must · CMS runs it · **Missing**  
  As a shop owner, when customers pay, I want cards, wallets, bank transfer, cash on delivery and mobile money, so that customers pay their way.  
  *How it works:* Offered methods depend on country and amount.
- [ ] **SHP-ORD-03** · Must · CMS runs it · **Missing**  
  As a shop owner, when a payment is unsure, I want a state called Waiting and no stock lost, so that money and stock agree.  
  *How it works:* The shop system asks the provider again and never counts a payment twice.
- [ ] **SHP-ORD-04** · Must · CMS runs it · **Missing**  
  As a shop owner, when I set up delivery, I want zones, prices, weight, free-from amount and pick-up, so that prices are right.  
  *How it works:* A test address shows what the customer would see.
- [ ] **SHP-ORD-05** · Should · CMS runs it · **Missing**  
  As a shop owner, when I send a parcel, I want labels, packing slip and tracking sent to the customer, so that shipping is fast.  
  *How it works:* Several orders can be handled together.
- [ ] **SHP-ORD-06** · Must · CMS runs it · **Missing**  
  As a shop owner, when a customer wants money back, I want a full or partial refund from the order, so that it takes one minute.  
  *How it works:* Stock can be returned, and the reason is stored.
- [ ] **SHP-ORD-07** · Must · CMS runs it · **Missing**  
  As a shop owner, when I must charge tax, I want rates by place and product with prices shown with or without tax, so that my accountant is content.  
  *How it works:* Invoices are numbered without gaps.
- [ ] **SHP-ORD-08** · Should · CMS runs it · **Missing**  
  As a shop owner, when I give discounts, I want codes and automatic offers with limits and dates, so that discounts do not surprise me.  
  *How it works:* Clashes between offers are shown.
- [ ] **SHP-ORD-09** · Should · CMS runs it · **Missing**  
  As a shop owner, when someone leaves a full cart, I want one or two polite reminders if they agreed, so that some sales come back.  
  *How it works:* They stop after an order.
- [ ] **SHP-ORD-10** · Must · CMS runs it · **Missing**  
  As a shop owner, when I close the day, I want sales, refunds, fees and payouts in a table, so that the numbers match the bank.  
  *How it works:* It exports for my accounting.
- [ ] **SHP-ORD-11** · Should · CMS runs it · **Missing**  
  As a shop owner, when customers ask about an order, I want to see all their orders and messages together, so that I answer with facts.  
  *How it works:* A note can be private or for the customer.
- [ ] **SHP-ORD-12** · Should · CMS runs it · **Missing**  
  As a shop owner, when an order looks like fraud, I want a warning with the reasons, so that I lose less.  
  *How it works:* I can hold it and ask for proof.
- [ ] **SHP-ORD-13** · Should · CMS runs it · **Missing**  
  As a shop owner, when I sell abroad, I want prices and payment in more than one currency, so that foreign customers understand prices.  
  *How it works:* I choose fixed prices or a daily rate with rounding.
- [ ] **SHP-ORD-14** · Must · CMS runs it · **Missing**  
  As a shop owner, when I am at the market, I want to see and handle orders on my phone, so that the shop runs wherever I am.  
  *How it works:* States change with one tap and work with a weak signal.
- [ ] **SHP-ORD-15** · Could · CMS runs it · **Missing**  
  As a shop owner, when I sell by subscription, I want weekly, monthly or yearly plans, so that regular income is simple.  
  *How it works:* Customers can pause or stop by themselves.
- [ ] **SHP-ORD-16** · Should · CMS runs it · **Missing**  
  As a shop owner, when I take pre-orders, I want a date and a deposit, so that I know demand before I buy.  
  *How it works:* The rest is asked when the goods are ready.

## Part 8. Shopper

*Found the shop on a phone. Will leave at the first doubt.*

14 stories.

### 8.1 Choosing and paying

**Look and feel:** Fast, honest and obvious. The total price is known before I am asked for anything.

**Across CMSs:** The shop system does the work. Studiora is responsible for the layout, the speed and the clarity of these pages.

- [ ] **BUY-SHO-01** · Must · CMS runs it · **Partly built**  
  As a shopper, when I look at a product, I want large photos, price, options, delivery time and a clear button, so that I can decide on one screen.  
  *How it works:* The button stays in reach on phones.
- [ ] **BUY-SHO-02** · Must · CMS runs it · **Missing**  
  As a shopper, when I choose an option, I want the photo, price and stock to change at once, so that I do not choose in vain.  
  *How it works:* Options that are not available are visible and marked.
- [ ] **BUY-SHO-03** · Must · CMS runs it · **Missing**  
  As a shopper, when I filter a list, I want size, price, colour and other filters with counts, so that I find it quickly.  
  *How it works:* Filters open in a sheet on phones and show the number of results.
- [ ] **BUY-SHO-04** · Must · CMS runs it · **Missing**  
  As a shopper, when I add to the cart, I want a small confirmation that lets me go on or pay, so that I shop at my own speed.  
  *How it works:* The cart is kept for my next visit.
- [ ] **BUY-SHO-05** · Must · CMS runs it · **Partly built**  
  As a shopper, when I check the cart, I want the full total with delivery and tax before I sign in, so that there is no shock at the end.  
  *How it works:* Delivery can be estimated from my town.
- [ ] **BUY-SHO-06** · Must · CMS runs it · **Partly built**  
  As a shopper, when I pay, I want to buy without an account, so that it takes less than two minutes.  
  *How it works:* Only needed fields are asked and the phone fills in what it knows.
- [ ] **BUY-SHO-07** · Must · CMS runs it · **Missing**  
  As a shopper, when I pay by mobile money, I want to enter my number and confirm on my phone, so that I know whether it worked.  
  *How it works:* The page waits, explains what to do and shows the result.
- [ ] **BUY-SHO-08** · Must · CMS runs it · **Missing**  
  As a shopper, when my payment fails, I want a clear reason and my cart still there, so that I do not give up.  
  *How it works:* I can use another method without typing again.
- [ ] **BUY-SHO-09** · Must · CMS runs it · **Missing**  
  As a shopper, when I have ordered, I want a confirmation with number, items and expected date, so that I feel sure.  
  *How it works:* It comes on screen and by email or message.
- [ ] **BUY-SHO-10** · Should · CMS runs it · **Missing**  
  As a shopper, when I wait for my parcel, I want to follow it without logging in, so that I do not need to call.  
  *How it works:* A link in the message is enough.
- [ ] **BUY-SHO-11** · Should · CMS runs it · **Missing**  
  As a shopper, when I want to send something back, I want a simple return form with the rules in plain words, so that buying has no risk.  
  *How it works:* I get a label or an address and the steps.
- [ ] **BUY-SHO-12** · Should · CMS runs it · **Missing**  
  As a shopper, when I compare products, I want two or three next to each other, so that I choose with confidence.  
  *How it works:* Differences are marked.
- [ ] **BUY-SHO-13** · Should · CMS runs it · **Missing**  
  As a shopper, when I like something but am not ready, I want to save it without an account, so that I can ask my family.  
  *How it works:* The list can be shared by link.
- [ ] **BUY-SHO-14** · Should · CMS runs it · **Missing**  
  As a shopper, when I read reviews, I want real ones with photos, filter and verified purchase mark, so that I can trust the shop.  
  *How it works:* Bad ones are not hidden.

## Part 9. Site visitor

*Has never heard of Studiora. Wants an answer, usually on a mid-range phone, often on a slow network.*

38 stories.

### 9.1 Using events, courses and bookings

**Look and feel:** Each module is judged by how it feels to the person at the other end.

**Across CMSs:** The CMS or its add-on runs the module. Studiora is responsible for how it feels.

- [ ] **VIS-MOD-01** · Should · CMS runs it · **Missing**  
  As a visitor, when I look for an event, I want to see what is on today, this week or near me, so that I find something to do.  
  *How it works:* Past ones are out of the way.
- [ ] **VIS-MOD-02** · Should · CMS runs it · **Missing**  
  As a visitor, when I have a ticket, I want it on my phone with a code that works without internet, so that I get in quickly.  
  *How it works:* It can be added to the phone's wallet.
- [ ] **VIS-MOD-03** · Should · CMS runs it · **Missing**  
  As a visitor, when I take a lesson, I want the video, text and files on one page that remembers my place, so that I learn at my own pace.  
  *How it works:* I can slow down or speed up.
- [ ] **VIS-MOD-04** · Should · CMS runs it · **Missing**  
  As a visitor, when I search a directory, I want to filter by place and type and see it on a map, so that I find the right person.  
  *How it works:* The list and map stay in step.
- [ ] **VIS-MOD-05** · Should · CMS runs it · **Missing**  
  As a visitor, when I listen to a recording, I want to lock the phone and keep listening, so that I can walk and listen.  
  *How it works:* The place is kept for next time.
- [ ] **VIS-MOD-06** · Should · CMS runs it · **Missing**  
  As a visitor, when I give to a cause, I want to choose the amount, the rhythm and the method on one screen, so that I give with trust.  
  *How it works:* I get a receipt and can stop a monthly gift by myself.
- [ ] **VIS-MOD-07** · Should · CMS runs it · **Missing**  
  As a visitor, when I apply for a job, I want to send my file and a few answers from my phone, so that I do not need a computer.  
  *How it works:* I can save and go on later.

### 9.2 Speed and first impression

**Look and feel:** The page feels as if it was already there.

- [ ] **VIS-SPD-01** · Must · Every adapter · **Partly built**  
  As a visitor, when I open a page on a weak 3G signal, I want to read the main content within 3 seconds, so that I do not go back to the search results.  
  *How it works:* The first load of a normal page stays under 300 KB before images further down.
- [ ] **VIS-SPD-02** · Must · Every adapter · **Partly built**  
  As a visitor, when the page is still loading, I want it to stay still, so that I do not tap the wrong thing.  
  *How it works:* Space for images, fonts, ads and banners is reserved.
- [ ] **VIS-SPD-03** · Must · Every adapter · **Missing**  
  As a visitor, when I tap a link, I want the next page to open almost at once, so that the site feels light.  
  *How it works:* Likely pages are prepared in advance when the connection is good.
- [ ] **VIS-SPD-04** · Must · Every adapter · **Partly built**  
  As a visitor, when I use an old phone, I want the site to work fully, so that I am not shut out.  
  *How it works:* Content and links work without script, with extras added when possible.
- [ ] **VIS-SPD-05** · Should · Every adapter · **Missing**  
  As a visitor, when I turn on data saving, I want lighter pictures and no moving backgrounds, so that my data lasts.  
  *How it works:* The choice is taken from my browser.
- [ ] **VIS-SPD-06** · Should · Every adapter · **Missing**  
  As a visitor, when the connection drops, I want pages I have seen to stay readable, so that I can still find the address.  
  *How it works:* A small note says that I am offline.
- [ ] **VIS-SPD-07** · Must · Every adapter · **Missing**  
  As a visitor, when the server has trouble, I want a saved copy of the page rather than an error, so that the information is still there.  
  *How it works:* The copy is marked only if it is old.

### 9.3 Reading and finding

**Look and feel:** The eye lands in the right place without effort.

- [ ] **VIS-REA-01** · Must · Every adapter · **Not checked**  
  As a visitor, when I arrive on any page, I want to know whose site it is, what it offers and what I can do, so that I know I am in the right place.  
  *How it works:* Logo, title and main action are visible without scrolling.
- [ ] **VIS-REA-02** · Must · Every adapter · **Not checked**  
  As a visitor, when I look for something, I want a menu with clear words and no more than 7 main entries by default, so that I find it in two steps.  
  *How it works:* The current page is marked.
- [ ] **VIS-REA-03** · Must · Every adapter · **Missing**  
  As a visitor, when I search, I want results that forgive typos and accents, so that I find it with my own spelling.  
  *How it works:* Each shows a title, an excerpt and where it belongs.
- [ ] **VIS-REA-04** · Must · Every adapter · **Missing**  
  As a visitor, when I land on a missing page, I want a helpful page with search, the likely page and home, so that I carry on.  
  *How it works:* It has the same look as the rest of the site.
- [ ] **VIS-REA-05** · Should · Every adapter · **Not checked**  
  As a visitor, when I read a long text, I want a comfortable line length, good contrast and a list of contents, so that my eyes do not tire.  
  *How it works:* The text can be enlarged to 200% with no sideways scrolling.
- [ ] **VIS-REA-06** · Should · Every adapter · **Missing**  
  As a visitor, when I want to keep a page, I want to print it or save it as PDF with no menus or banners, so that I have a usable paper copy.  
  *How it works:* Links are printed with their address where useful.
- [ ] **VIS-REA-07** · Should · Every adapter · **Built**  
  As a visitor, when I share a page, I want a proper title, picture and text in the chat, so that my friend sees what I mean.  
  *How it works:* The link leads to the same view that I have.
- [ ] **VIS-REA-08** · Should · Every adapter · **Not checked**  
  As a visitor, when I come back to a list, I want to be where I was, with my filters, so that I do not start again.  
  *How it works:* The Back button always works.
- [ ] **VIS-REA-09** · Should · Every adapter · **Partly built**  
  As a visitor, when a page is available in my language, I want an offer to switch, so that I read in comfort.  
  *How it works:* I am never sent elsewhere without being asked, and the choice is remembered.
- [ ] **VIS-REA-10** · Should · Every adapter · **Partly built**  
  As a visitor, when I want to know if a text is current, I want the date and the author, so that I can judge it.  
  *How it works:* An update is shown with its own date.
- [ ] **VIS-REA-11** · Should · Every adapter · **Built**  
  As a visitor, when I follow a link to a section, I want the page to open at that section with the title visible, so that I see what I came for.  
  *How it works:* A fixed header does not cover it.

### 9.4 Doing something

**Look and feel:** Every action answers me: it worked, it is working, or here is what to do.

- [ ] **VIS-ACTN-01** · Must · Every adapter · **Partly built**  
  As a visitor, when I want to contact someone, I want phone, message, map and form that open the right app, so that it takes one tap.  
  *How it works:* Numbers and addresses can be tapped and copied.
- [ ] **VIS-ACTN-02** · Must · Every adapter · **Partly built**  
  As a visitor, when I fill in a form on my phone, I want the right keyboard, automatic fill and large fields, so that I finish quickly.  
  *How it works:* Labels stay visible while I type.
- [ ] **VIS-ACTN-03** · Must · Every adapter · **Missing**  
  As a visitor, when I make a mistake in a form, I want to see it beside the field in plain words, so that I correct one thing only.  
  *How it works:* All my other answers stay.
- [ ] **VIS-ACTN-04** · Must · Every adapter · **Partly built**  
  As a visitor, when I send a form, I want to see that it arrived and what happens next, so that I do not wonder.  
  *How it works:* The button shows it is working and cannot be sent twice.
- [ ] **VIS-ACTN-05** · Must · Every adapter · **Missing**  
  As a visitor, when I am asked about cookies, I want Accept and Reject equally large, and no second question, so that I feel respected.  
  *How it works:* I can change my choice at any time from the footer.
- [ ] **VIS-ACTN-06** · Should · Every adapter · **Missing**  
  As a visitor, when I see a popup, I want to close it easily with a button, Esc or a tap outside, so that I can read in peace.  
  *How it works:* It comes back no sooner than 14 days later.
- [ ] **VIS-ACTN-07** · Should · Every adapter · **Missing**  
  As a visitor, when I book a place or time, I want to see free slots in my time zone and get a calendar entry, so that plans stay flexible.  
  *How it works:* I can change or cancel from the message.
- [ ] **VIS-ACTN-08** · Should · Every adapter · **Missing**  
  As a visitor, when I subscribe to news, I want to confirm once and leave with one click, so that I dare to sign up.  
  *How it works:* The page says how often mail comes.
- [ ] **VIS-ACTN-09** · Should · Every adapter · **Missing**  
  As a visitor, when I download a file, I want to see type and size first, so that I do not waste data.  
  *How it works:* Large files offer a lighter version if there is one.
- [ ] **VIS-ACTN-10** · Should · Every adapter · **Missing**  
  As a visitor, when I comment or review, I want to know whether it is shown now or checked first, so that I know what to expect.  
  *How it works:* I can correct or remove my own.
- [ ] **VIS-ACTN-11** · Should · Every adapter · **Missing**  
  As a visitor, when I add the site to my home screen, I want it to open like an app with its own icon, so that I reach it fast.  
  *How it works:* The owner decides if this is offered.
- [ ] **VIS-ACTN-12** · Should · Every adapter · **Missing**  
  As a visitor, when I want my data removed, I want a clear way to ask for it, so that my rights are real.  
  *How it works:* I get a confirmation and a date.
- [ ] **VIS-ACTN-13** · Should · Every adapter · **Missing**  
  As a visitor, when I visit on a shared computer, I want nothing private to stay behind, so that the next person sees nothing.  
  *How it works:* Saved answers clear when I leave or sign out.

## Part 10. Person with access needs

*Both as a visitor on a Studiora site and as someone who builds with Studiora.*

23 stories.

### 10.1 Visiting a site

**Look and feel:** Built in from the first line. WCAG 2.2 AA is the floor for all prefab parts.

- [ ] **ACC-SITE-01** · Must · Every adapter · **Partly built**  
  As a person who uses assistive technology or needs adjustments, when I use a screen reader, I want true headings, landmarks, lists and labels, so that I understand the page by ear.  
  *How it works:* All prefab sections are tested with NVDA, VoiceOver and TalkBack.
- [ ] **ACC-SITE-02** · Must · Every adapter · **Built**  
  As a person who uses assistive technology or needs adjustments, when I use only a keyboard, I want to reach and leave everything in a logical order, so that I can do all that others can.  
  *How it works:* Focus is always visible with a ring of at least 2 px and good contrast.
- [ ] **ACC-SITE-03** · Must · Every adapter · **Built**  
  As a person who uses assistive technology or needs adjustments, when I open a page, I want a link that skips to the content, so that I do not go through the menu each time.  
  *How it works:* It appears on the first Tab.
- [ ] **ACC-SITE-04** · Must · Every adapter · **Partly built**  
  As a person who uses assistive technology or needs adjustments, when a menu, popup or accordion opens, I want to hear its state and have the focus handled, so that I do not get lost.  
  *How it works:* Focus moves in, stays in while it should, and returns.
- [ ] **ACC-SITE-05** · Must · Every adapter · **Not checked**  
  As a person who uses assistive technology or needs adjustments, when I have low vision, I want to zoom to 400% without losing content, so that I can read without help.  
  *How it works:* The layout goes to one column and nothing overlaps.
- [ ] **ACC-SITE-06** · Must · Every adapter · **Not checked**  
  As a person who uses assistive technology or needs adjustments, when I cannot tell some colours apart, I want states shown with words or shapes as well, so that I miss nothing.  
  *How it works:* Links in text are underlined by default.
- [ ] **ACC-SITE-07** · Must · Every adapter · **Built**  
  As a person who uses assistive technology or needs adjustments, when motion makes me unwell, I want the site to follow my system setting, so that I can stay on the page.  
  *How it works:* Nothing flashes, and moving parts can be paused.
- [ ] **ACC-SITE-08** · Must · Every adapter · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I am deaf or hard of hearing, I want captions and transcripts, so that I get the same content.  
  *How it works:* The player remembers that I want captions.
- [ ] **ACC-SITE-09** · Must · Every adapter · **Not checked**  
  As a person who uses assistive technology or needs adjustments, when I have trembling hands, I want large targets with space between them, so that I can hit what I aim at.  
  *How it works:* Dragging always has a button alternative.
- [ ] **ACC-SITE-10** · Should · Every adapter · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I read slowly, I want clear words, short blocks and no time limits, so that I can finish.  
  *How it works:* A limit that is needed can be extended.
- [ ] **ACC-SITE-11** · Should · Every adapter · **Not checked**  
  As a person who uses assistive technology or needs adjustments, when I use voice control, I want the visible name of a button to be its real name, so that my commands work.  
  *How it works:* Icons without text have a name as well.
- [ ] **ACC-SITE-12** · Should · Every adapter · **Missing**  
  As a person who uses assistive technology or needs adjustments, when content changes after an action, I want it to be announced quietly, so that I know what happened.  
  *How it works:* Filter results, cart updates and errors use polite messages.
- [ ] **ACC-SITE-13** · Should · Every adapter · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I have dyslexia, I want to choose a plainer font and wider spacing, so that reading costs less effort.  
  *How it works:* The owner can turn on a small reading panel with these choices.

### 10.2 Building with Studiora

**Look and feel:** The editor itself is usable by a blind or keyboard-only builder. This is rare in this market and worth doing well.

- [ ] **ACC-EDIT-01** · Must · Studio · **Partly built**  
  As a person who uses assistive technology or needs adjustments, when I build with a keyboard, I want to add, move, resize and edit elements without a mouse, so that I can do professional work.  
  *How it works:* Each drag action has a command such as Move before or Move into.
  *Evidence:* The UX-07 browser fixture proves workspace F6, ribbon arrows and keyboard activation in both expanded and compact groups. This is not yet an all-actions keyboard audit.
- [ ] **ACC-EDIT-02** · Must · Studio · **Partly built**  
  As a person who uses assistive technology or needs adjustments, when I build with a screen reader, I want the page structure as a tree that describes each element, so that I understand the layout.  
  *How it works:* It says, for example, 'Row, 3 columns, item 2 of 5'.
  *Evidence:* UX-07 proves one Outline row entry and keyboard movement without changing selection until activation. Screen-reader behavior is not counted as verified by that test.
- [ ] **ACC-EDIT-03** · Must · Studio · **Partly built**  
  As a person who uses assistive technology or needs adjustments, when I look at the app in high contrast, I want every icon, border and state to be visible, so that I can use the app all day.  
  *How it works:* System colours on Windows are respected.
- [ ] **ACC-EDIT-04** · Should · Studio · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I enlarge the interface, I want all panels to work at 200%, so that I can see my tools.  
  *How it works:* Nothing is cut off and the ribbon wraps.
- [ ] **ACC-EDIT-05** · Should · Studio · **Partly built**  
  As a person who uses assistive technology or needs adjustments, when something happens in the app, I want it to be told to my screen reader, so that I know the state.  
  *How it works:* Saved, published, error and progress are announced once.
- [ ] **ACC-EDIT-06** · Must · Studio · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I check my page, I want an access report with the rule, the reason and the fix in plain words, so that I do not trust a score blindly.  
  *How it works:* Automatic checks are marked as such, with a list of what a person must test.
- [ ] **ACC-EDIT-07** · Should · Studio · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I want to hear a page, I want a simple reading preview that shows the reading order, so that I find odd orders quickly.  
  *How it works:* It lists headings, links and images as read aloud.
- [ ] **ACC-EDIT-08** · Should · Studio · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I describe images, I want a suggestion that takes the page into account, so that descriptions say something useful.  
  *How it works:* I edit it, and decoration is an option.
- [ ] **ACC-EDIT-09** · Should · Studio · **Missing**  
  As a person who uses assistive technology or needs adjustments, when my tremor makes dragging hard, I want click to pick up and click to drop, so that I can place things precisely.  
  *How it works:* The target zones are larger in this mode.
- [ ] **ACC-EDIT-10** · Should · Studio · **Missing**  
  As a person who uses assistive technology or needs adjustments, when I must prove compliance, I want a statement page and an exportable report, so that we meet our duty honestly.  
  *How it works:* It holds dates, known gaps and a contact.

## Part 11. Site member

*Has an account on a site made with Studiora: a parent, a student, a customer, a club member.*

12 stories.

### 11.1 Account and private content

**Look and feel:** Signing in is light, and leaving is possible.

**Across CMSs:** Accounts belong to the CMS. Studiora designs the pages around them.

- [ ] **MEM-ACCT-01** · Must · CMS runs it · **Missing**  
  As a member of a site, when I sign up, I want only the needed fields and a choice of email link, password or passkey, so that I am in within a minute.  
  *How it works:* The rules for the password are shown while I type.
- [ ] **MEM-ACCT-02** · Must · CMS runs it · **Missing**  
  As a member of a site, when I forgot my password, I want a link that works once and ends soon, so that my account stays safe.  
  *How it works:* The page never says whether an address is known.
- [ ] **MEM-ACCT-03** · Must · CMS runs it · **Missing**  
  As a member of a site, when I sign in, I want to go to the page I wanted, so that I do not search again.  
  *How it works:* I can stay signed in on my own device.
- [ ] **MEM-ACCT-04** · Must · CMS runs it · **Missing**  
  As a member of a site, when I look at my account, I want my details, orders, bookings, files and settings in one place, so that I need no email to the owner.  
  *How it works:* Each can be changed there.
- [ ] **MEM-ACCT-05** · Should · CMS runs it · **Missing**  
  As a member of a site, when there is content for my group, I want to see it clearly among the rest, so that I do not meet closed doors.  
  *How it works:* Content that I cannot open is hidden or explained, as the owner decides.
- [ ] **MEM-ACCT-06** · Should · CMS runs it · **Missing**  
  As a member of a site, when I follow a course or series, I want my progress to be saved, so that I carry on easily.  
  *How it works:* Next step is the first button.
- [ ] **MEM-ACCT-07** · Should · CMS runs it · **Missing**  
  As a member of a site, when I get messages from the site, I want to choose kinds and channels, so that I get what I want.  
  *How it works:* Every message has a link to that page.
- [ ] **MEM-ACCT-08** · Should · CMS runs it · **Missing**  
  As a member of a site, when I sign in from a new device, I want a short notice, so that I notice misuse.  
  *How it works:* I can end all sessions with one button.
- [ ] **MEM-ACCT-09** · Should · CMS runs it · **Missing**  
  As a member of a site, when I leave, I want to delete my account myself, so that I decide about my data.  
  *How it works:* It says what is kept by law and for how long.
- [ ] **MEM-ACCT-10** · Should · CMS runs it · **Missing**  
  As a member of a site, when I belong to a family or company, I want one account with several people, so that sharing needs no shared password.  
  *How it works:* Rights are set by the main person.
- [ ] **MEM-ACCT-11** · Should · CMS runs it · **Missing**  
  As a member of a site, when I write in a members' area, I want to post, reply and report, so that talk stays friendly.  
  *How it works:* Rules are short and visible.
- [ ] **MEM-ACCT-12** · Could · CMS runs it · **Missing**  
  As a member of a site, when I use the members' area daily, I want to install it like an app with notifications, so that it is close at hand.  
  *How it works:* It opens on my start page.

## Part 12. Site administrator

*Responsible for people, rights, settings and order on one or more sites.*

30 stories.

### 12.1 People and permissions

**Look and feel:** Rights read as sentences. Nobody needs a table of 200 ticks for the normal case.

**Across CMSs:** People and rights belong to the CMS. These stories apply to Studiora itself only when Studio is hosted for a team (M11).

- [ ] **ADM-USR-01** · Must · CMS runs it · **Missing**  
  As a site administrator, when someone joins the team, I want to invite them by email with a role, so that they start the same day.  
  *How it works:* The invitation ends after 7 days and can be sent again.
- [ ] **ADM-USR-02** · Must · CMS runs it · **Missing**  
  As a site administrator, when I give roles, I want ready roles of Owner, Admin, Designer, Editor, Author, Reviewer, Shop, Analyst and Guest, so that the right choice is clear.  
  *How it works:* Each shows what it can and cannot do.
- [ ] **ADM-USR-03** · Should · CMS runs it · **Missing**  
  As a site administrator, when no ready role fits, I want to make my own by copying one, so that I can match our real work.  
  *How it works:* Rights are grouped by area, and risky ones are marked.
- [ ] **ADM-USR-04** · Must · CMS runs it · **Missing**  
  As a site administrator, when I limit someone to a part, I want rights by page, folder, content type, language or site, so that their screen is simple and the site is safe.  
  *How it works:* The person simply does not see the rest.
- [ ] **ADM-USR-05** · Should · CMS runs it · **Missing**  
  As a site administrator, when I am unsure about a role, I want to see the app as that person, so that I can check before I give access.  
  *How it works:* Nothing I do in this view is saved.
- [ ] **ADM-USR-06** · Must · CMS runs it · **Missing**  
  As a site administrator, when someone leaves, I want to remove them at once and hand their work to another, so that nothing is lost and nothing stays open.  
  *How it works:* All their sessions and keys end in under a minute.
- [ ] **ADM-USR-07** · Must · CMS runs it · **Missing**  
  As a site administrator, when I want safer sign-in, I want two-step sign-in with app, key or passkey, so that stolen passwords do little harm.  
  *How it works:* I can require it by role with a deadline.
- [ ] **ADM-USR-08** · Should · CMS runs it · **Missing**  
  As a site administrator, when we have company accounts, I want sign-in with Google, Microsoft, SAML or OpenID Connect, so that people use one account.  
  *How it works:* Groups can be matched to roles.
- [ ] **ADM-USR-09** · Should · CMS runs it · **Missing**  
  As a site administrator, when I need help from outside, I want guest access with an end date, so that old access does not pile up.  
  *How it works:* It is removed by itself and I get a note.
- [ ] **ADM-USR-10** · Should · CMS runs it · **Missing**  
  As a site administrator, when two admins exist, I want risky actions to need a second yes, if I want that, so that one mistake or one stolen account cannot ruin us.  
  *How it works:* Deleting a site and changing payment details are on the list by default.
- [ ] **ADM-USR-11** · Must · CMS runs it · **Missing**  
  As a site administrator, when I check who did what, I want a log that can be searched and exported, so that I can answer questions.  
  *How it works:* Entries show person, time, place, device and change, and cannot be edited.
- [ ] **ADM-USR-12** · Should · CMS runs it · **Missing**  
  As a site administrator, when I see open sessions, I want a list by person with device and last use, so that lost laptops are dealt with.  
  *How it works:* I can end one or all.

### 12.2 Site settings

**Look and feel:** Settings are searchable, grouped by task, and say what will happen before I save.

**Across CMSs:** Site settings are written once in the design. The adapter sets them in the CMS or tells the owner where to do it.

- [ ] **ADM-SET-01** · Must · CMS runs it · **Partly built**  
  As a site administrator, when I set up a site, I want name, logo, icon, language, time zone, formats and contact on one page, so that the basics are done in five minutes.  
  *How it works:* Changes are previewed on a sample.
- [ ] **ADM-SET-02** · Must · CMS runs it · **Partly built**  
  As a site administrator, when I look for a setting, I want to search all settings in normal words, so that I do not click through pages.  
  *How it works:* The result opens at the exact field.
- [ ] **ADM-SET-03** · Must · CMS runs it · **Missing**  
  As a site administrator, when I change something risky, I want a sentence that explains the effect and a way back, so that I dare to change things.  
  *How it works:* The old value is kept in history.
- [ ] **ADM-SET-04** · Should · CMS runs it · **Missing**  
  As a site administrator, when the team makes too many pages alike, I want rules such as required fields, allowed sections and naming, so that order comes without policing.  
  *How it works:* They show up while people work.
- [ ] **ADM-SET-05** · Should · CMS runs it · **Missing**  
  As a site administrator, when I manage approvals, I want a path by content type, such as author, reviewer and legal, so that each text gets the care that it needs.  
  *How it works:* Steps can be skipped by those with the right.
- [ ] **ADM-SET-06** · Should · CMS runs it · **Missing**  
  As a site administrator, when I organise pages, I want a tree with folders, types, states and bulk actions, so that a site of 800 pages is manageable.  
  *How it works:* Moving a page updates address, menu and redirects after asking.
- [ ] **ADM-SET-07** · Should · CMS runs it · **Missing**  
  As a site administrator, when our site has private areas, I want password, role or time limits on pages and folders, so that no private link leaks.  
  *How it works:* Files inside are protected too.
- [ ] **ADM-SET-08** · Must · CMS runs it · **Missing**  
  As a site administrator, when I handle privacy requests, I want to find, export and delete a person's data, so that I answer within the legal time.  
  *How it works:* It covers forms, accounts, orders, comments and logs where allowed.
- [ ] **ADM-SET-09** · Should · CMS runs it · **Missing**  
  As a site administrator, when emails leave the site, I want our own sender address with a test, so that mails do not end in spam.  
  *How it works:* The app checks the mail records and explains what is missing.
- [ ] **ADM-SET-10** · Should · CMS runs it · **Missing**  
  As a site administrator, when I plan maintenance, I want a note to all who are signed in, so that nobody loses work.  
  *How it works:* Editing can be paused with a countdown.
- [ ] **ADM-SET-11** · Should · CMS runs it · **Missing**  
  As a site administrator, when we use connections, I want a page that lists all with state, owner and last use, so that nothing fails in silence.  
  *How it works:* A broken one names the cause and the fix.

### 12.3 Several sites and languages

**Look and feel:** One roof with separate rooms.

- [ ] **ADM-MUL-01** · Should · Later service · **Partly built**  
  As a site administrator, when I manage several sites, I want an overview with state, updates, traffic and tasks, so that I start the day with the whole picture.  
  *How it works:* I can switch site in one click.
- [ ] **ADM-MUL-02** · Should · Later service · **Partly built**  
  As a site administrator, when sites share things, I want brand, media, users and components in common, so that the group looks like one.  
  *How it works:* Each site can add its own.
- [ ] **ADM-MUL-03** · Should · Later service · **Missing**  
  As a site administrator, when I start another site, I want to copy one as a model without its private data, so that a new branch is online in an hour.  
  *How it works:* I choose what to take along.
- [ ] **ADM-MUL-04** · Should · Later service · **Missing**  
  As a site administrator, when I change a rule for all, I want to apply settings to several sites at once, so that rules are really the same everywhere.  
  *How it works:* A preview shows which sites differ.
- [ ] **ADM-MUL-05** · Should · Later service · **Missing**  
  As a site administrator, when a site is closed, I want to archive it as still pages, so that history is kept.  
  *How it works:* It costs little and can be woken up.
- [ ] **ADM-MUL-06** · Should · Later service · **Partly built**  
  As a site administrator, when languages are added, I want to choose the address form and the fallback, so that we start with the right structure.  
  *How it works:* Options are folder, subdomain or domain, with advice.
- [ ] **ADM-MUL-07** · Should · Later service · **Missing**  
  As a site administrator, when I watch limits, I want space, traffic, mails and seats by site, so that we never stop without warning.  
  *How it works:* I am told at 80% with a forecast.

## Part 13. Server operator

*Runs Studiora in server mode: today only for the person at the same computer, later for a team. Judges it by logs, backups and quiet nights.*

43 stories.

### 13.1 Installing and running

**Look and feel:** One binary, one config file, clear logs. It behaves like good Unix software.

**Across CMSs:** Server mode is local-only on purpose today: it has no login. Everything beyond that is M11.

- [ ] **OPS-INS-01** · Must · App · **Built**  
  As a server operator, when I install the server, I want a single file that runs with no other services, so that I have it running in five minutes.  
  *How it works:* Projects are plain folders, so no database is needed, and it starts in under 2 seconds.
- [ ] **OPS-INS-02** · Must · App · **Partly built**  
  As a server operator, when I use containers, I want official small images for AMD64 and ARM64, so that it fits my setup.  
  *How it works:* They run without root, have a health check and keep data in one volume.
- [ ] **OPS-INS-03** · Must · App · **Partly built**  
  As a server operator, when I configure it, I want file, environment and command options with a clear order, so that I am never left guessing.  
  *How it works:* A command prints the active settings and where each comes from, with secrets hidden.
- [ ] **OPS-INS-04** · Must · App · **Planned**  
  As a server operator, when I start for the first time, I want a setup page that asks for the admin account through a one-time code, so that nobody can take over a fresh server.  
  *How it works:* The code is printed in the log and ends after 15 minutes.
- [ ] **OPS-INS-05** · Must · App · **Partly built**  
  As a server operator, when I put it on the internet, I want sign-in to be required for every internal call first, so that the editor is not an open door.  
  *How it works:* Until login, sessions and roles exist, the server refuses any address except this computer.
- [ ] **OPS-INS-06** · Must · App · **Planned**  
  As a server operator, when I use a proxy, I want it to work behind Nginx, Caddy or Traefik, also in a subfolder, so that it fits into what I have.  
  *How it works:* Trusted proxies, WebSocket and client address are documented and tested.
- [ ] **OPS-INS-07** · Must · App · **Planned**  
  As a server operator, when I have no proxy, I want automatic certificates, so that HTTPS is simple.  
  *How it works:* Renewal is silent, and failures are told 14 days ahead.
- [ ] **OPS-INS-08** · Should · App · **Planned**  
  As a server operator, when one machine is not enough, I want to use shared storage and several instances, so that I can grow without a new product.  
  *How it works:* Project folders move with one command and a check at the end.
- [ ] **OPS-INS-09** · Should · App · **Planned**  
  As a server operator, when I separate duties, I want the editor and the published site on different machines, so that an attack on the site does not reach the editor.  
  *How it works:* The published site holds no part of Studiora.
- [ ] **OPS-INS-10** · Should · App · **Planned**  
  As a server operator, when I run it on a small board, I want it to run in 256 MB with a few sites, so that a school or clinic can host on cheap hardware.  
  *How it works:* A low-memory setting turns off heavy work.
- [ ] **OPS-INS-11** · Should · App · **Planned**  
  As a server operator, when I work without internet, I want an offline package with all files, so that closed networks are served.  
  *How it works:* Updates can be brought on a stick and are checked by signature.
- [ ] **OPS-INS-12** · Should · App · **Planned**  
  As a server operator, when I manage many servers, I want settings as code with a repeatable apply, so that servers stay alike.  
  *How it works:* A dry run shows the changes.

### 13.2 Backup and recovery

**Look and feel:** A backup is real only when it has been restored.

- [ ] **OPS-BAK-01** · Must · App · **Missing**  
  As a server operator, when I run a site, I want daily backups by default, from the first day, so that I am covered before I think about it.  
  *How it works:* The project folder, its history and the library are kept together with a check sum.
- [ ] **OPS-BAK-02** · Must · App · **Missing**  
  As a server operator, when I choose where copies go, I want local, S3, SFTP or another server, encrypted, so that a fire does not take everything.  
  *How it works:* The key can be printed and is asked for once as a test.
- [ ] **OPS-BAK-03** · Must · App · **Missing**  
  As a server operator, when I must restore, I want to bring back all, one site, one page or one file, so that I lose as little as possible.  
  *How it works:* A preview shows what the copy contains.
- [ ] **OPS-BAK-04** · Should · App · **Missing**  
  As a server operator, when I want to trust backups, I want an automatic test restore each week, so that I know that they work.  
  *How it works:* The result is shown on the status page.
- [ ] **OPS-BAK-05** · Should · App · **Missing**  
  As a server operator, when I lose minutes, not days, I want a copy after every save, so that a mistake at 14:05 is undone to 14:04.  
  *How it works:* I can choose a point in time.
- [ ] **OPS-BAK-06** · Must · App · **Partly built**  
  As a server operator, when I move to another machine, I want an export that the other side imports whole, so that moving takes an hour.  
  *How it works:* Users, history and settings come along.
- [ ] **OPS-BAK-07** · Should · App · **Missing**  
  As a server operator, when a disaster happens, I want a written step-by-step plan made from my real setup, so that whoever is on duty can do it.  
  *How it works:* It can be printed.

### 13.3 Updates

**Look and feel:** Updates are dull, which is praise.

- [ ] **OPS-UPD-01** · Must · App · **Missing**  
  As a server operator, when a new version exists, I want to see what changes, with security marked, so that I can decide.  
  *How it works:* Breaking changes are named first.
- [ ] **OPS-UPD-02** · Must · App · **Missing**  
  As a server operator, when I update, I want one command that backs up, changes and checks, so that I can update in the daytime.  
  *How it works:* If the check fails it goes back by itself.
- [ ] **OPS-UPD-03** · Should · App · **Missing**  
  As a server operator, when I run several instances, I want to update without a break, so that visitors notice nothing.  
  *How it works:* Old and new run together during the change.
- [ ] **OPS-UPD-04** · Should · App · **Missing**  
  As a server operator, when I prefer steady ground, I want a slow channel with fixes for at least 12 months, so that I can plan.  
  *How it works:* Dates are public.
- [ ] **OPS-UPD-05** · Must · App · **Missing**  
  As a server operator, when the desktop app updates, I want it to check the signature and swap safely, so that builders are never locked out.  
  *How it works:* A failed start goes back to the version before.
- [ ] **OPS-UPD-06** · Should · App · **Missing**  
  As a server operator, when desktop and server differ in version, I want a clear message and safe limits, so that teams can update in their own time.  
  *How it works:* They work together across at least one minor version.

### 13.4 Watching and security

**Look and feel:** I want few alarms, and each one worth getting up for.

- [ ] **OPS-MON-01** · Must · App · **Missing**  
  As a server operator, when something goes wrong, I want structured logs with levels and a request number, so that I find the cause quickly.  
  *How it works:* Personal data is masked.
- [ ] **OPS-MON-02** · Should · App · **Missing**  
  As a server operator, when I watch the server, I want metrics in Prometheus form and a health address, so that it joins my monitoring.  
  *How it works:* A ready dashboard is included.
- [ ] **OPS-MON-03** · Should · App · **Missing**  
  As a server operator, when I look at one page, I want state, load, disk, queue, errors, backup and certificates, so that I see trouble early.  
  *How it works:* Each has a limit and a link to the advice.
- [ ] **OPS-MON-04** · Must · App · **Missing**  
  As a server operator, when someone tries passwords, I want slowing down, blocking and a log entry, so that attacks fade out.  
  *How it works:* It works by account and by address, and I can allow an address.
- [ ] **OPS-MON-05** · Must · App · **Built**  
  As a server operator, when an embedded widget is shown in the editor, I want it to be unable to call the server's functions, so that a hostile embed cannot act as me.  
  *How it works:* Embeds load from a separate origin without credentials, and each internal call checks origin and token.
- [ ] **OPS-MON-06** · Must · App · **Partly built**  
  As a server operator, when files are uploaded, I want type checks by content, size limits and storage outside the web folder, so that an upload cannot run.  
  *How it works:* Pictures are re-encoded and SVG is cleaned.
- [ ] **OPS-MON-07** · Must · App · **Partly built**  
  As a server operator, when pages are served, I want safe headers by default, with a content policy made from what the site uses, so that protection does not break the site.  
  *How it works:* A report lists what would be blocked.
- [ ] **OPS-MON-08** · Should · App · **Missing**  
  As a server operator, when traffic jumps, I want caching and a limit by address, so that a link from a famous site is good news.  
  *How it works:* Popular pages are served from memory.
- [ ] **OPS-MON-09** · Should · App · **Missing**  
  As a server operator, when a security hole is found, I want a clear notice with severity, affected versions and steps, so that I can act the same hour.  
  *How it works:* It is sent by email and shown in the app.
- [ ] **OPS-MON-10** · Should · App · **Missing**  
  As a server operator, when I must show our security, I want a list of parts with versions and a hardening guide, so that audits go smoothly.  
  *How it works:* It is made for each release.
- [ ] **OPS-MON-11** · Should · App · **Missing**  
  As a server operator, when jobs run in the background, I want a page with queue, retries and failures, so that nothing is stuck unseen.  
  *How it works:* A job can be run again or stopped.
- [ ] **OPS-MON-12** · Should · App · **Missing**  
  As a server operator, when the disk fills up, I want a warning with the largest causes, so that the server does not stop.  
  *How it works:* Old versions and previews can be cleared by rule.

### 13.5 Publishing targets

**Look and feel:** Sites go where the owner wants, through one clear screen.

- [ ] **OPS-DEPL-01** · Must · Every adapter · **Missing**  
  As a server operator, when I publish, I want a choice of this server, SFTP, S3, Git or well-known static hosts, so that each client keeps their host.  
  *How it works:* A test button checks the connection first.
- [ ] **OPS-DEPL-02** · Must · Every adapter · **Missing**  
  As a server operator, when a site is published, I want only changed files to be sent and switched in one step, so that publishing is quick and safe.  
  *How it works:* Visitors see either old or new and never a mix.
- [ ] **OPS-DEPL-03** · Must · Every adapter · **Partly built**  
  As a server operator, when a publish fails half-way, I want the live site to be unchanged, so that there are no broken sites.  
  *How it works:* The error names the file and the cause, and Retry goes on from there.
- [ ] **OPS-DEPL-04** · Should · Every adapter · **Missing**  
  As a server operator, when I use a CDN, I want only the changed addresses to be cleared, so that visitors see news at once.  
  *How it works:* It is done by itself after publishing.
- [ ] **OPS-DEPL-05** · Should · Every adapter · **Missing**  
  As a server operator, when I want a trail, I want a list of publishes with person, time and size, so that I can go back fast.  
  *How it works:* Any of the last 20 can be put back.
- [ ] **OPS-DEPL-06** · Should · Every adapter · **Missing**  
  As a server operator, when a site is still files plus forms, I want forms, search and members to work with static hosting, so that cheap hosting is enough.  
  *How it works:* A small service address handles them.

## Part 14. Agency or freelancer

*Builds and cares for 10 to 200 client sites. Lives from repeatable quality and clear bills.*

18 stories.

### 14.1 Running many client sites

**Look and feel:** One board, every client, nothing forgotten.

- [ ] **AGY-WRK-01** · Must · Later service · **Missing**  
  As an agency owner, when I start the day, I want a board of all sites with health, updates, messages and deadlines, so that I work on the right thing.  
  *How it works:* It sorts by what needs me.
- [ ] **AGY-WRK-02** · Must · Later service · **Missing**  
  As an agency owner, when I start a project, I want my own starter with theme, sections, settings and roles, so that quality starts at 80%.  
  *How it works:* A new project is ready in two minutes.
- [ ] **AGY-WRK-03** · Should · Later service · **Missing**  
  As an agency owner, when I manage clients, I want contacts, sites, notes, contracts and access together, so that anyone in the team can help.  
  *How it works:* Search covers all of it.
- [ ] **AGY-WRK-04** · Should · Later service · **Missing**  
  As an agency owner, when I update many sites, I want to do it in groups with before and after pictures, so that one person can care for a hundred sites.  
  *How it works:* Only sites with visible changes need a look.
- [ ] **AGY-WRK-05** · Should · Later service · **Missing**  
  As an agency owner, when I show my brand, I want my logo and colours on login, emails and reports, so that my service looks like one thing.  
  *How it works:* The client can see that Studiora is beneath if they ask.
- [ ] **AGY-WRK-06** · Should · Later service · **Missing**  
  As an agency owner, when I hand over, I want a checklist, a short guide made for that site and training clips, so that clients call less.  
  *How it works:* Clips can be recorded in the app.
- [ ] **AGY-WRK-07** · Should · Later service · **Partly built**  
  As an agency owner, when I keep knowledge, I want a library of sections, components and snippets with owners, so that we improve and do not repeat.  
  *How it works:* Use is counted and old ones are marked.
- [ ] **AGY-WRK-08** · Should · Later service · **Missing**  
  As an agency owner, when freelancers help me, I want access to one client for a set time, so that trust is not a risk.  
  *How it works:* They cannot see other clients.
- [ ] **AGY-WRK-09** · Should · Later service · **Missing**  
  As an agency owner, when I plan work, I want simple tasks linked to pages and elements, so that nobody asks 'where exactly?'.  
  *How it works:* A task shows a picture of the place.
- [ ] **AGY-WRK-10** · Should · Later service · **Missing**  
  As an agency owner, when time is billed, I want a timer by site and task that stops when idle, so that bills are fair.  
  *How it works:* It exports as CSV.
- [ ] **AGY-WRK-11** · Should · Later service · **Missing**  
  As an agency owner, when I report monthly, I want a report with traffic, speed, work done and advice, so that clients see the value.  
  *How it works:* It is made by itself and I add a comment.

### 14.2 Selling and growing

**Look and feel:** The tool helps me win the next client.

- [ ] **AGY-SEL-01** · Should · Later service · **Missing**  
  As an agency owner, when I pitch, I want a clickable draft made in the meeting from the client's logo and colours, so that they see themselves at once.  
  *How it works:* It can be shared by link for 14 days.
- [ ] **AGY-SEL-02** · Should · Later service · **Missing**  
  As an agency owner, when I audit a prospect's site, I want a report on speed, access and search with pictures, so that my first talk has substance.  
  *How it works:* It carries my logo.
- [ ] **AGY-SEL-03** · Should · Later service · **Missing**  
  As an agency owner, when I offer care plans, I want to resell hosting and support with my own price, so that income is steady.  
  *How it works:* Clients pay me or the platform, as I choose.
- [ ] **AGY-SEL-04** · Should · Later service · **Missing**  
  As an agency owner, when a client leaves, I want to pass the site to them cleanly, so that we part as friends.  
  *How it works:* Licences and costs are listed first.
- [ ] **AGY-SEL-05** · Should · Later service · **Missing**  
  As an agency owner, when I grow, I want staff with roles across clients, so that order holds at 20 people.  
  *How it works:* Teams can have their own clients.
- [ ] **AGY-SEL-06** · Should · Later service · **Missing**  
  As an agency owner, when I sell my templates, I want to offer them in the marketplace, so that work earns twice.  
  *How it works:* Sales, tax and updates are handled.
- [ ] **AGY-SEL-07** · Could · Later service · **Missing**  
  As an agency owner, when I compare projects, I want hours, changes and profit by client, so that I learn which work pays.  
  *How it works:* It is visible only to owners.

## Part 15. Client

*Busy, not technical, opens links on a phone between two meetings.*

11 stories.

### 15.1 Reviewing and approving

**Look and feel:** No account, no training, no confusion about which version I am looking at.

- [ ] **CLI-REV-01** · Must · Later service · **Missing**  
  As a client who reviews and approves, when I get a review link, I want to open it on any device without an account, so that I can look at once.  
  *How it works:* It shows the name of the project, the version and the date.
- [ ] **CLI-REV-02** · Must · Later service · **Missing**  
  As a client who reviews and approves, when I have a remark, I want to tap the spot and write, so that the team knows what I mean.  
  *How it works:* My size and place are stored with it.
- [ ] **CLI-REV-03** · Should · Later service · **Missing**  
  As a client who reviews and approves, when writing is slow, I want to leave a voice or video remark, so that I explain it in my own way.  
  *How it works:* A written version is made.
- [ ] **CLI-REV-04** · Must · Later service · **Missing**  
  As a client who reviews and approves, when I am satisfied, I want an Approve button by page or for all, so that there is no doubt later.  
  *How it works:* Name, time and version are recorded.
- [ ] **CLI-REV-05** · Should · Later service · **Missing**  
  As a client who reviews and approves, when a new version is there, I want to see only what changed since my last visit, so that I do not check all again.  
  *How it works:* Changes are marked and can be switched off.
- [ ] **CLI-REV-06** · Should · Later service · **Missing**  
  As a client who reviews and approves, when I have to choose, I want two or three versions next to each other, so that decisions come quickly.  
  *How it works:* I vote and can add a reason.
- [ ] **CLI-REV-07** · Should · Later service · **Missing**  
  As a client who reviews and approves, when I must deliver texts and pictures, I want a simple list of what is missing, so that I do not send ten emails.  
  *How it works:* I upload right there and it goes to the right place.
- [ ] **CLI-REV-08** · Should · Later service · **Missing**  
  As a client who reviews and approves, when others must look too, I want to pass the link on with a role, so that I do not collect remarks.  
  *How it works:* The agency sees who has answered.
- [ ] **CLI-REV-09** · Should · Later service · **Missing**  
  As a client who reviews and approves, when I have made many remarks, I want to see which are done, open or refused with the reason, so that I trust the process.  
  *How it works:* The list can be filtered.
- [ ] **CLI-REV-10** · Should · Later service · **Missing**  
  As a client who reviews and approves, when the project moves, I want a page with stages, dates and what is needed from me, so that I do not need to ask.  
  *How it works:* It is updated by the team's work.
- [ ] **CLI-REV-11** · Should · Later service · **Missing**  
  As a client who reviews and approves, when I take over the site, I want to change my content without harming the design, so that I am independent.  
  *How it works:* My screen shows only what is mine.

## Part 16. Extension and theme maker

*Builds plugins, elements, themes and connections for others, and wants a stable base and fair rules.*

31 stories.

### 16.1 Building extensions

**Look and feel:** From zero to a working element in ten minutes.

- [ ] **EXT-SDK-01** · Must · Studio · **Missing**  
  As an extension maker, when I begin, I want one command that makes a working example with types, tests and docs, so that I learn from real code.  
  *How it works:* It opens in Studiora in development mode.
- [ ] **EXT-SDK-02** · Must · Studio · **Missing**  
  As an extension maker, when I make an element, I want to declare its fields, styles, slots and looks in one typed file, so that it feels like a built-in one.  
  *How it works:* The Inspector controls are made by themselves.
- [ ] **EXT-SDK-03** · Must · Studio · **Missing**  
  As an extension maker, when I write code, I want changes to appear at once without losing state, so that I work in a flow.  
  *How it works:* Errors show the file and line.
- [ ] **EXT-SDK-04** · Must · Studio · **Partly built**  
  As an extension maker, when I extend the app, I want clear points: ribbon groups, panels, commands, elements, fields, hooks, publish targets and themes, so that I know what is possible.  
  *How it works:* Each is documented with a small example.
- [ ] **EXT-SDK-05** · Must · Studio · **Missing**  
  As an extension maker, when I need an ability, I want to ask for it by name, such as network to one address or reading media, so that trust is earned.  
  *How it works:* The user sees it in plain words before installing.
- [ ] **EXT-SDK-06** · Must · Studio · **Missing**  
  As an extension maker, when my plugin runs, I want it to be isolated from the app, other plugins and the system, so that one bad plugin cannot harm the rest.  
  *How it works:* It reaches Studiora only through the published API.
- [ ] **EXT-SDK-07** · Should · Studio · **Missing**  
  As an extension maker, when I run code on the server, I want a safe form such as WebAssembly with time and memory limits, so that I write it once.  
  *How it works:* It works the same on desktop and server.
- [ ] **EXT-SDK-08** · Should · Studio · **Missing**  
  As an extension maker, when I store data, I want my own space with versions and migrations, so that users' data is safe.  
  *How it works:* It is included in backups and removed on request.
- [ ] **EXT-SDK-09** · Should · Studio · **Missing**  
  As an extension maker, when I add a background task, I want to declare schedule and limits, so that work happens reliably.  
  *How it works:* Runs are logged.
- [ ] **EXT-SDK-10** · Should · Studio · **Missing**  
  As an extension maker, when I look like the app, I want shared interface parts, icons and tokens, so that my screens fit in.  
  *How it works:* Dark mode and density work by themselves.
- [ ] **EXT-SDK-11** · Should · Studio · **Missing**  
  As an extension maker, when I translate my plugin, I want simple text files by language, so that I reach more people.  
  *How it works:* Missing texts fall back to English.
- [ ] **EXT-SDK-12** · Must · Studio · **Missing**  
  As an extension maker, when I test, I want tools that start Studiora without a window and compare pictures, so that I release with confidence.  
  *How it works:* They run in the usual build services.
- [ ] **EXT-SDK-13** · Should · Studio · **Missing**  
  As an extension maker, when something is slow, I want a view of time and memory by plugin, so that I can improve it.  
  *How it works:* Users can see it too.
- [ ] **EXT-SDK-14** · Must · Studio · **Missing**  
  As an extension maker, when a new version of Studiora comes, I want stable APIs with notice of 12 months before removal, so that I can plan.  
  *How it works:* A check tool says what will break.
- [ ] **EXT-SDK-15** · Should · Studio · **Missing**  
  As an extension maker, when I connect an outside service, I want a kit for sign-in, webhooks and retries, so that connections are solid.  
  *How it works:* Secrets are kept by the host.
- [ ] **EXT-SDK-16** · Should · Studio · **Missing**  
  As an extension maker, when I sell to experts, I want a command that can be used in the command line and in macros, so that my plugin can be automated.  
  *How it works:* Names follow one pattern.

### 16.2 Making themes and sections

**Look and feel:** A theme is a set of decisions and not a pile of overrides.

- [ ] **EXT-THM-01** · Must · Studio · **Partly built**  
  As an extension maker, when I make a theme, I want tokens, styles, components, sections and page templates in one package, so that users get a full system.  
  *How it works:* A demo site is included.
- [ ] **EXT-THM-02** · Must · Studio · **Missing**  
  As an extension maker, when I design sections, I want to mark slots by role, so that my sections work with everything.  
  *How it works:* They can be exchanged with other sections without losing content.
- [ ] **EXT-THM-03** · Should · Studio · **Missing**  
  As an extension maker, when I check my theme, I want a tool for contrast, sizes, languages, long texts and empty states, so that quality is visible.  
  *How it works:* A report is made for the shop page.
- [ ] **EXT-THM-04** · Should · Studio · **Missing**  
  As an extension maker, when I update a theme, I want users' changes to be respected, so that updates are welcome.  
  *How it works:* They see what changes and can accept by part.
- [ ] **EXT-THM-05** · Should · Studio · **Missing**  
  As an extension maker, when I make a family, I want child themes that share a base, so that care is easy.  
  *How it works:* A fix in the base reaches all.
- [ ] **EXT-THM-06** · Should · Studio · **Missing**  
  As an extension maker, when I offer dividers, lists or icon sets, I want to publish small packs of just those, so that I can contribute without a full theme.  
  *How it works:* They land in the right gallery.

### 16.3 Marketplace

**Look and feel:** Fair, curated and quick to answer.

- [ ] **EXT-MKTPL-01** · Must · Later service · **Missing**  
  As an extension maker, when I publish, I want a clear review with rules and an answer in 5 working days, so that there is no mystery.  
  *How it works:* Automatic checks run before I send.
- [ ] **EXT-MKTPL-02** · Must · Later service · **Missing**  
  As an extension maker, when I set a price, I want free, one-off, yearly or by site, with trial, so that I can plan.  
  *How it works:* The share that I get is shown before.
- [ ] **EXT-MKTPL-03** · Should · Later service · **Missing**  
  As an extension maker, when users need help, I want a question page by product linked to versions, so that I answer once.  
  *How it works:* Good answers stay visible.
- [ ] **EXT-MKTPL-04** · Should · Later service · **Missing**  
  As an extension maker, when I look at my product, I want installs, active use, refunds and errors, so that I know what to improve.  
  *How it works:* Data is grouped and private.
- [ ] **EXT-MKTPL-05** · Must · Later service · **Missing**  
  As an extension maker, when a hole is found in my plugin, I want a private channel and a way to warn users, so that harm is limited.  
  *How it works:* The plugin can be paused from afar.
- [ ] **EXT-MKTPL-06** · Should · Later service · **Missing**  
  As an extension maker, when someone copies my work, I want a clear way to complain, so that the place stays fair.  
  *How it works:* It is checked by a person.
- [ ] **EXT-MKTPL-07** · Should · Later service · **Missing**  
  As an extension maker, when I stop, I want to pass my product to someone or mark it as ended, so that nobody is left alone.  
  *How it works:* Users are told and can export.
- [ ] **EXT-MKTPL-08** · Should · Later service · **Missing**  
  As an extension maker, when companies want their own shop, I want a private catalogue, so that internal parts spread easily.  
  *How it works:* It works on their own server.
- [ ] **EXT-MKTPL-09** · Should · Later service · **Missing**  
  As an extension maker, when users choose, I want to see permissions, size, effect on speed, last update and compatibility before installing, so that honest work wins.  
  *How it works:* The numbers are measured by Studiora.

## Part 17. Translator

*Works on several languages and needs context, consistency and no layout work.*

16 stories.

### 17.1 Translating sites

**Look and feel:** Source and target side by side, with the real page always in view.

- [ ] **TRN-LOC-01** · Must · Every adapter · **Partly built**  
  As a translator, when I start, I want a list of what is missing, changed or done by language, so that I can plan my day.  
  *How it works:* I see the number of words.
- [ ] **TRN-LOC-02** · Must · Every adapter · **Planned**  
  As a translator, when I translate, I want source left, target right, and the page below, so that I know the context.  
  *How it works:* The sentence I work on is marked on the page.
- [ ] **TRN-LOC-03** · Must · Every adapter · **Planned**  
  As a translator, when the source changes, I want to see exactly what changed, so that I do not read it all again.  
  *How it works:* Only those sentences are marked as to be checked.
- [ ] **TRN-LOC-04** · Should · Every adapter · **Planned**  
  As a translator, when words come back, I want a glossary with fixed terms and forbidden ones, so that language stays consistent.  
  *How it works:* A warning shows when I deviate.
- [ ] **TRN-LOC-05** · Should · Every adapter · **Planned**  
  As a translator, when I have translated it before, I want suggestions from earlier work, so that I save effort.  
  *How it works:* I accept with one key.
- [ ] **TRN-LOC-06** · Should · Every adapter · **Planned**  
  As a translator, when a first draft helps, I want machine translation that is clearly marked, so that speed does not cost quality.  
  *How it works:* It never goes live without a yes from a person.
- [ ] **TRN-LOC-07** · Must · Every adapter · **Planned**  
  As a translator, when I send files to an agency, I want export and import as XLIFF or CSV, so that usual tools work.  
  *How it works:* Structure and codes are protected.
- [ ] **TRN-LOC-08** · Must · Every adapter · **Planned**  
  As a translator, when my text is longer, I want a warning when it does not fit on the page, so that I can shorten in time.  
  *How it works:* I see it at phone size too.
- [ ] **TRN-LOC-09** · Must · Every adapter · **Partly built**  
  As a translator, when I translate addresses, titles and picture descriptions, I want these in the same list, so that the site is complete in each language.  
  *How it works:* Language links are made by themselves.
- [ ] **TRN-LOC-10** · Should · Every adapter · **Planned**  
  As a translator, when I translate pictures with text, I want to give another file by language, so that no foreign words remain.  
  *How it works:* Missing ones are listed.
- [ ] **TRN-LOC-11** · Should · Every adapter · **Planned**  
  As a translator, when plural and gender differ, I want forms by language, so that sentences are right.  
  *How it works:* Examples show each form.
- [ ] **TRN-LOC-12** · Should · Every adapter · **Planned**  
  As a translator, when I work from right to left, I want the page to be mirrored correctly, so that Arabic and Hebrew look natural.  
  *How it works:* Numbers and names keep their direction.
- [ ] **TRN-LOC-13** · Should · Every adapter · **Planned**  
  As a translator, when a page does not exist in a language, I want rules for fallback, hiding or a note, so that visitors are not confused.  
  *How it works:* The owner sets it and I see it.
- [ ] **TRN-LOC-14** · Should · Every adapter · **Partly built**  
  As a translator, when I publish a language, I want to release it separately or all together, so that languages can grow step by step.  
  *How it works:* A check lists what is open.
- [ ] **TRN-LOC-15** · Should · Every adapter · **Planned**  
  As a translator, when the market differs, I want texts, prices, pictures or sections only for one language or country, so that local does not count as missing.  
  *How it works:* They are marked as deliberate.
- [ ] **TRN-LOC-16** · Should · Every adapter · **Planned**  
  As a translator, when I translate Studiora itself, I want a public place for interface texts with pictures, so that the app speaks more languages.  
  *How it works:* My name can be listed.

## Part 18. Support agent

*Helps owners of all levels, without wanting to see more of their data than needed.*

10 stories.

### 18.1 Helping people

**Look and feel:** Facts first, so that the person does not have to tell the story twice.

- [ ] **SUP-HLP-01** · Must · Later service · **Missing**  
  As a support agent, when a request arrives, I want version, system, site state and recent errors with it, so that I can start right away.  
  *How it works:* The user sees and agrees to what is sent.
- [ ] **SUP-HLP-02** · Must · Later service · **Missing**  
  As a support agent, when I need to look inside, I want access for a set time that the owner allows, so that help is safe.  
  *How it works:* A bar shows that I am there, and all is logged.
- [ ] **SUP-HLP-03** · Should · Later service · **Missing**  
  As a support agent, when I guide someone, I want to mark the place on their screen, so that they learn it.  
  *How it works:* They click and I do not.
- [ ] **SUP-HLP-04** · Should · Later service · **Missing**  
  As a support agent, when a problem is known, I want similar cases and fixes suggested, so that answers are the same.  
  *How it works:* I can link the case to a bug.
- [ ] **SUP-HLP-05** · Should · Later service · **Missing**  
  As a support agent, when a page is broken, I want to make a copy for testing without personal data, so that I find the cause without risk.  
  *How it works:* The copy is deleted after 14 days.
- [ ] **SUP-HLP-06** · Should · Later service · **Missing**  
  As a support agent, when many report the same, I want a notice that groups them, so that we speak before they ask.  
  *How it works:* A status page text is proposed.
- [ ] **SUP-HLP-07** · Should · Later service · **Missing**  
  As a support agent, when I write help pages, I want pictures that are renewed with each version, so that help matches the app.  
  *How it works:* Old ones are marked.
- [ ] **SUP-HLP-08** · Should · Later service · **Missing**  
  As a support agent, when an owner is locked out, I want a careful way to check who they are, so that thieves do not get in through us.  
  *How it works:* Two steps and a waiting time for risky cases.
- [ ] **SUP-HLP-09** · Should · Later service · **Missing**  
  As a support agent, when a case is closed, I want one question on how it went, so that we get better.  
  *How it works:* Bad answers come back to a person.
- [ ] **SUP-HLP-10** · Should · Later service · **Missing**  
  As a support agent, when a message is in another language, I want translation in both directions with the original kept, so that I can help more people.  
  *How it works:* The person knows that it was translated.

## Part 19. Studiora business owner

*Pays for the development and has to make the product trusted, sustainable and loved.*

16 stories.

### 19.1 Licences, plans and business

**Look and feel:** Generous to start with, clear to pay for, easy to leave.

- [ ] **OWN-BIZ-01** · Must · Later service · **Missing**  
  As the owner of the Studiora product, when I sell Studiora, I want a free desktop edition, paid plans and a self-hosted licence, so that people understand the offer.  
  *How it works:* Limits are by clear things such as sites and seats.
- [ ] **OWN-BIZ-02** · Must · Later service · **Missing**  
  As the owner of the Studiora product, when a licence is checked, I want it to work offline for at least 30 days, so that honest people are never punished.  
  *How it works:* If the check fails, editing goes on and only online services stop.
- [ ] **OWN-BIZ-03** · Must · Later service · **Missing**  
  As the owner of the Studiora product, when people pay, I want cards, invoices and mobile money in local currencies, so that I can sell worldwide.  
  *How it works:* Tax is handled by country.
- [ ] **OWN-BIZ-04** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when schools and charities ask, I want a discount with a light check, so that we help and stay fair.  
  *How it works:* It is renewed once a year.
- [ ] **OWN-BIZ-05** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when an agency buys, I want seats and sites that can be moved, so that administration is small.  
  *How it works:* One bill covers all.
- [ ] **OWN-BIZ-06** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when I decide what to build, I want use figures that are opt-in, grouped and documented, so that I learn without spying.  
  *How it works:* The list of what is collected can be seen in the app.
- [ ] **OWN-BIZ-07** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when I try new features, I want switches by group and share of users, so that we learn with small risk.  
  *How it works:* Each has an end date.
- [ ] **OWN-BIZ-08** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when users have ideas, I want a public board with votes, states and answers, so that people feel heard.  
  *How it works:* A feature links to its release.
- [ ] **OWN-BIZ-09** · Must · Later service · **Missing**  
  As the owner of the Studiora product, when I release, I want notes in human language with pictures, so that progress is visible.  
  *How it works:* They show up in the app once and quietly.
- [ ] **OWN-BIZ-10** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when someone starts, I want to know where people stop in the first hour, so that we fix the right step.  
  *How it works:* It is measured by step and without content.
- [ ] **OWN-BIZ-11** · Must · Later service · **Missing**  
  As the owner of the Studiora product, when the brand appears, I want one name, logo, voice and icon set everywhere, so that we look serious.  
  *How it works:* The app icon is correct on all five systems.
- [ ] **OWN-BIZ-12** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when the company ended one day, I want a promise that sites and the app go on working, so that people dare to commit.  
  *How it works:* Source access in escrow and export are written in the terms.
- [ ] **OWN-BIZ-13** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when partners host for me, I want a programme with rules and quality checks, so that local help exists.  
  *How it works:* A partner page shows them by country.
- [ ] **OWN-BIZ-14** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when I look at costs, I want cost by site for space, traffic and mail, so that prices stay healthy.  
  *How it works:* Heavy use is told to the owner first.
- [ ] **OWN-BIZ-15** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when the AI features cost money, I want a clear allowance, a price and the option to use one's own key or a local model, so that AI helps and is not a trap.  
  *How it works:* All core work can be done without AI.
- [ ] **OWN-BIZ-16** · Should · Later service · **Missing**  
  As the owner of the Studiora product, when we teach, I want a certificate with lessons and a practical test, so that experts spread the word.  
  *How it works:* It is made inside Studiora.

## Part 20. Studiora core engineer

*Builds the product itself with Go and Wails 3. These stories protect everybody else's.*

31 stories.

### 20.1 Architecture with Wails 3

**Look and feel:** One engine in Go, one interface, thin platform edges.

- [ ] **ENG-ARC-01** · Must · App · **Built**  
  As an engineer on the Studiora team, when I build for all targets, I want the core in Go without any window code, so that one fix reaches every target.  
  *How it works:* Desktop, server and mobile are thin shells around the same services, chosen by build tag.
- [ ] **ENG-ARC-02** · Must · App · **Built**  
  As an engineer on the Studiora team, when I call the backend, I want typed bindings for every service, so that mistakes show before users meet them.  
  *How it works:* The build fails if interface and backend differ.
- [ ] **ENG-ARC-03** · Must · App · **Built**  
  As an engineer on the Studiora team, when I build server mode, I want windows, dialogs, menus and tray behind an interface, so that nothing breaks in the browser.  
  *How it works:* In server mode these calls have browser versions, such as a folder chooser in place of a typed path.
- [ ] **ENG-ARC-04** · Must · App · **Planned**  
  As an engineer on the Studiora team, when Studio is hosted for several people one day, I want user, project and role passed with each call, so that two people never see each other's data.  
  *How it works:* Until that exists, the server refuses to listen beyond this computer.
- [ ] **ENG-ARC-05** · Must · App · **Built**  
  As an engineer on the Studiora team, when the canvas shows a page, I want it to run in a sandboxed frame with no script and no way to the Go methods, so that a template or embed cannot take over the computer.  
  *How it works:* The content policy forbids script, outside embeds are placeholders, and a test proves that a hostile page inside cannot call anything.
- [ ] **ENG-ARC-06** · Must · App · **Built**  
  As an engineer on the Studiora team, when a frame or another website tries to call a Go method, I want the call to be refused and logged, so that we do not depend on a fix from outside.  
  *How it works:* Origin and host are checked on every call, because Wails 3.0 does not block child frames by itself.
- [ ] **ENG-ARC-07** · Must · App · **Planned**  
  As an engineer on the Studiora team, when mobile is built, I want a smaller scope of view, text, pictures, messages and publish, so that a moving base does not delay desktop.  
  *How it works:* It is marked as beta while Wails calls mobile support experimental.
- [ ] **ENG-ARC-08** · Must · App · **Partly built**  
  As an engineer on the Studiora team, when I handle platform gaps, I want one list of what each system can do, so that users never press dead buttons.  
  *How it works:* The interface asks it and hides or replaces what is missing.
- [ ] **ENG-ARC-09** · Should · App · **Missing**  
  As an engineer on the Studiora team, when Wails changes, I want a thin layer between it and our code, so that we choose when to move.  
  *How it works:* The version is fixed and updates go through a test matrix.
- [ ] **ENG-ARC-10** · Should · App · **Partly built**  
  As an engineer on the Studiora team, when I ship for Linux, I want packages for the WebKitGTK 6 base and a plan for older systems, so that Linux users are not second class.  
  *How it works:* Distributions and minimum versions are written down and tested.
- [ ] **ENG-ARC-11** · Must · App · **Partly built**  
  As an engineer on the Studiora team, when web views differ by system, I want tests of the editor on WebView2, WKWebView and WebKitGTK, so that the canvas is the same everywhere.  
  *How it works:* Known differences are listed with the workaround.

### 20.2 Document model and data

**Look and feel:** The page is data with rules, and HTML is one of its outputs.

- [ ] **ENG-MOD-01** · Must · Studio · **Partly built**  
  As an engineer on the Studiora team, when I store a page, I want a versioned tree of typed nodes, so that old sites open in ten years.  
  *How it works:* Each version has a tested migration, and unknown nodes are kept.
- [ ] **ENG-MOD-02** · Must · Studio · **Missing**  
  As an engineer on the Studiora team, when something is edited, I want each change as a small reversible operation, so that one mechanism is tested once.  
  *How it works:* Undo, history, sync and live editing use the same operations.
- [ ] **ENG-MOD-03** · Must · Studio · **Missing**  
  As an engineer on the Studiora team, when two people edit offline, I want changes that merge by rule, so that work is not lost.  
  *How it works:* Text merges by character and layout by property, with clear conflicts.
- [ ] **ENG-MOD-04** · Must · Studio · **Built**  
  As an engineer on the Studiora team, when I render a page, I want the same input to give the same output on all systems, so that preview and live never differ.  
  *How it works:* Builds are compared byte by byte in tests.
- [ ] **ENG-MOD-05** · Must · Studio · **Partly built**  
  As an engineer on the Studiora team, when I write to disk, I want safe writes with a journal, so that power cuts are harmless.  
  *How it works:* Pulling the plug 1,000 times in tests damages nothing.
- [ ] **ENG-MOD-06** · Should · Studio · **Missing**  
  As an engineer on the Studiora team, when the site is large, I want to build only what changed, so that publishing feels instant.  
  *How it works:* 1,000 pages are built in under 10 seconds and one page in under 200 ms.
- [ ] **ENG-MOD-07** · Must · Studio · **Partly built**  
  As an engineer on the Studiora team, when a file is opened from outside, I want it to be checked before use, so that a shared project is not a weapon.  
  *How it works:* Limits on size, depth and links are tested with broken files.
- [ ] **ENG-MOD-08** · Should · Studio · **Missing**  
  As an engineer on the Studiora team, when I search, I want one built-in index for projects, commands and content, so that no outside service is needed.  
  *How it works:* It handles accents, French and Arabic.

### 20.3 Quality, build and release

**Look and feel:** Boring releases, exciting features.

- [ ] **ENG-QLT-01** · Must · Studio · **Partly built**  
  As an engineer on the Studiora team, when I push code, I want tests for all systems in under 15 minutes, so that main is always fit to release.  
  *How it works:* Core, interface, pictures, access and speed are covered.
- [ ] **ENG-QLT-02** · Must · Studio · **Missing**  
  As an engineer on the Studiora team, when speed gets worse, I want the build to fail, so that slowness never creeps in.  
  *How it works:* Budgets exist for start, typing, dragging, memory and output size.
- [ ] **ENG-QLT-03** · Must · Studio · **Partly built**  
  As an engineer on the Studiora team, when I release, I want signed installers for Windows, macOS and Linux, so that systems do not warn users.  
  *How it works:* Formats are EXE or MSIX, DMG, AppImage, DEB and RPM, made by one command.
- [ ] **ENG-QLT-04** · Must · Studio · **Missing**  
  As an engineer on the Studiora team, when the app crashes, I want a report that the user may send, so that we fix the worst first.  
  *How it works:* It holds no content, and crashes are grouped by cause.
- [ ] **ENG-QLT-05** · Should · Studio · **Missing**  
  As an engineer on the Studiora team, when I change the interface, I want a catalogue of all parts in all states, so that details do not break.  
  *How it works:* Light, dark, dense, large and right-to-left are compared as pictures.
- [ ] **ENG-QLT-06** · Should · Studio · **Built**  
  As an engineer on the Studiora team, when a feature is risky, I want it behind a switch, so that we can react in minutes.  
  *How it works:* It can be turned off without a release.
- [ ] **ENG-QLT-07** · Must · Studio · **Partly built**  
  As an engineer on the Studiora team, when I add a library, I want a check of licence, holes, size and care, so that we know what we ship.  
  *How it works:* A list of parts is made per release.
- [ ] **ENG-QLT-08** · Should · Studio · **Missing**  
  As an engineer on the Studiora team, when I write docs, I want examples that are run as tests, so that docs are never wrong.  
  *How it works:* A change in the API breaks the docs build.
- [ ] **ENG-QLT-09** · Should · Studio · **Missing**  
  As an engineer on the Studiora team, when a tester finds a bug, I want to replay the steps from a file of operations, so that we fix what we can see.  
  *How it works:* The file can be cleaned of content.
- [ ] **ENG-QLT-10** · Must · Studio · **Missing**  
  As an engineer on the Studiora team, when a release goes out, I want it to reach 5%, 25% and then all, so that a bad build hits few.  
  *How it works:* It stops by itself if crashes rise.
- [ ] **ENG-QLT-11** · Should · Studio · **Missing**  
  As an engineer on the Studiora team, when something slow happens, I want measures around the main actions, so that we work with facts.  
  *How it works:* They can be turned on in the app and saved as a file.
- [ ] **ENG-QLT-12** · Must · Studio · **Partly built**  
  As an engineer on the Studiora team, when we say 'done', I want one list: story met, keyboard, screen reader, dark mode, French text, offline, docs and tests, so that quality does not depend on the day.  
  *How it works:* It is part of each change.

## Part 21. Combined roles

*Most real failures happen between two people. These stories are only done when every role named has tested its side.*

117 stories.

### 21.1 Developer + Designer

**Look and feel:** Handover disappears because both work in the same file.

- [ ] **MIX-DVDS-01** · Must · Studio · **Missing**  
  As a developer and a designer on one project, when we start a project, we want to agree on tokens, breakpoints and the spacing scale in one screen before any page exists, so that we do not argue about 14 or 16 pixels later.  
  *How it works:* The screen ends with a short summary that both confirm.
- [ ] **MIX-DVDS-02** · Must · Studio · **Missing**  
  As a developer and a designer on one project, when the designer changes a token while the developer builds, we want both to see it at once, so that nobody works with old values.  
  *How it works:* The developer gets a quiet note with the names of affected components.
- [ ] **MIX-DVDS-03** · Should · Studio · **Missing**  
  As a developer and a designer on one project, when a design cannot be built as drawn, we want to discuss it on the element itself with a proposed alternative, so that the decision is made by looking.  
  *How it works:* Both versions can be flicked through.
- [ ] **MIX-DVDS-04** · Should · Studio · **Missing**  
  As a developer and a designer on one project, when the designer hands over a section, we want it marked as Ready to build with notes for each state, so that questions come before the work.  
  *How it works:* The developer sees missing states such as empty, error and long text.
- [ ] **MIX-DVDS-05** · Should · Studio · **Missing**  
  As a developer and a designer on one project, when the developer writes a coded component, we want the designer to style it with tokens and variants, so that neither waits for the other.  
  *How it works:* Code defines the limits and the Inspector shows the choices.
- [ ] **MIX-DVDS-06** · Should · Studio · **Missing**  
  As a developer and a designer on one project, when we review quality, we want a list of differences between design and page, so that the last 10% gets done.  
  *How it works:* Each is accepted, fixed or turned into a task.
- [ ] **MIX-DVDS-07** · Should · Studio · **Missing**  
  As a developer and a designer on one project, when we add a new divider or list style, we want it named, previewed and placed in the gallery for the team, so that the library grows with taste.  
  *How it works:* The designer approves it before it appears.
- [ ] **MIX-DVDS-08** · Should · Studio · **Missing**  
  As a developer and a designer on one project, when we both edit one page, we want to lock a section for a while, so that we do not undo each other.  
  *How it works:* The other sees who has it and can ask for it.

### 21.2 Developer + Average Joe

**Look and feel:** The expert builds it, the owner runs it, and neither calls the other at night.

- [ ] **MIX-DVJO-01** · Must · Studio · **Missing**  
  As a developer and the site owner, when the site is handed over, we want the owner to see only texts, pictures, hours, prices and news, so that the design cannot be broken.  
  *How it works:* The developer picks what can be edited and tests it with View as owner.
- [ ] **MIX-DVJO-02** · Must · Studio · **Missing**  
  As a developer and the site owner, when the owner types a text that is far too long, we want the layout to cope and a kind hint to appear, so that the page stays tidy.  
  *How it works:* The developer sets limits and tests with long sample texts.
- [ ] **MIX-DVJO-03** · Should · Studio · **Missing**  
  As a developer and the site owner, when the owner asks for a change, we want to mark the place and write one sentence, so that no time is spent asking which page.  
  *How it works:* The developer gets it as a task with picture, page and device.
- [ ] **MIX-DVJO-04** · Should · Studio · **Missing**  
  As a developer and the site owner, when the developer repairs something on the live site, we want to work on a copy while the owner keeps posting news, so that nobody has to stop working.  
  *How it works:* New content is carried over when the copy goes live.
- [ ] **MIX-DVJO-05** · Should · Studio · **Missing**  
  As a developer and the site owner, when the owner wants a new page, we want a choice of approved page patterns, so that the owner is free and the site stays consistent.  
  *How it works:* The developer gets a note and can polish it later.
- [ ] **MIX-DVJO-06** · Should · Studio · **Missing**  
  As a developer and the site owner, when the developer ends the contract, we want the owner to keep everything, with a plain summary of how the site is set up, so that the owner is never a hostage.  
  *How it works:* It lists accounts, costs, renewal dates and who to call.
- [ ] **MIX-DVJO-07** · Should · Studio · **Missing**  
  As a developer and the site owner, when the owner switches Simple mode off, we want a warning about what can break and a saved version, so that curiosity does no harm.  
  *How it works:* The developer sees that it happened.

### 21.3 Developer + Editor

**Look and feel:** Structure from one side, words from the other.

- [ ] **MIX-DVED-01** · Must · CMS runs it · **Missing**  
  As a developer and an editor, when we create a content type, we want to build the form together with a real article as the test, so that the form fits the daily work.  
  *How it works:* Field names and help texts are written by the editor.
- [ ] **MIX-DVED-02** · Must · CMS runs it · **Partly built**  
  As a developer and an editor, when the template is designed, we want to test it with the longest, shortest and strangest entries, so that nothing breaks on the day.  
  *How it works:* A button picks these from real content.
- [ ] **MIX-DVED-03** · Should · CMS runs it · **Missing**  
  As a developer and an editor, when the editor needs a new block, we want to ask for it from the block menu with an example, so that the right blocks get built.  
  *How it works:* The developer sees how often it was asked for.
- [ ] **MIX-DVED-04** · Should · CMS runs it · **Missing**  
  As a developer and an editor, when a field is renamed, we want the editor to be told before it happens, so that nobody is surprised on Monday.  
  *How it works:* The note shows old and new with the date.
- [ ] **MIX-DVED-05** · Should · CMS runs it · **Missing**  
  As a developer and an editor, when an import of old content is planned, we want the developer to match fields and the editor to check a sample of 20, so that errors are found while they are cheap.  
  *How it works:* The import runs only after the editor's yes.
- [ ] **MIX-DVED-06** · Should · CMS runs it · **Missing**  
  As a developer and an editor, when the editor pastes strange formatting, we want it cleaned by rules that the developer set, so that content stays clean without blame.  
  *How it works:* The editor sees what was removed and can undo it.

### 21.4 Designer + Editor

**Look and feel:** The page looks designed even on the 200th article.

- [ ] **MIX-DSED-01** · Should · Studio · **Missing**  
  As a designer and an editor, when we plan article layouts, we want a set of 5 to 8 block styles with good and bad examples, so that writers choose well.  
  *How it works:* Examples are visible in the writing screen.
- [ ] **MIX-DSED-02** · Should · Studio · **Missing**  
  As a designer and an editor, when the editor picks a picture, we want to see the crops that the design will use, so that heads are not cut off.  
  *How it works:* The focal point can be moved at once.
- [ ] **MIX-DSED-03** · Should · Studio · **Missing**  
  As a designer and an editor, when an article needs more than a standard layout, we want a Feature version that the designer unlocks for that piece, so that special stories get special pages.  
  *How it works:* It expires or becomes a new template.
- [ ] **MIX-DSED-04** · Should · Studio · **Missing**  
  As a designer and an editor, when the headline is long, we want a hint on how it breaks at each size, so that both words and look are good.  
  *How it works:* The editor can add a short title for cards.
- [ ] **MIX-DSED-05** · Should · Studio · **Missing**  
  As a designer and an editor, when the designer changes article styles, we want to check the 20 most read articles in one view, so that old pieces are not spoiled.  
  *How it works:* The editor approves the result.

### 21.5 Designer + Developer + Average Joe

**Look and feel:** The client is in the room, even when far away.

- [ ] **MIX-DSDVJO-01** · Must · Studio · **Missing**  
  As a designer, a developer and the site owner, when we agree on a direction, we want the owner to choose between real pages with their own name, photos and prices, so that the decision is about the real thing.  
  *How it works:* Colours, type and layout can be mixed and the choice is recorded.
- [ ] **MIX-DSDVJO-02** · Should · Studio · **Missing**  
  As a designer, a developer and the site owner, when a call is running, we want to look at the same page with one person leading, so that nobody says 'scroll down a bit'.  
  *How it works:* The others follow the view and can point.
- [ ] **MIX-DSDVJO-03** · Should · Studio · **Missing**  
  As a designer, a developer and the site owner, when the owner says 'make it pop', we want to turn the wish into two or three visible versions, so that feeling becomes a decision.  
  *How it works:* Each is named by what changed, such as larger title.
- [ ] **MIX-DSDVJO-04** · Should · Studio · **Missing**  
  As a designer, a developer and the site owner, when the launch date is near, we want one list with what is missing, by person, so that the date holds.  
  *How it works:* The owner sees only their tasks in plain words.
- [ ] **MIX-DSDVJO-05** · Must · Studio · **Missing**  
  As a designer, a developer and the site owner, when we launch, we want a common check: texts, rights, speed, access, forms, payment, redirects, so that we launch without fear.  
  *How it works:* Each point has an owner and a tick with time.

### 21.6 Editor + Reviewer + Administrator

**Look and feel:** The right text goes live once, after the right eyes.

- [ ] **MIX-EDRV-01** · Must · CMS runs it · **Missing**  
  As an editor, a reviewer and an administrator, when an article needs approval, we want to move it through the steps with one action each, so that texts do not get lost.  
  *How it works:* Everyone sees where it is and since when.
- [ ] **MIX-EDRV-02** · Should · CMS runs it · **Missing**  
  As an editor, a reviewer and an administrator, when the reviewer is away, we want the administrator to name a stand-in for a period, so that work does not stop.  
  *How it works:* Open items move and come back.
- [ ] **MIX-EDRV-03** · Should · CMS runs it · **Missing**  
  As an editor, a reviewer and an administrator, when a published text is wrong, we want to pull it back, fix it and publish again with a correction note, so that we are quick and honest.  
  *How it works:* The log keeps all three steps.
- [ ] **MIX-EDRV-04** · Should · CMS runs it · **Missing**  
  As an editor, a reviewer and an administrator, when sensitive content is planned, we want only named people to see the draft, the preview and the files, so that there are no leaks.  
  *How it works:* The preview link is personal and ends.
- [ ] **MIX-EDRV-05** · Should · CMS runs it · **Missing**  
  As an editor, a reviewer and an administrator, when the rules change, we want texts in review to finish by the old rules, so that nobody starts again in the middle.  
  *How it works:* A note shows which rule applies.

### 21.7 Marketer + Designer

**Look and feel:** Fast tests that still look like the brand.

- [ ] **MIX-MKDS-01** · Should · CMS runs it · **Missing**  
  As a marketer and a designer, when we run a test, we want versions made from approved styles only, so that speed does not cost quality.  
  *How it works:* The designer sees them before the start.
- [ ] **MIX-MKDS-02** · Should · CMS runs it · **Missing**  
  As a marketer and a designer, when a campaign begins, we want one set of pictures in all sizes from one source, so that there are no five different headlines.  
  *How it works:* Text is edited once for all formats.
- [ ] **MIX-MKDS-03** · Should · CMS runs it · **Missing**  
  As a marketer and a designer, when the test ends, we want the winner to become the normal section with one click, so that we learn as a team.  
  *How it works:* The result and reason are stored with it.
- [ ] **MIX-MKDS-04** · Should · CMS runs it · **Missing**  
  As a marketer and a designer, when banners fill the page, we want a limit agreed by both, so that the page stays inviting.  
  *How it works:* A new one cannot be added above the limit without removing one.

### 21.8 Marketer + Developer

**Look and feel:** Independence for one, a clean site for the other.

- [ ] **MIX-MKDV-01** · Must · CMS runs it · **Missing**  
  As a marketer and a developer, when an outside script is needed, we want the marketer to ask for it, with purpose and end date, and the developer to approve, so that no one finds 14 forgotten trackers.  
  *How it works:* The effect on speed is measured before and after.
- [ ] **MIX-MKDV-02** · Should · CMS runs it · **Missing**  
  As a marketer and a developer, when an event must be measured, we want to point at the element and name it, so that measuring survives a redesign.  
  *How it works:* The developer sees the list in code as well.
- [ ] **MIX-MKDV-03** · Should · CMS runs it · **Missing**  
  As a marketer and a developer, when a landing page is urgent, we want the marketer to build it from safe parts without waiting, so that nobody is the bottleneck.  
  *How it works:* Checks run before publishing.
- [ ] **MIX-MKDV-04** · Should · CMS runs it · **Missing**  
  As a marketer and a developer, when addresses change in a rebuild, we want a shared table of old and new with visits by address, so that rankings are kept.  
  *How it works:* Missing redirects are sorted by traffic.

### 21.9 Shop owner + Shopper

**Look and feel:** One sale, two people, no doubt on either side.

- [ ] **MIX-SHBY-01** · Must · CMS runs it · **Missing**  
  As the shop owner and the shopper, when the last item is in two carts, we want the first paid order to get it, so that no one pays for what does not exist.  
  *How it works:* The other is told before paying, with an alternative.
- [ ] **MIX-SHBY-02** · Must · CMS runs it · **Missing**  
  As the shop owner and the shopper, when a mobile money payment is slow, we want both to see the same state: waiting, paid or failed, so that nobody pays twice.  
  *How it works:* The order is never shown as lost while the provider is still checking.
- [ ] **MIX-SHBY-03** · Should · CMS runs it · **Missing**  
  As the shop owner and the shopper, when delivery is late, we want the owner to tell all affected buyers in one step, so that trust survives a delay.  
  *How it works:* Each gets the new date and a choice to cancel.
- [ ] **MIX-SHBY-04** · Should · CMS runs it · **Missing**  
  As the shop owner and the shopper, when the shopper asks about a product, we want the question to reach the owner with product and link, so that the next person need not ask.  
  *How it works:* Good answers can be shown on the page.
- [ ] **MIX-SHBY-05** · Should · CMS runs it · **Missing**  
  As the shop owner and the shopper, when goods come back, we want the steps to be visible to both, so that there is no chasing.  
  *How it works:* Received, checked and refunded each send a short note.
- [ ] **MIX-SHBY-06** · Should · CMS runs it · **Missing**  
  As the shop owner and the shopper, when prices change while someone shops, we want the price in the cart to be kept for 30 minutes, so that both feel treated fairly.  
  *How it works:* After that the change is shown before paying.

### 21.10 Shop owner + Developer + Operator

**Look and feel:** Busy days are planned days.

- [ ] **MIX-SHDV-01** · Should · CMS runs it · **Missing**  
  As a shop owner, a developer and an operator, when a big sale is coming, we want a rehearsal with test orders and expected traffic, so that we fix it before the day.  
  *How it works:* A report names the first thing that would fail.
- [ ] **MIX-SHDV-02** · Must · CMS runs it · **Missing**  
  As a shop owner, a developer and an operator, when payment settings change, we want test mode and live mode to be impossible to confuse, so that no real order is lost.  
  *How it works:* Test pages carry a clear band and test orders are kept apart.
- [ ] **MIX-SHDV-03** · Should · CMS runs it · **Missing**  
  As a shop owner, a developer and an operator, when something fails on a busy day, we want a switch that puts the shop in a light mode, so that sales continue.  
  *How it works:* Extras pause while product, cart and payment go on.
- [ ] **MIX-SHDV-04** · Should · CMS runs it · **Missing**  
  As a shop owner, a developer and an operator, when the books are closed, we want orders, payments and stock to agree, so that the accountant gets a clean file.  
  *How it works:* Differences are listed with their cause.

### 21.11 Visitor + Editor

**Look and feel:** The reader is part of the team.

- [ ] **MIX-VIED-01** · Should · CMS runs it · **Missing**  
  As a visitor and an editor, when a reader finds a mistake, we want to mark the words and send it without an account, so that texts get better.  
  *How it works:* The editor sees it at the spot and can fix it in one step.
- [ ] **MIX-VIED-02** · Should · CMS runs it · **Missing**  
  As a visitor and an editor, when a page is not helpful, we want to say so with one tap and a few words, so that work goes where readers need it.  
  *How it works:* The editor sees pages with many such answers first.
- [ ] **MIX-VIED-03** · Should · CMS runs it · **Missing**  
  As a visitor and an editor, when search finds nothing, we want the words to be noted for the editor, so that missing content is written.  
  *How it works:* A list shows common searches without result.
- [ ] **MIX-VIED-04** · Should · CMS runs it · **Missing**  
  As a visitor and an editor, when a page is old, we want the reader to see its age and the editor to get a reminder, so that old advice does not mislead.  
  *How it works:* The age shown can be set by content type.

### 21.12 Person with access needs + Designer + Developer

**Look and feel:** Access is designed in, then proven by people who depend on it.

- [ ] **MIX-ACDS-01** · Must · Every adapter · **Missing**  
  As a person with access needs, a designer and a developer, when a prefab section is made, we want it tested by keyboard and screen reader before it enters the library, so that every site built from it starts well.  
  *How it works:* The result and the tester are on record.
- [ ] **MIX-ACDS-02** · Should · Every adapter · **Missing**  
  As a person with access needs, a designer and a developer, when a visitor meets a barrier, we want a short form that works with any aid, so that it can be repeated and fixed.  
  *How it works:* The report holds page, element and aid.
- [ ] **MIX-ACDS-03** · Should · Every adapter · **Missing**  
  As a person with access needs, a designer and a developer, when the brand colour fails on white, we want to find a version for text that still feels like the brand, so that beauty and reading both win.  
  *How it works:* Both colours live in the tokens with their use.
- [ ] **MIX-ACDS-04** · Should · Every adapter · **Missing**  
  As a person with access needs, a designer and a developer, when a new pattern is tried, we want to test it with real people and keep the notes with the component, so that lessons are not lost.  
  *How it works:* Notes are visible to all who use it.
- [ ] **MIX-ACDS-05** · Should · Every adapter · **Missing**  
  As a person with access needs, a designer and a developer, when the checks are all green, we want a reminder of what only a person can judge, so that we do not stop at the score.  
  *How it works:* A list of 10 short tests is offered.

### 21.13 Administrator + Operator

**Look and feel:** People matters on one side, machines on the other, and a clear line between.

- [ ] **MIX-ADOP-01** · Must · Later service · **Missing**  
  As an administrator and an operator, when a person leaves in a hurry, we want one action that ends sessions, keys, tokens and sync on all devices, so that the door is really closed.  
  *How it works:* The operator sees the confirmation in the log.
- [ ] **MIX-ADOP-02** · Should · Later service · **Missing**  
  As an administrator and an operator, when we must restore, we want the administrator to choose what and the operator to run it, so that nobody decides alone.  
  *How it works:* A preview shows what would be lost since then.
- [ ] **MIX-ADOP-03** · Should · Later service · **Missing**  
  As an administrator and an operator, when an update is due, we want the administrator to set a time window and the operator to run it, so that nobody is surprised.  
  *How it works:* Editors are told and see the state.
- [ ] **MIX-ADOP-04** · Must · Later service · **Missing**  
  As an administrator and an operator, when an attack is suspected, we want an emergency mode that freezes changes and keeps the public site running, so that we win time.  
  *How it works:* The log and a copy are saved for later study.
- [ ] **MIX-ADOP-05** · Should · Later service · **Missing**  
  As an administrator and an operator, when rules require proof, we want one report with roles, sign-in rules, backups, updates and open points, so that the audit takes hours and not weeks.  
  *How it works:* It is made from real data.
- [ ] **MIX-ADOP-06** · Should · Later service · **Missing**  
  As an administrator and an operator, when the site moves to another server, we want a plan with steps for both and a test address, so that moving is dull.  
  *How it works:* The switch happens only when both agree.

### 21.14 Agency + Client

**Look and feel:** Clear scope, clear state, few meetings.

- [ ] **MIX-AGCL-01** · Must · Later service · **Missing**  
  As an agency and its client, when the project starts, we want to agree on pages, rounds of changes and dates in the tool, so that both know what was agreed.  
  *How it works:* The client confirms with their name.
- [ ] **MIX-AGCL-02** · Should · Later service · **Missing**  
  As an agency and its client, when a wish goes beyond the plan, we want it marked as extra with price and time before work starts, so that there is no quarrel at the end.  
  *How it works:* The client says yes or no with one tap.
- [ ] **MIX-AGCL-03** · Should · Later service · **Missing**  
  As an agency and its client, when content is late, we want the new date to be worked out and shown, so that the delay is nobody's surprise.  
  *How it works:* The tone is neutral and the cause visible.
- [ ] **MIX-AGCL-04** · Must · Later service · **Missing**  
  As an agency and its client, when the site goes live, we want the client to own the name, the content and the accounts, so that there is no hidden dependence.  
  *How it works:* The handover page lists them all with dates.
- [ ] **MIX-AGCL-05** · Should · Later service · **Missing**  
  As an agency and its client, when the year ends, we want a common look at figures, costs and ideas, so that care becomes a relationship.  
  *How it works:* The report suggests three next steps.
- [ ] **MIX-AGCL-06** · Should · Later service · **Missing**  
  As an agency and its client, when the client changes something alone, we want the agency to see it and offer help only if something broke, so that trust grows.  
  *How it works:* The client is not blamed and the older version is there.

### 21.15 Agency + Developer + Extension maker

**Look and feel:** Know-how turns into products.

- [ ] **MIX-AGDV-01** · Should · Later service · **Missing**  
  As an agency, a developer and an extension maker, when the same custom part is built a third time, we want a hint that it could become a shared extension, so that we build it once.  
  *How it works:* The code is found by likeness.
- [ ] **MIX-AGDV-02** · Should · Later service · **Missing**  
  As an agency, a developer and an extension maker, when a client site depends on an extension, we want to see its health, owner and risk, so that there are no bad surprises.  
  *How it works:* Those with no update for 12 months are marked.
- [ ] **MIX-AGDV-03** · Should · Later service · **Missing**  
  As an agency, a developer and an extension maker, when we pay for a feature, we want the extension maker to show it on a test site of ours, so that all sides are safe.  
  *How it works:* Payment and release are linked.
- [ ] **MIX-AGDV-04** · Should · Later service · **Missing**  
  As an agency, a developer and an extension maker, when an extension harms a site, we want to switch it off alone, with the page still standing, so that one part does not take the rest down.  
  *How it works:* A placeholder shows in the editor and nothing on the site.

### 21.16 Translator + Editor + Marketer

**Look and feel:** All languages tell the same story on the same day.

- [ ] **MIX-TRED-01** · Must · CMS runs it · **Missing**  
  As a translator, an editor and a marketer, when a source text is ready, we want the translator to be told only when it is final, so that work is not done twice.  
  *How it works:* Later changes are collected and sent together.
- [ ] **MIX-TRED-02** · Should · CMS runs it · **Missing**  
  As a translator, an editor and a marketer, when a word has two meanings, we want to ask at the sentence and get the answer there, so that five translators ask once.  
  *How it works:* The answer is kept for other languages.
- [ ] **MIX-TRED-03** · Should · CMS runs it · **Missing**  
  As a translator, an editor and a marketer, when a campaign starts in four languages, we want one plan with states by language, so that the launch is a decision.  
  *How it works:* It can wait for all or start with those ready.
- [ ] **MIX-TRED-04** · Should · CMS runs it · **Missing**  
  As a translator, an editor and a marketer, when search words differ by country, we want the marketer to give local words to the translator, so that texts are found and still sound natural.  
  *How it works:* They show beside the sentence.
- [ ] **MIX-TRED-05** · Should · CMS runs it · **Missing**  
  As a translator, an editor and a marketer, when a picture or joke does not travel, we want to mark it and choose another for that language, so that no market feels forgotten.  
  *How it works:* The editor sees the reason.

### 21.17 Member + Administrator + Editor

**Look and feel:** A private area that feels like a club and not like a wall.

- [ ] **MIX-MEAD-01** · Must · CMS runs it · **Missing**  
  As a member, an administrator and an editor, when a new member signs up, we want to be let in by rule, by code or by hand, so that nobody waits in the dark.  
  *How it works:* The member sees the state and the expected time.
- [ ] **MIX-MEAD-02** · Should · CMS runs it · **Missing**  
  As a member, an administrator and an editor, when news is only for one group, we want the editor to choose the group while writing, so that the wrong people never see it.  
  *How it works:* A preview as that group is one click away.
- [ ] **MIX-MEAD-03** · Should · CMS runs it · **Missing**  
  As a member, an administrator and an editor, when a parent, student and teacher use one site, we want each to see their own start page, so that one site serves all.  
  *How it works:* The same content is sorted by role.
- [ ] **MIX-MEAD-04** · Should · CMS runs it · **Missing**  
  As a member, an administrator and an editor, when a member moves to another group, we want access to change at once and older files to follow the rule, so that rights are always right.  
  *How it works:* The log shows why.
- [ ] **MIX-MEAD-05** · Should · CMS runs it · **Missing**  
  As a member, an administrator and an editor, when talk gets heated, we want the administrator to pause a thread and speak to people in private, so that the place stays friendly.  
  *How it works:* Others see a neutral note.

### 21.18 Support + Average Joe

**Look and feel:** Help that leaves the person stronger.

- [ ] **MIX-SUJO-01** · Must · Later service · **Missing**  
  As a support agent and the site owner, when the owner is in panic because the site is gone, we want first the last good version online and then the search for the cause, so that the shop is open again within minutes.  
  *How it works:* The agent can do it with the owner's yes in one step.
- [ ] **MIX-SUJO-02** · Should · Later service · **Missing**  
  As a support agent and the site owner, when we talk on the phone, we want a six-digit code that links the call to the site, so that nobody spells out addresses.  
  *How it works:* It ends with the call.
- [ ] **MIX-SUJO-03** · Should · Later service · **Missing**  
  As a support agent and the site owner, when the problem is solved, we want a short note in plain words on what it was, so that it can be solved alone next time.  
  *How it works:* It stays on the owner's help page.
- [ ] **MIX-SUJO-04** · Should · Later service · **Missing**  
  As a support agent and the site owner, when the owner asks for something that does not exist, we want an honest no, a way around and a place to follow the wish, so that trust grows even with a no.  
  *How it works:* The owner hears when it comes.

### 21.19 Phone user + Desktop user

**Look and feel:** Small screen for moments, large screen for making.

- [ ] **MIX-PHDK-01** · Must · Later service · **Missing**  
  As someone on a phone and someone on a desktop, on the same site, when one of us changes a price on the phone while the other edits the layout, we want both changes to survive, so that nobody has to wait.  
  *How it works:* They are different operations and are merged.
- [ ] **MIX-PHDK-02** · Should · Later service · **Missing**  
  As someone on a phone and someone on a desktop, on the same site, when photos are taken at an event, we want them to appear on the desktop while the event is running, so that the report is written the same hour.  
  *How it works:* They land in an album with time and author.
- [ ] **MIX-PHDK-03** · Should · Later service · **Missing**  
  As someone on a phone and someone on a desktop, on the same site, when the desktop user wants a check on a real phone, we want to send the page there with one click, so that testing takes a minute.  
  *How it works:* The answer comes back as a comment with a picture.
- [ ] **MIX-PHDK-04** · Should · Later service · **Missing**  
  As someone on a phone and someone on a desktop, on the same site, when the phone meets something too complex, we want to leave a reminder for the desktop, so that ideas are not lost.  
  *How it works:* It opens at the same element.

### 21.20 Offline builder + Online team

**Look and feel:** Bad networks and power cuts are normal conditions, and the product treats them so.

- [ ] **MIX-OFFT-01** · Must · Later service · **Missing**  
  As a builder without a connection and a team that is online, when the builder comes back after two days, we want a calm summary of what both sides changed, so that two days of work are never lost.  
  *How it works:* Most is merged by itself, and the rest is decided picture by picture.
- [ ] **MIX-OFFT-02** · Should · Later service · **Missing**  
  As a builder without a connection and a team that is online, when the same text was changed by both, we want both versions next to each other with a third, joined one, so that the decision takes seconds.  
  *How it works:* The choice is kept in history.
- [ ] **MIX-OFFT-03** · Should · Later service · **Missing**  
  As a builder without a connection and a team that is online, when the builder is about to go offline, we want to take along the pages, media and comments needed, so that there are no gaps on the way.  
  *How it works:* The app says how much space it takes.
- [ ] **MIX-OFFT-04** · Should · Later service · **Missing**  
  As a builder without a connection and a team that is online, when someone deleted what the builder was editing, we want a clear choice to bring it back or keep the work as a copy, so that effort is respected.  
  *How it works:* Nothing vanishes by itself.
- [ ] **MIX-OFFT-05** · Should · Later service · **Missing**  
  As a builder without a connection and a team that is online, when there is no network at all, we want to pass a project on a USB stick or over the local network, so that work goes on in any place.  
  *How it works:* It is checked for changes and for safety when opened.

### 21.21 Product owner + Core engineer

**Look and feel:** What we promise and what we can keep.

- [ ] **MIX-OWEN-01** · Must · Studio · **Missing**  
  As the product owner and the core engineer, when we plan a release, we want each story to have a test that proves it, so that 'done' means the same to both.  
  *How it works:* The list of stories shows which are done, tested and shipped.
- [ ] **MIX-OWEN-02** · Must · Studio · **Missing**  
  As the product owner and the core engineer, when we talk about mobile, we want a decision point before each release on whether it leaves beta, so that we do not promise what is not ours to keep.  
  *How it works:* The decision rests on crash figures and on the state of Wails mobile.
- [ ] **MIX-OWEN-03** · Should · Studio · **Missing**  
  As the product owner and the core engineer, when a feature is wanted by many, we want its cost in speed, size and care to be named beside its use, so that the product does not grow fat.  
  *How it works:* A small record holds the decision.
- [ ] **MIX-OWEN-04** · Should · Studio · **Missing**  
  As the product owner and the core engineer, when a serious fault is found, we want a plan with roles, words for users and a time limit, so that we are calm on the bad day.  
  *How it works:* It is practised twice a year.
- [ ] **MIX-OWEN-05** · Should · Studio · **Missing**  
  As the product owner and the core engineer, when we cut the scope, we want to drop Could stories first and never the safety ones, so that quality is not for sale.  
  *How it works:* Security, backup, undo and access are marked as fixed.

### 21.22 Whole journeys

**Look and feel:** Each of these is one demo. If it runs from start to end without help, the release is real.

- [ ] **MIX-E2E-01** · Must · Every adapter · **Missing**  
  As everyone involved, when a baker with no experience opens the app on a Monday evening, we want the site to be online before bedtime, so that the promise 'it just works' is true.  
  *How it works:* From install to a live address with name, hours, photos and WhatsApp button in under 45 minutes, tested with five real people.
- [ ] **MIX-E2E-02** · Must · Every adapter · **Partly built**  
  As everyone involved, when a developer builds a five-page site, we want to go from blank to published in one working day, so that the builder is proven by real work.  
  *How it works:* Ribbon, containers, rows, dividers, lists, components and phone checks are all used once.
- [ ] **MIX-E2E-03** · Should · Every adapter · **Missing**  
  As everyone involved, when a school opens a new year, we want pages, staff, calendar, private class areas and two languages to be ready, so that a complex site works with normal people.  
  *How it works:* Administrator, editor, translator, teachers and parents each finish their part.
- [ ] **MIX-E2E-04** · Should · Every adapter · **Missing**  
  As everyone involved, when a shop has its best day of the year, we want 1,000 orders in a day with no lost or double one, so that the owner can celebrate.  
  *How it works:* Payments, stock, mails and the phone app are watched by a test.
- [ ] **MIX-E2E-05** · Should · Every adapter · **Missing**  
  As everyone involved, when an agency rebuilds an old site, we want to bring over 300 pages with addresses and pictures, so that clients dare to move.  
  *How it works:* Redirects, search data and checks show no loss four weeks later.
- [ ] **MIX-E2E-06** · Must · Every adapter · **Missing**  
  As everyone involved, when a server dies at night, we want the site to be back on a new machine within one hour, so that backups are more than a word.  
  *How it works:* The operator uses only the written plan and the last copy.
- [ ] **MIX-E2E-07** · Should · Every adapter · **Missing**  
  As everyone involved, when a blind editor, a sighted designer and a developer make a page together, we want each to do their part without help from the others, so that access is real for makers too.  
  *How it works:* It is tested with people and recorded.
- [ ] **MIX-E2E-08** · Should · Every adapter · **Missing**  
  As everyone involved, when an owner leaves Studiora, we want the site to live on elsewhere the same day, so that freedom is proven.  
  *How it works:* The export runs on a plain web host with pictures, texts and redirects.
- [ ] **MIX-E2E-09** · Should · Every adapter · **Missing**  
  As everyone involved, when a theme maker, an agency and an owner meet in the marketplace, we want a theme to be bought, adapted and kept up to date for a year, so that the system feeds itself.  
  *How it works:* Three updates arrive without breaking the owner's changes.
- [ ] **MIX-E2E-10** · Should · Every adapter · **Missing**  
  As everyone involved, when a church streams, collects gifts and posts notes every week, we want a volunteer to do it all on Sunday from a phone, so that the team thinks about people and not about the tool.  
  *How it works:* The weekly page is made from last week's in three taps.

