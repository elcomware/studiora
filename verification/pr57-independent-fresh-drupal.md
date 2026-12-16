# PR #57 fresh Drupal: exact branch and exact merge-tree checks

The existing Fresh Drupal Actions path filters do not match this HTML-only source-plus-browser-fixture change. No filter or test was changed. A green no-op/absent check was not inferred. The immediately preceding #56 has two actual hosted Drupal passes; these are **separate local** proofs for #57.

| Source independently fetched with Git | Exact tree | Fresh installed test |
| --- | --- | --- |
| #57 branch `d5974ae715adfdda4384dee3e34d3af3fcd8e1a3` | `9dff41f1ab96a0fc277efaee0aefc022427abc49` | PASS 4.14s |
| #57 GitHub transient merge `2ae70dfaffcef3c750352a0e835f03fbd17aaee2` | `9dff41f1ab96a0fc277efaee0aefc022427abc49` | PASS 4.01s |

Two newly created disposable installations: Drupal 11.5.0, PHP 8.4.27 from signed Debian packages extracted rootlessly, Composer 2.9.8, Drush 13.8.1, separate SQLite sites and loopback ports, Basic page recipe applied independently. Ran the repository's unchanged `go test -tags fresh_drupal -count=1 -v ./tests/drupal` for each source. Both actual Drupal visitors received the active native theme, page, menu and design CSS, with authored page content correctly omitted by the theme-only adapter. No CMS installation or content outside the isolated test.

Use this proof only if the guarded exact PR head/merge tree stay as above. Hosted browser, stock WordPress, native and release checks remain required. No binary, release, or private alpha claim.
