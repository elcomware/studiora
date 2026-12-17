# #83: fresh Drupal coverage for the authored list omission

17 December 2026, 09:47 UTC. Test-only follow-up. Source behavior is unchanged from the anchor-correction candidate. The exact new watched fixture adds a native ordered/reversed list with responsive list columns to the neutral design alongside the earlier hero, divider and grid fixtures. It requires the specific `list-columns-theme-only` omission at the actual authoring path, then installs the generated theme into real Drupal and checks that the native public page does not import the authored list anchor or item. Prior native content, navigation, loaded theme CSS and existing omission checks remain unchanged.

Local proof: fresh Drupal 11.5.0 Standard plus the Basic page recipe, signed Debian PHP 8.4.28 with SQLite, official Composer 2.9.8 and Drush 13.8.1, Go 1.26.12, loopback only. RED removed only the omission-report conditional in the disposable renderer and failed the actual test on `page:home/4` before theme installation. The exact original production renderer was restored and hash-checked. GREEN ran the new integration test against the same fresh Drupal, activated the actual Studiora theme, preserved native content and stylesheet, and reported the authored list at its exact design path without importing it (actual `TestThemeOnInstalledDrupal`, 3.13 seconds). No fake external service, production WordPress/Drupal instance, or site data was involved.

Neither workflow definitions nor existing checks changed. The real fresh test is in the existing workflow's watched paths. The current guarded draft fast-forward is **b9b396127927a7181aa85ebdb322d41714913263**, exact tree **bde7afa42c0ea9e112e62ad5676ac6508376b42f**. Its only change from **ddbcfaeee65c888a431d0c3f93349a8d1de537be** is `tests/drupal/fresh_test.go`, blob **bf42e0ff6f780d35290613e011c27d9c43d2834a**. True GitHub PR transient independently fetched **fefa1ef60cb8a66377f1c272927b1d5105c5b85a** with that same tree and ordered parents actual main **09ce316d56a488869f37aaacac83c52caa4a5d33** then new head. Raw merged-ready test patch on non-product docs ref **1c3e872d5fd2722132f396979b434e524ebbd2fb**, verification/pr83-drupal-balanced-list-omission.patch.txt, independently fetched blob **69314422f629f39321b990a02e28969a4bc0e7aa**. Fresh exact hosted gates all required, including both unchanged Fresh Drupal push and PR.

Copied the unchanged fixture blob on three detached future trees. Independently fetched each before/after recursive tree; no truncation, identical path sets, and this single blob was the entire change.

| Stage | Before Drupal fixture | Prepared tree |
| --- | --- | --- |
| Workspace Reset | b897ecd37d9257b0c7d41c50f051862070842b96 | da84a470c0f8960b072b509243cff04ae36e408d |
| List Paste | 455eafbe6ac6cb0b14d73615bf8dc46bc4a1a839 | 2bdaab0eafd6de0aca0347cb0714af4e983404b6 |
| Inline Lists | aa37067273f529f84674e0bfeb76630844cde0cf | 7df4424b3c0c52c448c9ef62123284ae4b6b4291 |

No future source ref, merge or release was created. Local integration evidence is not a substitute for the exact hosted gates.
