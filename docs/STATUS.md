# Status

_Updated 2026-12-12. M0 and M0.5 (CMS-neutral core) complete; M1 in progress (5 of 7 criteria closed; left: the recorded run in the native window, and an offline first boot)._

## Evidence

| Claim | Evidence | Kind |
|---|---|---|
| Design rules: vocabulary, references, safe URLs, lengths, one content slot, menu depth; issue paths equal preview paths | `go test ./internal/domain/design` | unit |
| Manifest rules incl. schema 2 and refusal of schema 1 | `go test ./internal/domain/project` | unit |
| WordPress target: block markup nests, attribute JSON is escaped like WordPress (`--`, `<`, `>`, `&`, quotes), text is HTML-escaped, menus inline with resolved permalinks, `theme.json` v3 from tokens incl. heading font, compatibility report | `internal/adapters/targets/wordpress` tests | unit |
| HTML target: every relative link of every page resolves inside the bundle; escaping; drafts excluded from export but in preview; preview marks; unsafe asset paths dropped | `internal/adapters/targets/html` tests | unit |
| HTML canvas and export apply explicit font roles, palette colors, button borders, link styles and content width from the design and schema 1 defaults | `TestTokenStyles`, `TestTokenStyleFallbacks` (HTML target) | unit |
| WordPress Global Styles map the same typography, color, width, button, link and gap defaults through theme.json | `TestThemeJSONDesignDefaults`, `TestThemeJSONDesignFallbacks` (WordPress target) | unit |
| Blank and Simple agree on sampled typography, colors, link and button styles, group and column spacing, and constrained widths across all shipped pages and two probe pages at 1280 px and 375 px. The exact exceptions are the WordPress admin toolbar from Playground auto-login and the core mobile navigation overlay. The test opens that overlay to compare the links. | `wails3 task verify:fidelity` (12 paired PNGs and computed-style JSON files in the logged output folder) | real browser, real WordPress on Playground |
| Static HTML ZIPs from `ExportAs` serve all four shipped pages and a test-only image page from nginx at both `/` and `/sub/`. All 60 HTTP link and asset checks return 200, both image copies decode, and the pages make zero external requests. Two `mailto:` links use the email handler. | `wails3 task verify:static` (per-starter JSON in the logged output folder) | filesystem, HTTP on real nginx, real browser |
| On all 10 served page locations, Tab reaches the skip link and Enter focuses the main landmark. Axe 4.11.1 reports zero violations at every severity and zero incomplete results for these pages. | `wails3 task verify:static` | real browser, automated accessibility and keyboard check |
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
| **One window** (ADR 0010): Studio opens in place of the list; "← Projects", browser Back/Forward and reload work; an edit made just before leaving is saved first; no second page ever opens | `task verify:e2e` | real browser |
| Leaving Studio stops the live site; quitting the app with a site running stops it and waits (a real container is checked before and after quit) | `TestLeavingStudioStopsLiveSite`, `task verify:server` | unit, real binary + runtime |
| A busy fixed port fails at once with "already in use" instead of a 2-minute timeout | `TestStartRefusesBusyPortBeforeLaunching`, `verify:live` | unit, real runtime |
| **Whole M1 path on the real app binary** in the browser shell (Wails server mode: real Wails runtime and bindings), Chromium: typed project path (relative and missing paths refused), one Studio tab per project, click-to-select and edit, **live preview boots (~75 s on an idle machine, several minutes while other checks run, Docker) and shows the edit, a second edit after refresh, the About page from the menu**, Stop, both exports; quitting the app leaves no container | `task verify:server` | real binary, real browser, real runtime |
| **A website's pages reach the live site**: front page shows the home page, `/about/` the About page; a page edit and a new page show on save; a removed page is gone (answers like any unknown URL, which Playground redirects to `/`) | `TestLivePreviewSitePages` (`task verify:live`) | real runtime, HTTP |
| Live builds carry pages, exports never do; theme projects mount no content | `internal/adapters/targets/wordpress` content tests, `TestLiveBuildCarriesSitePages`, playground args tests | unit, integration |
| A project location is never created: relative and missing parents are refused | `internal/application/projects`, `TestCreateRefusesMissingParent` | unit, filesystem |
| Companion 0.3.0 still installs and serves its status on fresh WordPress 7.2; exported themes work without it | `task verify:fresh` | HTTP on real WordPress |
| **Studio ribbon workspace (R0)**: File panel (project facts, live site, export, New project leaves Studio for the wizard), the region tabs, contextual Format and Editor tabs that follow the selection, unbuilt commands disabled with their plan item, command search, outline, device tabs, undo and redo; inserting elements after the selection | `task verify:e2e` (desktop layout); `insertNear`, `duplicate`, `findFirst` in `doc.test.ts` | real browser, unit |
| **General and Body on existing tokens (R1, R2 in part)**: choosing a heading font and a page background changes the canvas; an invalid content width is refused, then fixed; a font in use cannot be removed | `task verify:e2e`; `tokenUses`, `tokenSlug` in `doc.test.ts` | real browser, unit |
| **Menu editor (R5 in part)**: a link added in Menu › Menu items, pointed at a page and nested, shows on the canvas as a submenu link to that page, and goes away when removed; menu edits never nest deeper than three levels and keep the JSON as authored | `task verify:e2e`; `menus.test.ts` | real browser, unit |
| Page template per page (R6 in part) is stored as chosen and cleared back to automatic | `doc.test.ts`; HTML target and live content tests already cover rendering with it | unit |
| **Images (R13, Studio side)**: an image uploaded in Elements › Images is stored under a safe unique name, decodes on the canvas once inserted, and can be deleted only when unused; uploads must really be the image type their name says; SVGs with script, event handlers, `javascript:` or `foreignObject` are refused; assets are served on the canvas with the no-script CSP | `task verify:e2e`; `internal/application/studio` asset tests (real store and preview); `TestAssetsThroughAPI`; `TestAssetUses` | real browser, filesystem, HTTP (httptest), unit |
| Frontend builds; desktop binary compiles, links and opens its launcher window (Linux Mint 22.3, WebKitGTK 2.52) | `go build .`, manual launch | build, native window |

## Not yet proven
- **Studio in the desktop window (WebKitGTK).** `verify:server` proves the real binary, runtime and bindings in Chromium; the native window, its folder dialog, the single-instance lock and WebKitGTK rendering still need the recorded manual run.
- **Offline first boot** of the live preview is untried.
- **Docker mode uses host networking** (Linux; Docker Desktop needs it enabled).
- **A cold first boot on a slow or busy machine may exceed the 4-minute ready timeout**: Codex's fidelity runs timed out on cold Playground starts while other checks ran (it passed with a warm cache). Studio then shows the error panel; the timeout itself is not yet tuned or retried.
- Planned targets (WooCommerce, Drupal, Joomla) are listed only; choosing them is refused with their milestone.

## Bugs found by verification and fixed
- **Quitting the browser shell could leave a live site running** (found when stopping the app with your project's site up): Wails returns from Run on SIGTERM while its shutdown hook still runs, so the process could exit first. Shutdown now runs once and is waited for. `verify:server` used to stop the site before quitting, so it could not see this. It now quits with a site running and checks the container before and after.
- **Two browser checks run together deleted each other's traces** (found when `verify:e2e` ran during `verify:server`): Playwright empties its output folder at start, and both used `frontend/test-results`. Each harness now has its own folder (`PW_OUTPUT_DIR`).
- **Back stepped through canvas versions instead of leaving Studio**: each canvas reload added a browser-history entry (found by the new Back test). The canvas now reloads with `location.replace`.
- The canvas and WordPress used different site-title fonts and button shapes. Both now map the same token roles and explicit button styles. The browser check also caught WordPress paragraph margins overriding the shared layout gap, which the compiler now leaves to Global Styles.
- The HTML renderer nested page landmarks, and its skip link changed the URL fragment without moving keyboard focus. The main landmark now wraps the primary template content and receives focus on skip-link activation. Unit tests cover the shipped pages and an alternate nested template.
- **Pages built in Studio never reached the live site** (found by running the app): the live preview got only the theme, so the front page showed WordPress's sample post and menu links led nowhere. Live builds now carry the pages and the companion plugin syncs them.
- **A failing folder dialog did nothing**: the error was thrown away, so the button looked dead (found in the browser shell, possible on desktop too). Errors now show in the wizard.
- A typed or odd project location could have been created with all its missing parents. Missing and relative locations are now refused.
- A fixed live-preview port that was already taken failed only after a 2-minute timeout. The runtime now checks the port first.
- The live site was reported ready before Playground's blueprint had activated the theme (WordPress answers HTTP early). The runtime now also waits for the CLI's ready line.
- The file-writing tool decoded `-` escape sequences in Go source into literal `--`, which would have let a menu label end a WordPress block comment. Escapes are now built from a backslash constant, and a test asserts the escaped output.
- The validator joined child node paths with `.` while preview marks used `/`; issues could not select their node. One scheme now, with a test.
- Plugin starter personalisation corrupted block.json when a name contained a double quote. Fixed earlier, with a test.
- Zips were mode 0600. Now 0644, with a test.
