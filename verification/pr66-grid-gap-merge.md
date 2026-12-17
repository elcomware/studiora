# Grid gaps and guides merged: exact #66 evidence

17 December 2026 UTC. Draft #66 was squash-merged after both exact consolidated workflows passed 6/6. Independently fetched live `main` is `80f27cf3dd15372a36c380668b573cedce6355d8`, tree `855b9a0e1c62c1a157b8c71f8d93e3acbd231a4a`, sole parent `68882c80009ac43c28f5278258386e88a94e8d65`. The exact head `cacb57d4d4f9fb64b563cfc80980d788d45420ad` and GitHub merge ref `cb1c3a3242dec045f81bfe075606505a95d441df` had the same tree; the merge ref had the expected two parents. Verified both live refs and absence of blocking reviews/threads before marking ready and again before the expected-head squash.

| Gate | Actual exact evidence |
| --- | --- |
| Consolidated | Push 49956368114 and PR 49956374843, both 6/6. |
| Chromium | Push 153982298873 and PR 153982569989 independently logged registration, 159 actual Chromium tests plus two strict, including “grid gaps start linked and keep distinct row and column values after reopening.” |
| Native stock WordPress / WooCommerce | Push 153982298778 and PR 153982569976 each proved authored 32px vertical spacing in editable stacked Groups before/after editor save, earlier Fade/column separators/nested markers, native FAQ on minimum 6.6.2, and actual WooCommerce 11.3.2 hydrated guest cart/checkout with no order. The stacked Group fallback does not reproduce a horizontal CSS grid. |
| Localized export and REST | Push 153982298876 and PR 153982569911 both verified actual distinct WordPress URLs, translation links/drafts/unrelated records, durable companion activation despite the wizard fixture, authenticated contract 2 and anonymous 401. |
| Installed Drupal | Push 153980436311 and PR 153980457972 installed Drupal 11.5.0, served the new grid-gap and earlier fade CSS, and did not install authored grids/dividers into Drupal content. |
| Native desktop | PR 153980457186 on the exact merge ref ran four receipts; edited the design while the original guest WordPress URL stayed running, stopped it, recovered the complete private copy after normal SIGTERM, passed 20 rapid and four queued saves. |
| Release validation | PR 49956374709 passed all three checks. This was source validation; no package release, tag or download. |

Grid gaps can remain linked or be set independently with one staged Apply. Hover/focus gutters are editor-only. The verified adapter limits remain as documented. The historical Polylang failure is explained separately in `pr66-polylang-activation-race.md`; the exact final hosted fixtures passed without skipping either check. Literal manual M1 and exact installed Windows/Linux packages remain distinct.
