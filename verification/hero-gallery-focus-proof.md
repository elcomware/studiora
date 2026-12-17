# Preserve keyboard focus through the Section Library hero handoff

Scope: one existing workflow (Section Library → Browse cinematic and other hero patterns), separate from managed downloads and the desktop-header revision. This does not change gallery content, authoring data, rendering, export adapters, performance gates, or direct Hero Patterns commands.

## Reproduction and cause

- Actual WPE WebKit 27.2, stock product before the wait-only test change (exact `d1699bc84b435644389c03f49ab00809abd922a7`) and after it (exact `4d64e55e5d565fcf2a73ed37052c67106ad832df`): the cinematic patterns modal closes on Escape but focus does not return to the initiating ribbon command. This is independent of the fixed French ribbon timing test.
- A native dialog/focus trace on the old exact app shows real keyboard Enter focused the ribbon command and opened Section Library. Swapping the keyed ToolDialog closed and unmounted that modal; immediate `command.focus()` then left BODY active even though the connected button was still present. WebKit captured BODY as the next modal's opener and eventually fell back to the active ribbon tab on Escape. Chromium happened to focus the command, masking the same native dialog replacement.
- Added a regression witness to the existing full real browser scenario. Before implementation, Chromium failed the new retained-native-dialog assertion for the expected reason (different dialog node). The unchanged original WebKit case had already failed the focus-return assertion independently.

## Candidate

- Reuse Studio's Section Library ToolDialog shell during this specific route. Its title, body and status change to the Hero Patterns view; its original native modal, opener and close button remain.
- Explicitly focus the reused Close button when the body changes, with existing modal behavior maintaining background inertness. Finishing or escaping follows existing `ModalSurface` close and fallback rules. No cross-tool refocus policy change.
- Neither view writes or uploads until explicit selection. The checked story also tests no hidden network writes on cancel, actual motion media after selection, reduced-motion fallback and reopening the saved project.
- This is a detached QA candidate, not a product branch or an accepted milestone. Test against the exact accepted header main before opening any separate PR. Nothing here changes private installer status.

## Reproducible local evidence

- Candidate overlay is based on the staged header tree `a0ef30d36d13ba8961fe1b6d44c3000aa3936492` and produces `16a282d21e3759cb8f30a454444317c2f44da4d4`. [Cold-applicable raw overlay](hero-gallery-focus-after-header.patch.txt) has Git blob `167476e755e2792cd589e5cfaede53b0cd6219cd`; only Studio, ToolDialog and the existing Hero spec change. It reapplied from a fresh index, giving the exact staged tree. Do not apply it before the header; independently compare the eventual accepted header tree.
- Focus-only candidate before header: actual WPE WebKit whole Hero spec **8/8**. Exact combined header-plus-focus tree: actual Chromium Hero/recovery/ribbon **18/18**, including existing plugin no-regression and cinematic focus witness; TypeScript and production build passed, **179,873/180,000** initial JS gzip and **12,166** CSS; Vitest **374/67**.
- Browsers ran against Studiora's real local Go test bridge and disposable test projects, not a mocked DOM. The separate exact hosted CI and private alpha gates are not implied.
- The exact combined header-plus-focus tree also passed **24/24** actual WPE WebKit cases: full Hero composition, direct Hero patterns, keyboard-accessibility, ribbon geometry and interrupted recovery. The original focus-only tree passed its same actual Chromium Hero spec **8/8**. These are local browser runs, not a clean Windows runtime acceptance.
