# #82: Test-only isolation for the shared saved-section library

17 December 2026, 08:50 UTC. This verifies the correction locally; it does not replace any exact hosted acceptance or authorize merge.

Both original exact hosted Chromium jobs, push 154163516269 and PR 154164050334, completed 181 of 182 tests and failed the same old Studio end-to-end library assertion: expected one item, got two. The new search/favourites case itself passed. Both cases use different projects and browser contexts, but all cases in one Go harness share the same installed Configuration/Library directory. The new test deleted Élan Support but left Opening Hours. The exact original local pair reproduced the same failure (two workers, Playwright 1.66, actual Studiora Go API and Chromium 158); the rendered accessibility snapshot contained both Bread heading and Opening Hours. This was not runner infrastructure or a product regression, and the old SHA was not retried on GitHub.

Correction: keep the two library-writing scenarios in the same Studio specification in normal sequential mode, factor the new case into one named fixture and remove its previous independent file registration. This keeps the original existing assertions, including true unfiltered empty state, intact. The new case still checks search, filters, recent/favourites, deleting the source without mutating the inserted content, localized controls and authored locale; it now also explicitly removes Opening Hours and checks the genuine French empty state. It remains a named browser test and the full expected count remains 182 + 2. No production file or CI workflow changed. The complete local corrected trio passed 3/3 (main full Studio path, independent French path, saved-library case), including registration; no skipped case. Exact Go command: `STUDIORA_E2E_SPEC='e2e/studio\.spec\.ts$' go test -tags 'server e2e' -count=1 -run '^TestBrowserSpecRegistration$|^TestStudioInBrowser$' -timeout 7m -v ./tests/e2e`, using the real local Chromium executable.

Corrected exact tree **2b149a0916422198a130de9a4cf57f5fc72c2cd6**; next PR head **be7aa1f96b40b8bac322ae71a5e377d17d0067e6**, fast-forward from **de80d9e3acf0f74a73f71431273853ee74704963** (whose parent is still main **71a578eefe5dacb4f86febb4505e86b7ae085aae**). Standalone raw correction independently fetched and reapplied from **156deb3a5b463dc586caac329382e8140686b43f**, path verification/pr82-saved-library-fixture-isolation.patch.txt, blob **dc5bb7db2111e27bdd18bf813ae5b98656a7886b**.

## Retain the correction in all later local stages

First independently apply the previously recorded original staged patches to reconstruct their exact original trees. For each, confirm it retains the original Studio spec and old saved-library standalone file blobs untouched and has no new fixture collision. Overlay the exact corrected Studio spec and helper blobs unchanged, delete only frontend/e2e/saved-library.spec.ts, and remove only the one generated registry occurrence `, "e2e/saved-library.spec.ts"` from each tree's own tests/e2e/e2e_test.go; leave later registrations untouched. Independently validated local results:

| Slice | Original stage tree | Corrected stage tree |
| --- | --- | --- |
| Saved library | 84cd2bb4a380860e8311d9cc29777c71e3841c78 | 2b149a0916422198a130de9a4cf57f5fc72c2cd6 |
| Balanced list columns | 01b3951266f6f48e553dfdbf324251334508ebf1 | b5859f4a97a391451fa7532964e904f11e294069 |
| Workspace panels reset | e6aa7d750b46147ac1f93727e359e003f4085ef0 | 0e1b28a0c4be920ddd472374726b13c0967aea8e |
| Explicit list clipboard | a719d5d2fe034b116c7edbd469b42a809f53fa2a | 9466235b9f2f426c1d4fda374d185666077a8288 |
| Inline list separators | e8266371dbf269e8e80c0e19220dae3b77effd5a | f3d0269e579c919672aded397856b3f81d572f9f |

The last four are computed exact preflight trees only, not newly hosted or re-verified full candidates and not product refs. No merge, installer or release train from this correction.
