# DEV-SEC-10: Short CTA generated-target witness

18 December 2026, on the actual #120 candidate `6f59f42c250eff13cba2bd49e52c9d1b304ba362` (tree `8c9f2052fa25815ff1bfc2d2f71c4c9bd857c667`). The push and PR browser runs are distinct; the PR checkout log independently shows the actual candidate. Exact PR browser: 222 Chromium tests and two strict performance checks passed, including the short CTA editing/atomic parking/Undo/Redo/reload/restore scenario, and the French section-library keyboard test.

A disposable Studio application-level probe saved a short CTA with editorial frame, a heading, an unrelated authored paragraph, an authored button and exact link in the live page, and a separate held group containing a private text and link. On reopen the held link remained exact in the editor data. The real export service produced:

- Static HTML containing the heading, unrelated paragraph, exact button label and URL together under the preserved editorial frame.
- WordPress and WooCommerce WXR containing the same public CTA words and exact URL, serialized as editable heading, paragraph and button blocks. The probe checked generated WXR files, not a host installation or a guest checkout.
- Drupal theme export without a claim to authored-page content.
- None of the output files in any of the four targets contained the private text, private link, tray ID, or tray field name. The independent base private-tray canvas/live/export regression also passed.

Both Go probes passed with the exact tree's implementation and a scratch-only fixture; no product change from this witness. The app probe constructs the post-edit state while the exact Chromium case drives the editing UI. Do not claim this separately installed a WordPress site or linked the actual browser's temporary project to these exports. No result here closes broader Section Library stories or private alpha gates.
