# DEV-SEC-08: alternate image and text sides without changing authored content

Phase 5B follow-up, after the bounded desktop outer-edge story. Prototype base is the exact staged DEV-SEC-07 tree `4dba25157dc465100c24b41b2568bc61cd28f494`. It is not a separate schema feature: applying **Alternate sides** once uses the same existing left/right layout values, so each resulting section remains ordinary, editable, and independently adjustable.

## Scope and design
- From a selected image/text section or one of its descendants, find the contiguous run of at least two sibling side-by-side image-and-text sections under that same page or ordinary group. Do not jump over another block, descend into another container, infer layout from an unlabeled or partially moved child, or convert behind/wrap/stack arrangements. Make scope explicit in accessible control name with count. The first section's existing side is preserved; if the user wants the opposite pattern, they can change that first side. An already alternating run disables the action.
- The command recalculates at click time from the current draft. It writes one immutable document edit, changing only differing `imageTextLayout` values. The original authored image, alt/caption, heading, links, constraints, existing bleed preference and path order are retained. Undo/redo is one action. This is a batch action, not an invisible setting that edits later insertions.
- Add a compact EN/FR command to the existing layout strip only in an eligible run. No new project format, no adapter changes, no runtime scripts in output. Existing target evidence for left/right and truthful omissions still applies.

## Proof
- Unit negative reproduces missing action on the baseline; cover nested sibling group, ordinary block separator, incomplete/other layout boundaries, immutable subtree identity and no-op on already alternating output.
- Use actual browser wizard and body controls to insert three independent sections, make a unique authored edit, apply by keyboard and verify the chosen sequence, unchanged words, single undo/redo, real save and reopen. Verify French at a narrow laptop width. Adjacent active 5B Behind/outer-edge and script-disabled RTL geometry tests are not replaced.
- Do not mark this work merged before exact current main and all applicable hosted checks are verified. Native first-run M1 is tracked separately in [the uninterrupted runbook](m1-uninterrupted-native-run.md).
