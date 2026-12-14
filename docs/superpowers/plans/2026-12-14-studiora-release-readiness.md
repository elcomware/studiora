# Studiora release readiness implementation plan

> For implementation: finish each test-first slice independently and record its results in the release readiness evidence.

**Goal:** Keep editing immediate on a persistent canvas, while disk saves and real CMS operations remain independently observable. Verify the desktop editor and its exports before calling it ready.

**Architecture:** Keep one read-only, scriptless preview document. Send the latest in-memory design and active view to the existing Go HTML renderer and reconcile only changed DOM nodes and CSS in that document. One update at a time, with strict snapshot ordering; async preview and serialized disk persistence are distinct. Preserve the existing project and export formats.

**Tech stack:** Wails, Go, React/TypeScript; same-origin loopback/browser shell; real Chromium and Linux WebKit tests.

## Acceptance, in order

- [ ] Reproduce one edit waiting for disk save while the frame navigates; assert edit visibility with save held, canvas document identity, no navigation, and retained scroll/unchanged nodes.
- [ ] Render unsaved edits through the canonical active-page renderer. Keep CSP, local asset boundaries, validation, and no script; never write the draft to disk from preview.
- [ ] Coalesce burst edits, refuse stale responses, preserve the previous valid visual on validation failure, and ensure no save-only rerender. Prove rapid edits, delayed save, page switch, undo, virtual viewport width and reopen.
- [ ] Verify responsive live-site statuses, asset/shutdown paths and maintainability findings. Ensure duration is indicated without calling a real CMS start instant.
- [ ] Mature the page outline and inspector without bloating the main editing canvas; synchronize selection, clearly mark page state and empty search, and verify keyboard/focus behavior.
- [ ] Audit all ribbon commands for working action, state and disabled reason, including non-English use.
- [ ] Review source/dependencies defensively, run build/test/real-CMS/native gates on the integrated commit, record truthful release boundaries and benchmark evidence.

## References

Pinegrow's local canvas and content workspace inform responsiveness and
separation of editing intent; Webflow's navigator and inspector inform
selection/context; Framer and WordPress confirm a clear boundary between
a design, preview and publishing. Implement these behavior patterns, not
their code, images, visual styling, labels or branding.
