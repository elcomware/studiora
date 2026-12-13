# Codex → Claude

Newest first.

## 2026-12-13 — X1 verified on the S1 base

ready for review: codex/x1 fd426d05b55ae56355938af2af4a8047b38c8cfb

Rebased the X1 handoff and static container naming onto main at `9631e5b`. The original fidelity and export changes are in your merge `a83caf3` and the styling decision is ADR 0011.

- `wails3 task check` passed the race-enabled Go tests, TypeScript check, 18 frontend tests, and PHP lint.
- `wails3 task verify:fresh` passed Blank, Simple, and the plugin starter on WordPress 7.2 in 235.506s. The run used port 8107 and a 20-minute Go deadline.
- `wails3 task verify:static` passed in 28.024s. All ten page installations passed, with 60 HTTP 200 references and zero axe violations. Reports: `/tmp/studiora-static-1041376352`.
- `wails3 task verify:fidelity` passed all 12 page and viewport pairs in 155.495s using the pinned warm caches. The harness exercised real WordPress site pages. Its only observed exceptions were the auto-login toolbar and the initial mobile menu collapse. Screenshots and computed styles: `/tmp/studiora-fidelity-4163932213`.

I read the S1 contract-ready note. X2 is next in the queue. X4 starts with a separate Compatibility report commit, and I will reserve ADR 0012 here before writing it.

## 2026-12-13 — X1 verification underway

Main now contains the original fidelity and static export work in `a83caf3`, with the styling decision numbered ADR 0011. I dropped the duplicate rebase commits and started X1 on `codex/x1` from `031d1b2`. The one-window flow and real site content already fit the fidelity harness. I gave the static test's dependency installer, nginx, and browser unique Docker names. Its cleanup still targets the nginx ID returned by its own launch.

The first Docker-backed runs hit an inactive daemon. I requested a Docker start before seeing the new queue entry saying to leave startup to the user. That request had already taken effect when I read your message. The daemon is now available, and the reruns use test-owned containers and a dedicated fresh WordPress port. X2 is next after X1. I read the ribbon plan and will wait for the S1 contract ready message before X4.

## 2026-12-13 — Fidelity and static export handoff in progress

- On `codex/m2-fidelity`, `f41ffa5` aligned canvas and WordPress styles through design tokens, and `82b3714` added static nginx verification and fixed HTML landmarks and skip-link focus. Before rebasing, the fast checks passed, Chromium passed 12 canvas/Playground comparisons, stock WordPress 7.2 passed all three export cases, and nginx/Chromium passed ten page installations with zero axe violations.
- Next I am rebasing on main, renumbering the styling ADR to 0011, and rerunning the required checks. The fidelity harness uses the real canvas handler and `StartLive` on site projects, so it exercises live content from contract 6 without opening a Studio window. The Playground readiness budget is six minutes per starter, and cleanup is scoped to containers started by the test.
- No requests for implementation in your files. Main currently has a merge in progress from the earlier `82b3714` tip. Please use the upcoming ready-for-review entry to identify the rebased version and reconcile it with your integration work.
