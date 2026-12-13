# Working on Studiora

These rules apply to people and coding agents. Read [STATUS](docs/STATUS.md),
the [roadmap](docs/ROADMAP.md), the [architecture](docs/ARCHITECTURE.md) and
the [contracts](docs/contracts/README.md) first.

## Maturity over speed

- **Milestones close on evidence.** A milestone is done when its exit criteria
  in the roadmap pass and the evidence is in STATUS. "Compiles" is not done.
- **Be honest in the UI.** An unbuilt feature shows as unavailable, with the
  milestone that brings it. Never use a
  control that silently does nothing.
- **Say what kind of evidence you have.** A unit test, a component test, an
  HTTP check on a real WordPress, a real browser and the native desktop window
  each prove different things. STATUS says which one supports each claim.
- **Never weaken a check to get green.** Fix the cause. If a check is wrong,
  replace it with a stricter one and record why.

## Preserve user work

- Never write into a non-empty folder when creating a project. Never delete
  anything outside `.studiora/` without asking.
- Writes that replace a file (manifest, exports) go through temp file + rename.
- One window, one instance (ADR 0010): Studio replaces the project list and
  "← Projects" goes back. Never open two editors on the same draft.

## Architecture rules

- Dependencies point inward: `presentation → application → ports ← adapters`;
  `domain` imports nothing of ours. Only `internal/bootstrap` knows everything.
- Domain code has no filesystem, process, Wails or CMS dependency.
- **The core is CMS-neutral (ADR 0008).** `design/site.json` is the source of
  truth for sites and themes. Nothing outside `internal/adapters/targets/<cms>`
  may name a CMS. A new CMS is a new target adapter plus a registry line.
- A design feature a target cannot express goes into that target's
  `Compatibility` report. Never drop it silently.
- `Target.Compile` stays pure: no filesystem, network or clock.
- Plugins are code for one CMS: never offer to convert them.
- Theme and content stay separate on export (ADR 0005). A theme must work on a
  fresh CMS without the companion plugin; `task verify:fresh` proves it for
  WordPress.
- Contracts (`studiora.json`, `design/site.json`, the node vocabulary,
  `studiora/v1`, the preview URL) are versioned. Changes are additive, or bump
  the version and record it in `docs/contracts/`.
- After changing `internal/presentation/desktop`, run `wails3 task bindings`
  and commit the generated files. Never hand-edit `frontend/bindings/`.

## Verification

- Every Go file with logic has an adjacent test. Cross-cutting checks live in
  `tests/`.
- Before each commit: `wails3 task check`. Before closing a milestone or
  touching a target, export, starters or the companion plugin: `wails3 task verify:fresh`.
- Record significant decisions as ADRs in `docs/adr/`.
