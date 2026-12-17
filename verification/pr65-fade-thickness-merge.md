# Fading-divider thickness verified and merged

DEV-DIV-02, 17 December 2026 UTC. [PR #65](https://github.com/elcomware/studiora/pull/65) was squash-merged after both exact consolidated runs passed 6/6. Independently fetched live `main` is `68882c80009ac43c28f5278258386e88a94e8d65`, tree `a41c482d4a389de05dae797d5b077f9d6929bbe5`, sole parent `ff5aacd2778d9a504ed96f5c0ee673a466e067aa`. The exact pre-merge head `a043ff8b0940d16a4ead7a10483f6c02cd2decf3` and GitHub merge ref `7d6e735c451a2514787e1d52d134842bcea17dd4` had the same tree. Both live refs and the two merge-ref parents, clean review state and open mergeability were rechecked after marking ready before the expected-head squash.

| Evidence | Exact hosted receipts |
| --- | --- |
| Browser inventory and actual fade case | Push run 49949856358 / job 153960896993 and PR run 49949872777 / job 153960867571: 158 Chromium and 2 strict cases including authored fading thickness. |
| Real stock WordPress and WooCommerce | Push job 153960896979 and PR job 153960867562: authored fading-divider thickness survived editor save; native responsive column separators, centred chevron/native nested numbering and frosted treatment retained; native FAQ edited, saved and reopened on 6.6.2; genuine Woo 11.3.2 hydrated guest cart/checkout with no order. |
| Native Wails/WebKitGTK | PR run 49949872888 / job 153958781663: save updated the original running guest URL, Stop worked, full SIGTERM recovery passed, 20 rapid + 4 queued saves and 4 Python receipts. |
| Actual clean Drupal 11.5 | Push run 49949856320 / job 153958725141 and PR run 49949872894 / job 153958781525: served fading-divider CSS without authored-divider install, alongside normal native page, menu and theme. |
| Release validation | PR run 49949872796: all 3 gates green. No build distribution, tag, or release. |

Fading dividers retain the default two pixels when not edited; the selected thickness is reflected in the preview, scriptless HTML and the native stock WordPress implementation, including an accessible forced-colors fallback. Drupal coverage is theme CSS only. These product-gate results are not the literal manual M1 rehearsal or verified clean Windows/Linux installers. See the separate exact private-alpha checklist.

