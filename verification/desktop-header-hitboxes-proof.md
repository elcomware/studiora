# #101 narrow French header: actual browser pointer targets

Candidate e564ebe40187c356b5a0e30fb8fa403d29d625cb, same tree a0ef30d36d13ba8961fe1b6d44c3000aa3936492 as the real draft merge. Supplemental isolated Chromium test used the actual app/Go bridge with the desktop UI selected, not a Figma/design-only check. No change to product source or the draft.

- The project title was deliberately longer than the center track. At **1024, 819 and 760 CSS px with browser DPR 1.25**, the full name remained available as a title, ellipsis stayed within the center track, status did not cover Save, and the element actually receiving the center pointer event belonged to both Projects and Save at every size.
- Clicked the actual Undo target at 819 px before recovery and saw the authored heading revert. In French, the private interrupted copy did not affect design storage before an actual 760px click of **Enregistrer**. An actual **Projets** click took the app back to its list. Reopening the original project showed the saved recovered heading and no notice.
- The first diagnostic rerender reset language because its test fixture overwrote all preferences on every load. After preserving preferences, the same actual test passed (1/1). Screenshots inspected locally; the narrow status and name are intentionally ellipsized, with accessible labels still complete and actions visible.
- This is Chromium emulation, not a native Windows acceptance test, OS DPI measurement or final private installer proof. For the real Windows gate, repeat with a disposable recovered document at an ordinary user scale on the exact installed candidate. Do not create a fresh Windows download based on this probe.

[Supplemental test-only script](desktop-header-hitboxes-supplemental.spec.txt): save alongside the suite in an isolated exact source checkout, set Playwright deviceScaleFactor 1.25, and run it alone through the Go browser harness. No product refs are changed.
