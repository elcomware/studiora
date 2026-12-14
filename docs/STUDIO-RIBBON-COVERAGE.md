# Studiora ribbon coverage ledger

Scope: ribbon buttons produced by `studioTabs` on the audited M7 branch. The command inventory was enumerated from the running TypeScript model with a Simple Business document, translations, post templates, and no selection / heading / table / table row / cell selections. Counts include disabled commands and duplicate placements of the same command. There are 252 placements (249 unique IDs).

Cells are **placements / Playwright literal selector references / named outcome assertions (conservative lower bound, not run status)**. A selector may only assert visibility or disabled state; it is not counted as behavior by itself. The outcome column deliberately counts only the named test subset below; other tests may use labels, helpers, or dynamic selectors. The generic unit test checking a `run` callback is **not** counted. Empty/Blank, imported unusual structures, disabled reasons, and command search are not comprehensively covered across all groups.

| Tab | Groups (placements / references / outcomes) |
| --- | --- |
| General | Colour scheme 1/1/0; Site 5/2/0; Typography 2/1/0; Layout 2/2/0; Element defaults 3/1/0 |
| Body | Background 4/2/0; Effects 2/1/0; Text 1/0/0; Extras 1/1/0 |
| Container | Container 2/1/1; Background 3/0/0; Layout 4/0/0; Effects 5/1/0 |
| Header | Edit 1/1/0; Background 3/1/0; Layout 4/1/0; Effects 5/0/0; Typography 4/0/0; Branding 3/2/1; Social 1/1/0; Add 4/1/2; Behaviour 3/3/0 |
| Menu | Edit 2/1/0; Background 3/0/0; Layout 4/0/0; Effects 5/0/0; Menu layout 4/2/1; Presets 2/2/0; Style 1/0/0; Add 5/1/0 |
| Slideshow | Slides 1/1/0; Background 3/0/0; Layout 4/0/0; Effects 5/0/0; Playback 3/1/0; Position 2/2/2; Add 4/1/1 |
| Content | Pages 3/1/1; Structure 1/1/0; Page layout 2/2/1; Columns 3/1/1; Posts 3/2/2; Post list 3/0/1; Post fields 7/1/2 |
| Sidebar | Sidebar 1/1/1; Background 3/0/0; Layout 4/0/0; Effects 5/0/0; Placement 4/2/2; Content 2/2/2 |
| Footer | Edit 1/0/0; Background 3/0/0; Layout 4/0/0; Effects 5/0/0; Typography 4/1/0; Content 4/3/0; Add 3/0/0; Presets 1/1/0 |
| Widget areas | Areas 2/1/1; Add in 3/0/2; Row of areas 3/1/1 |
| Elements | Text 3/1/0; Media 5/4/0; Layout 3/0/0; More 5/2/1; Contact 1/1/1; Styles 2/2/0; Clipboard 2/2/0 |
| Format | Arrange 8/6/2; Motion and links 3/3/0; Box 7/1/0; Per device 2/2/1 |
| Editor | Inline 5/2/0; Text effects 6/2/0; Paragraph 3/1/0; Font 5/0/0 |
| Table | Rows 3/1/1; Columns 3/2/2; Table 1/1/1 |

## Outcome assertion subset

- Arrangement: move up/down eligibility at top and nested sibling boundaries in page, part and template; Rows and cells adds to Archive/Single and a valid part with no page (browser proof for Single and focus).
- Responsive and page settings: French Tablet button changes pressed state; Page settings must reveal a folded inspector and Template must reveal it and focus the select (added regression requires the integrated inspector change).
- Region insertion: Header text, logo, Header/Footer widget insertion beside a restricted first container; post-template fields and breadcrumbs insert into their expected structural scope.
- Existing product smoke: post-template creation and switching, adding date, showing mega-menu state, adding/editing sidebar, sidebar positioning/width/navigation, adding widget areas and rows, slide positioning/content, selecting the content container/table, inserting table/contact form, and table row/column surgery. Unit and browser assertions differ by command.
- File and quick actions are separate from `studioTabs`. The main browser smoke asserts visibility of 11 File entries and samples preferences, history, export, navigation and undo/redo. Command Search invokes the same callback as the visible ribbon and checks disabling; not all commands are searched or invoked via keyboard in tests.

Sidebar commands, widget insertion and sidebar region styling now resolve the sidebar assigned to the active page or post template. Two command-level tests cover page/Single targeting with a different first sidebar present. Slideshow position distinguishes a header-root item from other part placements and distinguishes the first page node from a nested item. Two model tests prove the corresponding moves; browser coverage does not replay each edge case.

## Remaining work

- Run all 249 distinct commands end to end across meaningful eligible contexts, distinguishing document edits, panel display, actual focus, and guarded no-op cases. The large smoke suite is not a substitute for that coverage.
- Exercise every property, breakpoint and export target independently. In particular, variant region effects/layout fields and most rich-text formatting commands lack explicit outcome assertions in this ledger.
