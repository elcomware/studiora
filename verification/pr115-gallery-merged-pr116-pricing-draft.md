# Legacy Gallery upgrade merged; native pricing draft

18 December 2026. Source only; no installer, public release, or manual M1 acceptance.

## PR #115

[Gallery upgrade](https://github.com/elcomware/studiora/pull/115) was squash-merged after exact hosted checks. Independently fetched main `141a3f051eca8a79543ca9005ccb33cc77154a35` has sole parent `7b81682034446b10642a6b6c628f88a95a1e71dd` and the same tested tree `6cc9ba74cb81dc4aa4f98c6c21b3be2a914afc81`. The exact source and ordered GitHub test merge were `03fcb56720f76e62e9e5ce162046ebd6fee76c3f` and `dca241bb77257f531dadfc1b2aa116b524e6c37e`. Both normal runs (50297768636 and 50297813354) passed all six gates, including the actual known-legacy Gallery browser probe with 220+2 tests and actual WordPress/WooCommerce editor and guest checks. The exact test merge's actual Linux native run 50297813278 and release checks 50297813308 also passed. No fresh Drupal run is claimed for the frontend-only Gallery patch. Fresh Git and uncached REST, clean state, absence of CODEOWNERS, protected draft list and separate empty reviews and threads were checked before and after Ready.

## PR #116

[Native pricing choice](https://github.com/elcomware/studiora/pull/116) is a draft on `dot/native-pricing-billing`. The 13 verified changes from the staged patch yield tree `b58b69e450877588f77357008776ee9042e34ee4` on source `2cd0107dc7149aaf88c81c6f3aff2c97539c750d`. Independent GitHub test merge `dd1486d2e37d19d47e46a5c2b811309382839e9c` has ordered parents main then source and the same tree. Frozen production build, 398 frontend tests, startup JS 179,993 of 180,000 compressed bytes (12,224 CSS), all `CGO_ENABLED=0 go test -tags server ./...` packages, fresh-test compilation and JS/shell syntax passed on the exact combined tree. Local native builds are not established; the container lacks GTK/WebKit development headers. Earlier actual stock WordPress proof is in [local pricing evidence](dev-sec-11-native-pricing-billing-staged.md). The new full hosted fresh stock case and remaining exact hosted gates are still pending.

Run IDs: source CI 50302497228; ordered test-merge CI 50302525671; native 50302525678; release 50302525700. Keep both billing periods in native content, without scripts and in print. The chooser must not collect a payment or record preferences; neither a compile nor a source merge is alpha acceptance.
