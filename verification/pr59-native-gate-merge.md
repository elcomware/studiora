# PR #59 native save-and-refresh test accepted

Guarded, verified squash `1861bc0635481841136381fb01c0799c3ee841df` contains exact tree `2adea6dc6c3a203d3cc7a69994974383c06ce9da` on previous main `98ae77218b0b180570ceb432febe85f78d70ef94`, with production source unchanged. Branch `9d67a9687dab210a93d7781d01a01d6a6c0d5d3f` and tested transient merge `90d97ab8b27d53d9746056212f9891d6b8713cfc` had that same tree.

- Exact [native](https://github.com/elcomware/studiora/actions/runs/49931931122/job/153897494728) test confirmed that the real seeded Wails/WebKitGTK window's edit reached the existing guest WordPress preview without restart and advanced the saved revision. Verified Stop, SIGTERM recovery and all 20 fast/four queued saves. Four helper checks passed.
- Exact push and pull request each completed six effective gates including 153 actual Chromium and two strict cases. Release job passed 3/3. The first PR stock WordPress attempt failed at the stock importer download with Bad Gateway, before FAQ minimum-version assertions. The one unchanged [targeted retry](https://github.com/elcomware/studiora/actions/runs/49931931105/job/153906731871) verified minimum 6.6, native editor roundtrips and actual WooCommerce guest checkout without order. Push stock was green. No test or source was altered for the retry.
- [Drupal production and test inputs](pr59-drupal-input-equivalence.md) were byte-identical to the preceding real local #58 fresh-installed Drupal receipts; no new hosted Drupal job is claimed for this tests-only change.

This merges a seeded regression, not manual M1 or final installed proof. The separate [unseeded diagnostic draft](https://github.com/elcomware/studiora/pull/60) has no product change and must not merge by default. No packages or artifacts published.
