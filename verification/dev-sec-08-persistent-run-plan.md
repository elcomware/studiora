# DEV-SEC-08: keep alternating on future additions

Already verified on main 9e9ee1f: a one-time batch alternates a contiguous run, preserves its first side and all authored sibling content, and is undoable. The story also asks future additions to that group to follow the pattern. The batch is not that feature.

## Smallest safe next cut
- Keep the existing one-time command. Add a distinct, discoverable “Keep alternating” setting on a qualifying contiguous run only; default off. Turning it on opts that run in, not the page or the project. The inverse clears the policy without flipping existing members.
- Do not introduce a visual wrapper or move existing nodes to establish identity. Store one validated editor-only run token on each qualifying member. Reused/template/copy content must not adopt the original run accidentally. Clear model membership for any changed-to-nonhorizontal boundary via an explicit, tested policy. The earlier one-shot tool must not apply to other opted-in runs or implicit append paths.
- Start with direct-page append: with a selected final member of an enabled contiguous run, add the next Image with text section adjacent with the opposite side in the same undoable insertion. Keep media/copy physical source order, tags and links. Never extend across a different marked run, inserted boundary or malformed section. A newly created ordinary section elsewhere retains its default. Treat middle insertion, nested containers and move/copy transformations as separately reviewable; don't hide them under “done.”
- Validate persisted token as an additive property. Rendering and publishing must still use the existing left/right properties; no new CMS behavior, exported script, page-wide configuration or token in published HTML/WXR markup.

## Acceptance
1. Pure model RED for two opted-in runs separated by a boundary, ordinary insertion and appended/reopened first run. New only goes to the selected tail, maintains actual opposite side, and unrelated nodes have the same object identity. Stale editor or malformed slot contexts cannot modify unrelated sections. Flush/local tests should cover repeat append, disabling, copying without joining, and follow unchanged behavior when opt-in absent.
2. Real keyboard workspace: opt in, insert at the tail, inspect side; one Undo drops just the insertion, Redo restores it, reopen and append next, then stop the sequence without any visual changes. Verify English/French and the standard image layout picker. Real static output of both arrangements and real portable WP native markup must remain ordinary semantic content without persisted editor metadata.
3. Gate separately from #45 Hero and LOG-016; the latter protects author work and should not wait for this feature.

## Authoring boundary audit (16 Dec, after #48)

The existing Image with text command already uses `insertImageText` and inserts at the selected top-level page section, not inside its media/copy. A persistent policy can reuse this route; it should not also change `insertSection`, clipboard paste, or generic insert placement. Do not tie group identity to array indexes or user-visible section titles.

- `insertNear` and `duplicate` funnel into generic `insert`. Clipboard pastes and Studio section library reuses call these paths. Strip the editor-only run token recursively from incoming external/reused nodes. Apply membership after insertion only in the intentional Image with text tail path, in that same single document update. Add a fixture for pasting directly next to the live run, not only on an unrelated page.
- `moveTo` splices the existing node, bypassing insertion. Detach membership on a moved section or moved subtree conservatively, and require at least two direct-page, adjacent eligible members for append. Splitting at any visual boundary must never extend another group. A stale single orphan token must be removable without re-enabling a group.
- Changing a section away from left/right must detach it from the policy, without affecting overlay/focal settings or other content. Existing one-shot alternation must not cross explicit run boundaries. Opting out or applying a new style should not flip an existing authored side.
- Private saved models can retain validated editor metadata; the compiled HTML/CSS, WXR/block markup and portable fixtures must not expose the token. The Go model already validates physical media/copy slot roles. Add malformed-token, unrelated scope, roundtrip and renderer/adapter tests before any completion claim.
