# Stock WordPress locale fixture: companion activation inconsistency

Observed on Studiora draft #49, exact 7b185a87ccafd2cb335f988bccea2263a4b0fd6a and exact base b1886279943fc2cb5c5ab54618b18faaaca3fc74.

- Push job 153688143750 installed stock WordPress 7.2 and verified the two localized URLs, draft privacy, and unrelated content. The subsequent companion probe returned rest_no_route (404). Inside that same HTTP-free CLI bootstrap, active_plugins did not contain the companion, its class was absent, hooks had run, and the route was not registered. No marker assertion ran on this locale fixture.
- PR job 153688045276 used the exact integrated tree, checked the same language fixture, and verified the companion is active and the contract is 2. Both stock Drupal jobs and the native Linux smoke passed. The normal portable WordPress and Woo checks remain separate.
- Candidate edits do not touch the companion plugin or its activation. The shell diff adds marker assertions only in the optional portable-content fixture path; the locale fixture enables a different option. This suggests an intermittent stock fixture activation state, not proof of a cause.
- No verification was removed or weakened. A targeted rerun request was rejected while the original workflow was still running; no rerun was started. After that run completes, rerun only the unchanged failed job once, verify the exact checkout and both behaviors, and record the receipt. If it repeats, inspect installation/activation state in the real disposable fixture and correct the fixture or product as evidence requires before integrating.

The one exact push rerun (job 153706477899, run 49872240069 attempt 2) passed multilingual output, privacy and active companion contract 2 without changes or weaker gates. The original root cause remains unproven.
