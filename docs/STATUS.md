# Status

_Updated 2026-12-12. M0 and M0.5 (CMS-neutral core) complete; M1 in progress (2 of 5 criteria closed)._

## Evidence

| Claim | Evidence | Kind |
|---|---|---|
| Design rules: vocabulary, references, safe URLs, lengths, one content slot, menu depth; issue paths equal preview paths | `go test ./internal/domain/design` | unit |
| Manifest rules incl. schema 2 and refusal of schema 1 | `go test ./internal/domain/project` | unit |
| WordPress target: block markup nests, attribute JSON is escaped like WordPress (`--`, `<`, `>`, `&`, quotes), text is HTML-escaped, menus inline with resolved permalinks, `theme.json` v3 from tokens incl. heading font, compatibility report | `internal/adapters/targets/wordpress` tests | unit |
| HTML target: every relative link of every page resolves inside the bundle; escaping; drafts excluded from export but in preview; preview marks; unsafe asset paths dropped | `internal/adapters/targets/html` tests | unit |
| Every shipped starter compiles for every target and kind it serves | `internal/adapters/starters` tests | unit |
| Project store: refuses non-empty folders, cleans up failed creates, atomic writes (0644), revision conflicts, in-place tree sync, symlinks never read | `internal/adapters/fsstore` tests | filesystem |
| Zips: single root folder, deterministic, refuse paths outside the root, never replace a good zip on failure | `internal/adapters/archive` tests | filesystem |
| Create → load → save (conflict, validation) → preview refresh → Export as WordPress and HTML → live build and rebuild on save, wired with real adapters | `internal/application/{projects,studio}` tests (fake runtime) | integration |
| Preview handler: CSP forbids scripts, unknown projects and traversal get 404, POST refused | `internal/presentation/desktop` tests | HTTP (httptest) |
| Playground command line, mounts derived from the build folder, blueprint, readiness, process-group stop | `internal/adapters/targets/wordpress/playground` tests | unit, real processes (Unix) |
| Studio edit helpers are immutable and keep the document well-formed; TS vocabulary equals the Go vocabulary; wizard flow | `frontend/src/**/*.test.ts` | unit |
| A **website** (Blank) and a **theme** (Simple) compiled from the neutral design install, activate and render on **stock WordPress 7.2** (MySQL, Apache) without the companion plugin; every template and part parses into registered core blocks; Simple's menu links to `/about/`; no PHP errors | `task verify:fresh` | HTTP on real WordPress |
| A **plugin** project exports a plugin that installs, registers `<slug>/hello` and renders it on a page | `task verify:fresh` | HTTP on real WordPress |
| Companion plugin serves `studiora/v1/status` contract 2; anonymous gets 401 | `task verify:fresh` | real WordPress |
| **Live preview boots for real** (Playground 3.1.68 in Docker `node:24-slim`, as the user): the compiled theme is active and renders, a saved design change shows on the running site, no container is left behind | `task verify:live` | real runtime, HTTP |
| Readiness waits for the CLI's "Ready!" line: HTTP answers before the blueprint has activated the theme (found by `verify:live`) | `TestNotReadyUntilBlueprintFinished` | unit |
| **Studio in a real browser engine** (Chromium, Playwright 1.66 in Docker) driving the real Go services through an HTTP bridge that reuses the Wails binding IDs: wizard (planned CMSs disabled with their milestone), create, open Studio, click a heading and a button on the canvas to select them, edit text → autosaved to disk, invalid edit → not saved with the reason, add page + undo, mobile width, export dialog (planned target refused, HTML and WordPress zips with the compatibility report) | `task verify:e2e` | real browser, filesystem |
| Closing a Studio window stops its live site | `TestStudioClosedStopsLiveSite` | unit (fake runtime) |
| A busy fixed port fails at once with "already in use" instead of a 2-minute timeout | `TestStartRefusesBusyPortBeforeLaunching`, `verify:live` | unit, real runtime |
| Frontend builds; desktop binary compiles, links and opens its launcher window (Linux Mint 22.3, WebKitGTK 2.52) | `go build .`, manual launch | build, native window |

## Not yet proven
- **Studio in the desktop window (WebKitGTK).** `verify:e2e` proves the UI in Chromium against the real services; the native window, its file dialog and the real Wails bindings still need the recorded manual run.
- **Live preview from the Studio window.** `verify:live` drives the same services the window calls; nobody has clicked the button yet. Offline first boot is untried. Docker mode uses host networking (Linux; Docker Desktop needs it enabled).
- **Static HTML export on a web server.** Links are checked in unit tests; no server has served an export yet.
- Planned targets (WooCommerce, Drupal, Joomla) are listed only; choosing them is refused with their milestone.

## Bugs found by verification and fixed
- A fixed live-preview port that was already taken failed only after a 2-minute timeout. The runtime now checks the port first.
- The live site was reported ready before Playground's blueprint had activated the theme (WordPress answers HTTP early). The runtime now also waits for the CLI's ready line.
- The file-writing tool decoded `-` escape sequences in Go source into literal `--`, which would have let a menu label end a WordPress block comment. Escapes are now built from a backslash constant, and a test asserts the escaped output.
- The validator joined child node paths with `.` while preview marks used `/`; issues could not select their node. One scheme now, with a test.
- Plugin starter personalisation corrupted block.json when a name contained a double quote. Fixed earlier, with a test.
- Zips were mode 0600. Now 0644, with a test.
