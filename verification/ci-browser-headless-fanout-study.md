# CI critical-path study: preserve every gate

Two detached alternatives, not applied to the active workflow or product PR. No change to coverage, installer policy, review requirements, runner account, user data, or public release. Continue exact verification of the currently active PR using its unchanged workflow.

## Observed timing, not claimed savings

In the exact successful #101 PR run 50128296078, desktop check took 228s (18:37:48–18:41:36). The five independent browser/static/fidelity/CMS results started three seconds later; the longest fresh WordPress job alone took 827s. On identical runner availability, dropping that wait could remove roughly the check’s 228s from the critical path; it could save less with account concurrency, resource contention and image pulls. The full original run still took 17m38s. In #100 exact PR browser run 154551416289, the duplicate package setup took 761s (18:14:16–18:26:57) before the browser tests could start. These are measurements of specific runs, not averages.

## Candidate A: run existing checks independently

The [dependency-only patch](ci-fanout-parallel-only.patch.txt) deletes exactly four dependencies on `check` so the downstream jobs can be queued independently. YAML validation proves each has its own checkout and uses no outputs or artifacts from `check`. Commands, six result identities (including two render matrix legs), timeouts, event shape, native compile, release checks and Drupal are unchanged. **Any red or missing gate still blocks squash.** The tradeoff is that test runners may spend time on a candidate whose separate fast check fails. Benchmark a safe exact draft before adopting; do not infer a hosted speedup from locally validated graph edits.

## Candidate B: remove the duplicate desktop SDK install from browser-only automation

The [headless-only patch](ci-browser-no-gtk-prototype.patch.txt) changes only the separate browser job. It retains its parent dependency, exact suite inventory, real Go API and Playwright runner. It replaces the redundant native GTK developer package bootstrap with the already-supported `server e2e` Go build mode under disabled CGO. The browser suite drives `bootstrap.Build` through its test bridge, which already simulates native-only bindings for those scenarios; it does not launch a native Wails window. Both actual Wails runtime jobs and the desktop compilation in `check` stay unchanged and required. There is no change to user computer access or final native acceptance.

Local actual red: the unmodified `e2e` tag plus disabled CGO cannot compile Linux Wails native pointer files. Do not simply delete GTK or turn off CGO under the old tags. Dependency-set comparison alone does not prove behavioral parity. Local full browser run: 201 of 204 actual Chromium cases had reported passes in the 19:09 UTC read, including private writer and cinematic gallery. The long Studio case, remaining cases and separate strict run were not yet finished; do not take this as a green full suite or hosted acceptance. Hosted Docker/runner parity and resource comparison still need an exact controlled run before adoption.

## Reproduce the static proof

[Validation script](ci-fanout-detached-probe.py.txt) parses the original workflow copied into an isolated scratch directory as `current.yml`, compares both independently generated variants, and refuses changes to unrelated jobs. It can optionally read exact #101 job metadata from `#101-jobs.json` to show the observed benchmark. Exact starting source is #102 draft d1b1bc7a96e13642551a2392c8487af70bfaca29 tree 16a282d21e3759cb8f30a454444317c2f44da4d4. Isolated patch results were d6afebc1db15445f34bb9d9ab6b631d24e2e5d16 for A and 6782d866cd8a43d03bbf1fd198bb39901abbb032 for B. Never apply either to a running gated revision. If the team chooses to evaluate the experiment, use a dedicated exact diagnostic and keep the real native gates.
