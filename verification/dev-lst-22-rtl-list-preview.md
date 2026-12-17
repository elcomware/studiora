# DEV-LST-22: list-direction preview acceptance audit

17 Dec 2026 UTC. This is an audit of existing behavior on the staged native ordered steps source tree `f72da259a4e5ff6f448861b63e8b4192f674339a`, not a new product change. Independent browser witness: [preview audit](dev-lst-22-rtl-list-preview.spec.txt) (Git blob `8c06cfb521d8387ed0bec2f4a035e3dd9f3cfed9`). Actual Go HTTP bridge, Vite E2E build and real Studio controls, using a scratch English/LTR project. No hosted or production claim.

| Exact local engine | Result |
|---|---|
| Chromium 158 | 1 passed; Go TestStudioInBrowser 3.423s |
| WebKit 27.2 | 1 passed; Go TestStudioInBrowser 4.858s |

1. The outline contains a nested, native list in the authored canvas; the keyboard activates **View → Right to left**, and the toggle accurately reports its pressed state.
2. The nested chevron goes from › to ‹, the native fallback of the optical arrow from → to ←, and the visible optical decoration mirrors with the expected horizontal transform. The nested item box indents from the right rather than left, relative to its containing item.
3. Both link labels remain in DOM order and the nested link retains its original target. The independent numbered sequence retains the reversed attribute, start 9 and both labels in order. The toggle restores the LTR markers and inset.
4. Exact saved design JSON read back through the application API is unchanged both with preview on and after switching off. The site remains English/LTR; this is not a site-language or export setting.

The existing registered browser witness “published RTL list has real nested list markup, a logical marker and no editor wrappers” separately covers static scriptless Arabic export, native reversed nested Roman numbering and the retained link. This new witness covers the actual preview control and combined nested/optical direction, not physical screen-reader testing or live native WordPress/Woo output for the combined case. Drupal remains theme-only. Keep product tree and single-draft chain unchanged; add a hosted test only with an explicit scope/evidence need.
