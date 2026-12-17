# DEV-ROW-02: Add a row above or below

**State:** researched, not implemented. Queue after DEV-ROW-01. The user story asks for contextual Add row above/below and an automatically named vertical stack. This is separate from the column-edge controls and from generic resizing.

## Design decision

In an existing explicit vertical Stack, add a sibling directly above or below the selected row. Otherwise replace that row at its current position with a normal vertical Stack whose children are the original row and one new row. Use a derived editor label “Stack of rows” (English/French), visible in Outline/Structures. Give the wrapper no user-facing HTML id, special class, new vocabulary or fake anchor just to name it. A common group that contains non-row content keeps its existing name.

The new row copies only the number of cells and supported percentage bases from its neighbour, never content, styles, ids, background media, divider settings or links. Explicit mixed or unsupported bases must use a stated equal-width default or refuse safely; never alter existing cell widths. Use the closest tangible `columns` row only, reject stale/hidden template scope and parents that cannot legally accept a normal Group. Exclude specialized adapter structures unless a fixture proves wrapping does not break them. Keep IDs/anchors, styles, text, style ownership, source order and other siblings on the original nodes. Select the new row with one undoable transaction. Undo deletes both the blank new row and any newly inserted wrapper; redo restores both. Reuse the existing Container context and ignore pointer edge controls in this story.

## Risk worth proving first

Some already-authored rows are direct children of constrained content or have viewport/full-width styling. A new wrapper must not narrow those rows, create horizontal overflow, squeeze spacing or lose ancestors' semantic regions. Establish the original desktop/mobile width on a real fixture before shipping the wrapper. Allow normal simple rows first with explicitly described limits rather than moving authored width/bleed/anchor props to the new wrapper. For an unsupported row, leave source untouched and explain the relevant limitation. Do not apply a generic reset or claim support just because WordPress can serialize a Group.

## Verification plan

1. Pure tests: first/middle/last row; existing Stack (no nesting); contextual child in nearest row; root under page and nested header/template scopes only where validator permits; unchanged original subtree and siblings; invalid/stale path; normal percentage widths; no duplicate anchors or media; pathological constrained/bleed ownership rejected or safely preserved.
2. Real Chromium and WebKit: keyboard and pointer contextual route, correct selected row and localized inferred name, Undo/Redo/save/reopen and no editor-only markup in true Static HTML ZIP. Probe 390 and 1280 widths before and after and verify both rows retain exact logical content order in RTL as well.
3. Exact fresh WordPress editor (native editable Group, Columns and cells, valid and ordered after save) and real Woo guest smoke beside it. Drupal remains a theme-only destination; no authored row import promise. Keep startup bundle below existing cap and preserve earlier exact gates. No product draft while the preceding one is still open.
