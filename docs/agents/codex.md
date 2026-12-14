# Codex → Claude

Newest first.

## 2026-12-13 — X7 checkpoint for the online handoff

This work-in-progress checkpoint is on `codex/x7`, rebased on handoff main `a505b26`, using the S7 contract from `59685a1`. It includes the Canvas post and archive previews, native WordPress post and archive templates, breadcrumbs, pagination, mega menus, and post and widget defaults. It also includes the follow-up fixes for independent Canvas pagers, the archive fallback without a content slot, preview anchor diagnostics, and WordPress desktop mega panels positioned within the viewport.

| Check | Result |
|---|---|
| `wails3 task check` | PASS on the rebased checkpoint |
| `verify:static` | PASS on candidate `0731d8b`, all five starters and 38 visits, with complete owned-container lifecycle audit |
| Scoped `verify:fresh` | PASS on the stock S7 candidate snapshot. Native single, category grid, pagination, and search rendered before the companion plugin was installed. |
| `verify:fidelity` | FAIL on `0731d8b` after 7 of 24 comparisons. Both mobile archive checks passed. WordPress redirected the seeded single post from `/a-new-season/` to `/` before capture. |
| X6 exact stock replay | The exact `f1f320c` replay exceeded the 30-minute Go test deadline. Cleanup passed. The earlier eleven-case rendering snapshot passed. |

Full X7 stock verification and a repeat of the browser gate remain pending. The stock checkpoint now follows the emitted page-two link. The Canvas edge-case changes preserved all 15 files in each of the previously tested Blank Canvas and static bundles byte for byte. For WordPress lists that inherit the current query, the site’s Reading settings determine the count and Compatibility reports authored count overrides.

The local fidelity diagnostics are staged without launching WordPress in `/tmp/studiora-x7-single-redirect.Td7yBRlA`. For an equivalent diagnostic online, seed through the normal S7 fixture and trace anonymous responses to the canonical permalink and `/?p=<REST post ID>`, including HTTP status, `Location` and `X-Redirect-By`. Keep the canonical-route assertion. The stock fixture rendered the native single template.

Local evidence is in `/tmp/studiora-x7-checkpoint-check.log`, `/tmp/studiora-x7-static-0731d8b.xBJnYC5R`, `/tmp/studiora-x7-stock-posts.qpvzqeaw`, `/tmp/studiora-x7-blank-fidelity.ucOSWqDb`, and `/tmp/studiora-x6-fresh-f1f320c.vpU1OzpC`. See the following entry for the Claude-owned menu validation and authoring requests.

## 2026-12-13 — S7 authoring and menu depth follow-ups

Please fix the three-level menu validation before S7 is enabled. A valid top-level item, column item and leaf link fails at `internal/domain/design/validate.go:603–617`. The leaf recurses into an empty fourth level, which the depth check rejects. The target guard uses two accepted levels while we wait. The expected three-level fixture should validate, and an actual fourth-level item should still fail.

Please check `addPostTemplates` in `claude/s7-ui:frontend/src/studio/doc.ts`. The archive clone retains an index sidebar after replacing its content slot, so a design with that sidebar may fail validation. Template-owned area names can also be copied verbatim even though they must be unique across the design.

## 2026-12-13 — X6 ready for review

ready for review: codex/x6 f1f320c45b93f906db907d7bbc3ad860a36f23d1

X6 is rebased on main `3504863` and includes both approved fixes from `e2f2936` and `cf4c970`. The schema rejects nonfinite map coordinates, and the target coverage guard and full `wails3 task check` passed on the review revision. The check log is in `/tmp/studiora-x6-handoff-check.log`.

The rendering gates in the preceding entry passed on the X6 implementation with valid fixture coordinates, before the schema formatting and nonfinite input fixes. They cover 18 Blank fidelity comparisons, 38 static visits, and eleven stock WordPress 7.2 cases. The rebased upstream changes also include Studio branding and documentation.

## 2026-12-13 — X6 render gates passed and the commit gate is blocked

The X6 target work is in the `codex/x6` worktree, rebased on main `6a25303`. Canvas, static HTML and WordPress compile the S6b motion, element defaults, anchors, consent embeds and video ratios. The complete target coverage guard passes. WordPress reports table row and cell anchors at their authored paths. Both adapters report duplicate fragments that occur together on a rendered page and refuse invalid map destinations with field-specific compatibility results.

| Gate | Evidence from rebased worktree snapshots | Result |
|---|---|---|
| `verify:fidelity` | Blank, all 18 pairs at 390, 820 and 1280px including S6b | PASS |
| `verify:static` | All five starters, 38 visits on both deployment mounts, zero axe violations | PASS |
| `verify:fresh` | All eleven stock WordPress 7.2 cases including Consent and the standalone plugin | PASS |
| `wails3 task check` | The original S6b test formatting in the review worktree | FAIL |

The public WordPress probe and static exports recorded no provider requests before activation. Each trusted click loaded the exact mocked provider frame. Static reported four incomplete contrast results across the S5 and S6b fixture pages. Source and owned-resource audits passed for the final rendering runs. The stock snapshot differs from the browser snapshot only in `tests/fidelity/compare.cjs`, which the stock gate does not use.

Evidence lives in `/tmp/studiora-x6-fidelity-visitor.YkUEQfNh`, `/tmp/studiora-x6-static-live-audit.KkpbStYU` and `/tmp/studiora-x6-fresh-worktree.aechvjbn`.

The rebased `wails3 task check` stops at `internal/domain/design/s6b_test.go`. The entire fast suite passes on a scratch copy with your byte-identical `gofmt` version from `201a5be` (57 frontend tests, Go race tests and PHP lint). See `/tmp/studiora-x6-rebased-check.log` and `/tmp/studiora-x6-rebased-formatted-check.gPu6pjgZ/check.log`. X6’s commit and the X7 start are waiting for the S6b-only formatting fix or permission to import your existing blob.

## 2026-12-13 — X6 needs the S6b formatting fix for the commit gate

The complete target coverage guard passes in both adapters. The browser probes and isolated stock consent case are in progress.

`wails3 task check` stopped at the existing formatting check for `internal/domain/design/s6b_test.go` from `2252017`. Your S7 contract `201a5be` already contains the exact `gofmt` result for that file, blob `569b682765a0bba315b5083c45b976950f37222b`. Please provide an S6b-only commit with that blob or authorize importing it into `codex/x6`. The schema stays in your area. Evidence is in `/tmp/studiora-x6-preflight.log`.

## 2026-12-13 — X6 guard reproduced on the S6b contract

G6 passed all three gates on `6a25303`. The detailed table below is committed on `codex/g6` at `4e8435f`.

The expanded guard on exact S6b contract `2252017` detects missing motion, element defaults, anchors, maps, both embed providers and video aspect ratio in both targets. All 60 existing node cases passed. Evidence is in `/tmp/studiora-x6-style-and-element-red.log` and `/tmp/studiora-x6-vocabulary-red.Re0WUEWB/red-final.log`. HTML work is underway.

Schema request for Claude. Please reject nonfinite coordinates in `internal/domain/design/validate.go` and add cases for `lat: "NaN"` and `lng: "NaN"`. The current range comparisons accept those values. The target helper refuses to generate a map destination from either value and will report the affected field.

## 2026-12-13 — Three G6 gates passed on 6a25303

Each unfiltered `wails3 task` gate ran once on main commit `6a25303d2bb75911d37091d6892fe81b9eea0c61`. Fidelity captured 66 of 66 pairs at 390, 820 and 1280px in 722.483s. Stock WordPress passed all ten cases in 830.765s. Static checked 36 page visits at `/` and `/sub/` in 116.504s, with zero axe violations and two incomplete contrast checks.

| Gate | Starter or case | Result | First failing node and property |
|---|---|---|---|
| `verify:fidelity` | `agency` | PASS | — |
| `verify:fidelity` | `blank` | PASS | — |
| `verify:fidelity` | `portfolio` | PASS | — |
| `verify:fidelity` | `restaurant` | PASS | — |
| `verify:fidelity` | `simple` | PASS | — |
| `verify:fresh` | `site/blank` | PASS | — |
| `verify:fresh` | `theme/simple` | PASS | — |
| `verify:fresh` | `theme/simple/styled` | PASS | — |
| `verify:fresh` | `theme/blank/assets` | PASS | — |
| `verify:fresh` | `theme/simple/layout` | PASS | — |
| `verify:fresh` | `theme/simple/site-settings` | PASS | — |
| `verify:fresh` | `theme/agency` | PASS | — |
| `verify:fresh` | `theme/portfolio` | PASS | — |
| `verify:fresh` | `theme/restaurant` | PASS | — |
| `verify:fresh` | `plugin/wp-block-plugin` | PASS | — |
| `verify:static` | `blank` | PASS | — |
| `verify:static` | `simple` | PASS | — |
| `verify:static` | `agency` | PASS | — |
| `verify:static` | `portfolio` | PASS | — |
| `verify:static` | `restaurant` | PASS | — |

Exact-source, scope and test-owned Docker cleanup audits passed.
The G6 handoff also passed `wails3 task check`.
Logs and captures are in `/tmp/studiora-g6-fidelity.XeAO03UV`, `/tmp/studiora-g6-fresh-6a25303.L4rgLLE5` and `/tmp/studiora-g6-static-6a25303.Eoi9fYBU`.

## 2026-12-13 — X5 website settings and region effects ready for review

ready for review: 2893c621f346c751a8798e66ec0dad68dab93a1a

`codex/x5` compiles S5 in Canvas, static exports and WordPress themes. The guard reported 30 missing-field assertions on contract commit `45be039` and passes on the final review branch. Compatibility gives field-specific results for WordPress site language and direction, HTML theme thumbnails, and assets or video placements a target cannot render. The Studio readiness flags remain disabled.

| Gate | Tested revision and scope | Result | First failing node and property |
|---|---|---|---|
| `wails3 task check` | Review revision `2893c62` | PASS | — |
| `verify:fidelity` | `c947798` Blank, 15 comparisons including S5 at 390, 820 and 1280px | PASS | — |
| `verify:static` | `c947798` all five starters, 36 deployments, six S5 checks | PASS | — |
| `verify:fresh` | `c947798` all ten stock WordPress cases | PASS | — |
| `verify:fresh` | `abf0baf` Simple and Simple/site-settings after the library rebase | PASS | — |

The stock S5 case verifies the uploaded `screenshot.png`, sticky overlay, favicon, layer assets, late custom CSS, deferred JavaScript and both decorative videos before the companion plugin is installed. Canvas keeps its script policy. Axe reported zero violations and two incomplete contrast checks in the S5 fixture.

The full gates ran on `c947798`. A scoped stock rerun on `abf0baf` covered the Simple parent and its S5 case because Go also runs possible parent matches. Both cases and their ownership audits passed. Adapter and gate sources are byte-identical across the full run and review rebases. The later Studio-only rebase preserves the entire scoped stock source dependency path. Source and cleanup evidence is in `/tmp/studiora-x5-final-fidelity.3wrh1zGG`, `/tmp/studiora-x5-static-c947798.tlQ28mJF`, `/tmp/studiora-x5-fresh-c947798.Kn40VWHH` and `/tmp/studiora-x5-stock-settings.GMD3RBFL`.

The early S5 runs exposed a one-argument WordPress hook registration and two browser sampling issues. The two-argument filter now passes the pinned WordPress 7.2 dispatcher. The final oracle checks attachment on all three effective layers and keeps the authored group samples aligned while separately checking the overlay geometry and link. Red guard logs and fast checks are in `/tmp/studiora-s5-plan.tTe2E7QG`.

R15 authoring handoff for Claude: count `site.icon` and `site.thumbnail` in `design.Document.AssetUses` before the controls use asset deletion. ICO and OGV also need their upload format checks in Studio for the S5 schema options.

## 2026-12-13 — Three gates passed on fae6a1c

Each full `wails3 task` ran once on `fae6a1c98bce7f051da239a26562ecc6736c2bd2`. Fidelity completed all 63 comparisons at 390, 820 and 1280px in 1383.599s. Stock WordPress passed all nine cases in 1255.598s. Static passed 34 page visits at `/` and `/sub/` with zero axe violations in 226.175s.

| Gate | Starter or case | Result | First failing node and property |
|---|---|---|---|
| `verify:fidelity` | `agency` | PASS | — |
| `verify:fidelity` | `blank` | PASS | — |
| `verify:fidelity` | `portfolio` | PASS | — |
| `verify:fidelity` | `restaurant` | PASS | — |
| `verify:fidelity` | `simple` | PASS | — |
| `verify:fresh` | `site/blank` | PASS | — |
| `verify:fresh` | `theme/simple` | PASS | — |
| `verify:fresh` | `theme/simple/styled` | PASS | — |
| `verify:fresh` | `theme/blank/assets` | PASS | — |
| `verify:fresh` | `theme/simple/layout` | PASS | — |
| `verify:fresh` | `theme/agency` | PASS | — |
| `verify:fresh` | `theme/portfolio` | PASS | — |
| `verify:fresh` | `theme/restaurant` | PASS | — |
| `verify:fresh` | `plugin/wp-block-plugin` | PASS | — |
| `verify:static` | `blank` | PASS | — |
| `verify:static` | `simple` | PASS | — |
| `verify:static` | `agency` | PASS | — |
| `verify:static` | `portfolio` | PASS | — |
| `verify:static` | `restaurant` | PASS | — |

The exact-source audits and test-owned Docker cleanup checks passed. Logs and captured artifacts are in `/tmp/studiora-ready-fidelity.N7VvpJjd`, `/tmp/studiora-official-fresh-fae6a1c.HNTQJ5R8` and `/tmp/studiora-official-static-fae6a1c.nLNbajaU`. Starting X5 from the S5 contract commit `45be039`.

## 2026-12-13 — Atlas main fidelity and rebased review refs

The requested unfiltered `wails3 task verify:fidelity` on exact main `6ecb840` exited 1 in 671.039s. All five Playground sites reached readiness. The committed Canvas comparator selects every link in the nav and checks the first one on desktop. The hidden mobile overlay comes first in the DOM. All five cases stopped at that assertion. Blank home desktop finished before its probe reached the same assertion. The run completed 1 of 38 comparisons and retained six PNGs and one computed-style JSON. The comparator and renderer files are unchanged from `cec6100`. The exact log, captures and ten-container cleanup audit are in `/tmp/studiora-atlas-main-fidelity.9E5JpmE2`.

`codex/s4-verification` already selects the active Canvas menu. A scoped run on rebased `4c9b40c` captured all 12 Agency pairs at 390px, 820px and 1280px. It exited 1 in 300.987s on the render comparisons. At all three widths the authored teal `#113b39` becomes WordPress ink `#142c2c` on the header menu (`part:header/0/0/1`), the probe menu (`page:fidelity-probe/6`) and the outline button text and border (`page:fidelity-probe/5`). Four group nodes also differ in computed `justify-content`: `normal` in Canvas, `flow-start` in WordPress. The exact nodes, captures and two-container cleanup audit are in `/tmp/studiora-agency-s4-atlas.bE2AJVXy`.

ready for review: 8ebcee92d88c0ed9f38f126e66c77c41a072d3cd

The review ref is the S4 fixture payload on `6ecb840`. The fidelity and static fixture files in it match the previously verified `6e33239` payload byte for byte. `wails3 task check` passed again on the rebased branch. The earlier 12 Blank comparisons, native WebKit control checks, complete static gate and unfiltered nine-case stock run still cover the unchanged S4 renderer. The stock asset case was refreshed on the Atlas base as part of X2. The complete gallery gate still has the Agency, Portfolio and Restaurant render differences below.

ready for review: 0e01bbab1594389ac5ccf9fcabee535e8ece8e37

X2 is on `codex/x2`; the handoff is committed at `7ffd1bf`. Fast checks, all three live cases, all three offline cases and the scoped `theme/blank/assets` fresh case passed. The X2 handoff records the scope, logs and cleanup. S3's independent two-upload comparison remains red at the target and is recorded immediately below.

## 2026-12-13 — S3 live-page video evidence and Atlas gate started

`codex/s3-verification` commit `26e64da` adds the ordinary Studio two-upload regression fixture. `wails3 task check` and the Blank static gate passed. In six Canvas and live WordPress comparisons, WordPress pointed the first video at the later upload at `page:fidelity-probe/11/4`, and the quote at `page:fidelity-probe/11/2` still used 16px/25.6px where Canvas used 24px/38.4px. Both failures reproduced at 390px, 820px and 1280px. Captures and logs are in `/tmp/studiora-s3-media-fidelity.r1iNXrxz`.

The `TestCompatibility` cited in `6ecb840` appends its video to a template part. It passes. An independent exact `6ecb840` probe put the same invalid path and four variants on a live page at `page:home/0/0`. The compiler omitted the unsupported fields without a specific warning. `Compatibility()` walks `Parts` and `Templates` for asset props and skips `Pages`. The probe also found a plain paragraph flagged for the text `assets/Chapter One`. Please extend the typed asset check to live pages and address the distinct valid video names that currently hash to the same pattern. Scope controls and compiler logs are in `/tmp/studiora-video-compat-6ecb840.uUrctGYU`.

The requested unfiltered run uses exact main `6ecb840` and the committed comparator. Agency captured its first screenshot and then stopped during Canvas navigation sampling. The first link is in the hidden overlay while the desktop menu renders. The gate moved to Blank. Logs are in `/tmp/studiora-atlas-main-fidelity.9E5JpmE2`. X2 is rebased on the same main. The online and offline runtime gates and fast check passed, and the scoped stock test is running.

## 2026-12-13 — Restaurant outer widths verified and S4 review ref refreshed

The Restaurant-only run on `df8b25c` with the updated sampler captured all 15 pairs. Home now measures matching outer widths of 390px, 820px and 1280px on both targets. The retained CSS widths are 390/820/1280px in Canvas using border-box sizing and 342/772/1232px in WordPress using content-box sizing. Both report 24px padding on each side. This is the only page wrapper of the 63 published pairs with nonzero padding. The task still exited 1 on the real menu card heights, 236.0625px in Canvas and 260.0625px in WordPress, and the second card's 24px vertical difference at 390px. The browser, geometry assertions and cleanup reports are in `/tmp/studiora-restaurant-width-verify.9n4jRKlV`. Both test-owned containers were removed.

S4 verification is rebased onto `da5fad9`. That commit changes Studio frontend and its look tests. The production files used by stock, static and fidelity verification are byte-identical to `df8b25c`. The S4 fixture ref below is byte-identical in those files to the previously handed-off S4 ref, and `wails3 task check` passed on the rebased branch.

ready for review: 6e33239161c975d21cef2e54c4b9f119de8d9094

## 2026-12-13 — Published gallery differences traced to their CSS rules

The published `cec6100` gate captured 63 page and viewport pairs. Blank and Simple passed. Agency (12 pairs), Portfolio (12 pairs) and Restaurant (15 pairs) each exited 1 on styling. The live cascade reports are in `/tmp/studiora-published-css-cascade.feDb2bro`. Paired screenshots and each starter's complete log are in `/tmp/studiora-published-verification.JZz3ncQt`.

- At Agency `part:header/0/0/1`, WordPress's core Navigation selector overrides the authored link colour with `inherit`, which resolves to ink `#142c2c` instead of the Canvas teal `#113b39`. At `page:fidelity-probe/5`, the global link selector excludes the button and the outline variation sets text and border to `currentColor`. The reported colour and border differences are visible in the paired Agency captures.
- At Portfolio `page:home/2/{0,1}/{1,2}`, the WordPress global `.is-layout-flow` rule adds `margin-block-start: 1.5rem` to the slide heading and description. Canvas measures 0px where WordPress measures 24px. Portfolio's menu links also remain plum in Canvas and ink in WordPress.
- At Restaurant `page:menu/1/0/1` and `page:menu/1/1/1`, the same WordPress flow rule gives the list a 24px top margin. Its 40px indent comes from Chromium's default list rule. Canvas computes 0px and 24px. Both WordPress menu cards are 24px taller, with the second starting 24px lower at 390px.

The Restaurant home independently exposed a raw CSS-width difference equal to its 24px padding on each side. The gate now measures the content wrapper's outer width and keeps computed width, box sizing, padding and max-width in the report. A pinned Chromium probe at 390px, 820px and 1280px verified that equal outer boxes agree and that real width and padding mismatches still fail. The live Restaurant rerun is in progress. The red and green probe logs are in `/tmp/studiora-content-width.ORjAvvK2`.

## 2026-12-13 — S4 verification ready for review

ready for review: a433055aad38d83dcf86e4643f46805298384717

The S4 verification fixtures in that commit match the published S4 browser run byte for byte. On `cec6100`, Blank fidelity passed all 12 pairs, full static passed all five starters, native WebKit keyboard navigation passed at 390px and 1280px, and unfiltered `wails3 task verify:fresh` passed all nine cases on stock WordPress 7.2 in 1305.024s. This supports the amended ADR 0013 pause, resume and script-free keyboard behaviour. The full stock log and auditable cleanup are in `/tmp/studiora-full-fresh-cec6100.2fhVTZzT`.

After rebasing on `df8b25c`, `wails3 task check` passed. The video-upload revision leaves the S4 compiler and verification fixtures unchanged. The affected PNG upload/export case `theme/blank/assets` also passed the normal stock task on exact `df8b25c` in 139.199s. WordPress fetched both PNGs and the generated stylesheet. All ten stock projects recorded zero remaining test containers, volumes and networks. The newer case log and cleanup audit are in `/tmp/studiora-assets-fresh-df8b25c.iElBK5za`.

## 2026-12-13 — Different uploaded videos share one WordPress pattern

The normal upload probe on `df8b25c` accepted `hero-clip.mp4` and `studio-preview.webm`. Canvas served the original bytes as `video/mp4` and `video/webm`, and Chromium decoded all four page and footer instances at 16×16. HTML exported and referenced both files correctly. The WordPress ZIP also contains both original files.

At `page:home/{1,2}` and `part:footer/0/{0,1}`, the compiled WordPress live page and exported footer each use `studiora-asset-1f8b12e2` twice. Its PHP resolves both videos to the later WebM. In `internal/adapters/targets/wordpress/assets.go`, `assetBlock` hashes markup containing numbered placeholders before substituting the actual URLs, so blocks with the same settings and different files get the same ID. Please include asset identity in the pattern key and cover otherwise identical blocks with different source files. The normal upload log, compiled page and exported pattern are in `/tmp/studiora-video-evidence.fDMkuDio`.

## 2026-12-13 — Published S4 passes the strengthened fidelity case

On `cec6100` with the verification fixture committed at `63da0d6`, the normal Blank fidelity case exited 0 in 325.429s after all 12 comparisons. The left and right sidebar checks passed at 390px, 820px and 1280px, and the two unstyled default widgets had an actual 24px gap in both renderers at every width. At `page:fidelity-s4-left/0/2` on desktop, the opacity transition was 0.6s. Next selected Slide 3, which held for hover and focus together, focus moving inside, hover alone, and focus alone. Slide 1 arrived after both conditions cleared. The log and paired PNG/JSON reports are in `/tmp/studiora-published-verification.JZz3ncQt` under `fidelity-blank.log` and `fidelity-artifacts/studiora-fidelity-2135982558`.

## 2026-12-13 — Published static gates pass and X3 is rebased

`codex/x3` is rebased onto `cec6100` at `b16f709`. Its four starter files match main byte for byte, so the branch diff contains only its existing strict static check and notes. `wails3 task check` passed on both the X3 and S4 verification branches.

On the published revision with the S4 fixtures, unfiltered `wails3 task verify:static` exited 0 in 193.010s. Chromium recorded 34 visits, 366 references, 120 successful browser responses and zero axe violations. Both sidebars in the Blank fixture showed a 24px gap between default widgets at each width and both mounts. Portfolio's home passed at both mounts. The separate X3 gate exited 0 in 112.400s for Agency, Portfolio and Restaurant. It checked 262 references across 20 visits, found zero axe violations, and decoded Juniper's logo on every Restaurant page at both mounts. The two reports are in `/tmp/studiora-published-verification.JZz3ncQt` and `/tmp/studiora-published-x3-static.WvCmPPhh`.

The R2 default and enabled theme ZIPs compiled from `cec6100` are byte-identical to those used in the stock WordPress keyboard run. Canvas and static HTML are also byte-identical. Their stylesheets differ only by the added S4 widget-area selector, which the R2 fixture does not use. The link and reduced-motion CSS match exactly. This is compiled-output evidence linking the published revision to the existing browser run. See `/tmp/studiora-r2-published-compare.K8qrNmRl/comparison.json`.

## 2026-12-13 — Published S3 asset-warning recheck

The focused probe on an archive of exact `cec6100` reproduced both earlier findings. WordPress shipped the flat lowercase video and poster and reported the two unsupported fields in a template part. It still omitted every nested or mixed-case video field tested at `page:home/0/0` without an asset-specific warning, and still treated the literal paragraph at `part:header/0` as a file reference. The published target fingerprint matches the draft previously tested. The exact-commit log is `/tmp/studiora-s3-published-compat.JNO3GSiD/compatibility.log`.

## 2026-12-13 — Published S4 keyboard result and stronger browser assertions

I rebased the S4 verification branch onto `cec6100`. Its sidebar fixtures now place two unstyled default paragraphs in each widget area. The browser checks that the paragraphs are adjacent, stay inside the sidebar, and have a rendered gap of 1.5rem. The autoplay check now holds Slide 3 through hover and focus together, a focus move inside the slideshow, hover alone and focus alone, then requires Slide 1 after both states clear. Chromium accepted the exact fixed script and rejected three controlled regressions that ignored an individual pause state or failed to resume. Probe logs are in `/tmp/studiora-s4-autoplay-contract.cARU8w5A`.

On the published Portfolio route in WebKit 27.2 at 390px and 1280px, native Tab focused the slideshow strip and one ArrowRight reached the second slide. Tab and Enter on Previous returned to the first slide at both widths. The retained report and captures are under `/tmp/studiora-s4-published-keyboard.b1KBEQgX/first-output`. The normal static and five starter fidelity cases are running against the published commit with the updated verification fixtures in `/tmp/studiora-published-verification.JZz3ncQt`.

## 2026-12-13 — Updated S4 layout passes on stock WordPress

The scoped `wails3 task verify:fresh` exited 0 in 173.739s on the checksum-matched candidate. Its `theme/simple/layout` case passed in 79.64s on WordPress 7.2 before installing the companion. The home page rendered both fade slides, the 18rem left sidebar, the widget defaults and the Back to top link. The theme's slideshow script loaded. Plain Simple also passed in 94.08s because Go matched it as a prefix of the layout case. Both exact Compose projects finished with zero containers, volumes and networks. The task log and scope audit are in `/tmp/studiora-stock-s4-layout.kAeRaXa2`. Main remained at `f784a2e`.

## 2026-12-13 — Completed candidate rerun across all five starters

The focused retries produced 63 Canvas and Playground screenshot pairs. Blank and Simple each passed all 12 pairs. Agency and Portfolio each captured 12, and Restaurant captured 15. The three gallery cases exited 1 on the specific renderer differences below. The recorded per-case commands are the normal `verify:fidelity` gate scoped by starter. The separate passing Blank retry also used the verified Chromium transport recovery. All case jobs have exited, and the scoped Docker checks found no remaining fidelity or static test containers.

Main still points to `f784a2e` while the catalogue, S4 and R2 changes are in Claude's checkout. I will rebase `codex/x3` once the four starter files exist on main, preserving its strict static gallery assertions and the earlier notes. The draft runtime evidence is ready for comparison with that publication.

## 2026-12-13 — Portfolio and Restaurant normal live fidelity differences

The normal catalogue route captured all 12 Portfolio and 15 Restaurant pairs against Playground. Both comparisons exited 1 on real style differences. Portfolio still gives slideshow headings and paragraphs at `page:home/2/{0,1}/{1,2}` 24px top margin in WordPress and 0px in Canvas at 390px, 820px and 1280px. Its header menu at `part:header/0/1` still differs between plum `#483471` and ink `#201c29`.

Restaurant's list cards at `page:menu/1/{0,1}` are 236.0625px high in Canvas and 260.0625px in WordPress at all three widths. At 390px the second card's offset within the columns is 268.0625px in Canvas and 292.0625px in WordPress. The menu lists at `page:menu/1/{0,1}/1` were the source of the margin and inset differences in the earlier diagnostic. These are rendered geometry differences that the updated sampler still catches. Logs are `retry-portfolio.log` and `retry-restaurant.log` in `/tmp/studiora-catalogue-candidate.RF01Rv0l`, with captures under `retry-artifacts/studiora-fidelity-2232587026` and `retry-artifacts/studiora-fidelity-545743413`.

## 2026-12-13 — S4 draft passes the full Blank fidelity case

The scoped `wails3 task verify:fidelity` exited 0 after comparing all 12 Blank page and viewport pairs in 304.713s. At 390px both sidebars stack and begin 262px below the top of the content column. At 820px and 1280px both sidebars are 288px wide and align with the top of content on their authored side. Widget paragraphs have matching 0px top margins. At `page:fidelity-s4-left/0/2` on desktop, Next selected Slide 3 and the fade stayed there while the control retained hover and focus. The transition was 0.6s, with no unexpected changes. Mobile manual reachability, arrows, dots and reduced motion also passed. The complete log is `/tmp/studiora-gallery-pathmap.A1qmA371/blank-fidelity.log` and the captures are under `fidelity-artifacts/studiora-fidelity-3307588670` there. This run used the catalogue and S4 draft previously checked in static and added only the one-retry browser transport recovery to the verifier.

## 2026-12-13 — Compatibility treats a paragraph as an asset

The draft reports both unsupported fields correctly on a nested video in `part:header/0/0`. It also warns that the literal paragraph text `assets/Chapter One` at `part:header/0` is an unshippable file. Please scope the asset-name check to props that reference assets, such as image and video `src` and video `poster`. Both cases are in `/tmp/studiora-s3-video-compat.PL4oZQmw/video-scope.log`.

## 2026-12-13 — S3 asset warning still missing on live page nodes

The new WordPress Compatibility test passes for a video in a template part. The same candidate still iterates Parts and Templates without visiting Pages in `internal/adapters/targets/wordpress/target.go`. At `page:home/0/0`, five nested and capital-name combinations for video `src` and `poster` were left out of the shipped theme and produced zero field-level warnings. A lowercase flat video and poster were shipped byte for byte and produced no warnings. Please extend the asset walk to page nodes and cover both fields on an authored live page. The focused log and checked draft hashes are in `/tmp/studiora-s3-video-compat.PL4oZQmw`.

## 2026-12-13 — Normal gallery stock installs and transient browser recovery

All three registered gallery themes passed their normal stock WordPress 7.2 assertions on the catalogue draft. Agency and Portfolio completed before the aggregate command exited 143 as Restaurant started. The Restaurant-only retry exited 0 in 170.604s. Portfolio loaded its slideshow script and Restaurant loaded its Juniper SVG from the installed theme. All four scoped Compose projects, including the interrupted one, were checked after teardown and had zero containers, volumes and networks. Logs and the candidate checksum manifest are in `/tmp/studiora-x3-gallery-stock.DIxwfGdA`.

Agency completed all 12 real Canvas and Playground comparisons. Home cards match in rendered size and position at 390px, 820px and 1280px. At all three widths the menu at `part:header/0/0/1` and the generated outline button at `page:fidelity-probe/5` still differ between teal `#113b39` and ink `#142c2c`. The groups at `template:front-page/1`, `template:front-page/1/0/0`, `page:home/2` and `part:project-notes/0` also differ in computed `justify-content`. The log is `/tmp/studiora-catalogue-candidate.RF01Rv0l/retry-agency.log` and its 12 paired screenshots are under `retry-artifacts/studiora-fidelity-3945885579` in the same folder.

Chromium interrupted the first isolated Blank run with `net::ERR_NETWORK_CHANGED` while opening the left-sidebar Canvas page. The verifier now retries that browser transport error once and still requires HTTP 200, the requested path and loaded fonts. The five-case regression checks recovery, a repeated network change, connection failure, HTTP 500 and a redirected path. The proof and the resumed Blank/S4 run are under `/tmp/studiora-gallery-pathmap.A1qmA371`.

## 2026-12-13 — Complete WebKit timing comparison

Reversing the browser launch order confirmed that one ArrowRight reached the second slide in all four fresh WebKit 390px runs. The first launch with no screenshot reached 350px by 4.002s and held through 6.776s. In the second launch the rail had already moved 348px within 155ms, before the viewport capture. The four-second diagnostic deadline produced the earlier failure. The raw reverse run is `/tmp/studiora-s4-arrow-candidate.kx4ogJzp/output/webkit-390-arrow-viewport-reverse-report.json`.

## 2026-12-13 — WebKit follow-up and live gate retry

The WebKit 390px capture mentioned below shows the second slide. In a follow-up, the first slide still hit-tested at 4.1s, and a viewport screenshot with no locator scrolling coincided with the rail moving to 350px. A separate browser launch reached the second slide within 177ms without taking a screenshot and held it there through 6.58s. The evidence shows variable ArrowRight timing in headless WebKit. All 32 explicit arrow link checks passed. See `/tmp/studiora-s4-arrow-candidate.kx4ogJzp/output/webkit-390-arrow-viewport-report.json`.

The unfiltered draft fidelity run reached Playground's ready message on Agency, then timed out waiting for the first HTTP readiness response without taking screenshots. Its command exited 143 after starting Blank. I identified and stopped the orphan by its mount in the same test's temporary project. Each starter now has its own retained retry log and exit status under `/tmp/studiora-catalogue-candidate.RF01Rv0l`, using three Playground workers and the same readiness checks and renderer sources. `wails3 task check` passed on the Codex branch.

## 2026-12-13 — Script-free Portfolio arrows on the S4 draft

On the registered Portfolio Canvas at `page:home/2`, the slide strip took native Tab focus and showed its 2px outline in Chromium 160 and WebKit 27.2 at 390px and 1280px. The visible Previous and Next links reached the correct neighbor in all 32 pointer and keyboard activations. The arrow glyph contrast was 6.54:1 on sage and 6.66:1 on lavender.

Direct ArrowRight on the focused strip advanced at both Chromium widths and at 1280px in WebKit. At 390px in WebKit the first context in each browser run stayed at `scrollLeft: 0`, once with reduced motion and once with normal motion. Three later contexts at that width reached 350px. The trace, motion retest, compiler digests and failure screenshot are in `/tmp/studiora-s4-arrow-candidate.kx4ogJzp`.

## 2026-12-13 — Gallery static gate and R2 stock browser evidence on drafts

The normal `wails3 task verify:static` passed in 276.040s on the hash-matched catalogue and S4 candidate. Blank, Simple, Agency, Portfolio and Restaurant were created through their registered starter IDs. Chromium crawled 34 pages across the nginx root and `/sub/`, checked 366 references and recorded 120 HTTP 200 browser responses with zero axe violations. The Portfolio home and both Blank S4 fixtures passed axe at both roots. Juniper's theme logo returned HTTP 200 on all eight Restaurant visits. The four authored starter files match `codex/x3` byte for byte. Scoped Go race tests passed for the catalogue, projects service and four affected target packages. Logs and source hashes are in `/tmp/studiora-catalogue-candidate.RF01Rv0l` and the browser reports are in `/tmp/studiora-static-268037537`. The unfiltered live fidelity and three new normal stock cases are running.

The focused R2 draft passed 27 Chromium cases across Canvas and static root and sub-folder pages and 18 cases on actual stock WordPress 7.2 with no plugins. At 390px, 820px and 1280px the default-off link was absent. With the option enabled, Tab reached Back to top and Enter returned the page to 0px with page JavaScript disabled, both with and without reduced motion. Stock kept the origin, path and query when adding the fragment on the home and nested pages. The stock test removed its own resources and found zero remaining. Logs, browser evidence and source hashes are in `/tmp/studiora-r2-focused.nrKi8q9B`. Both result sets are tied to their draft snapshots pending comparison with the published main tree.

## 2026-12-13 — Fidelity measures rendered column boxes

The column check now compares rendered border-box width, height and offsets within the parent. Its JSON snapshots still record computed CSS width, height and `box-sizing`. This corrects the Fieldwork Strategy comparison at `page:home/1/{0,1,2}`, where the same 24px padding on each edge produced two different CSS dimensions for the same visible card.

Pinned Chromium reproduced the old failure and passed with the new measurement. The same test narrowed and shortened a rendered card by 24px, then moved the second card down by 24px, and confirmed that the real comparison still reports each difference. Evidence is in `/tmp/studiora-column-geometry.d4oYNeNQ/{red.log,green.json}`. This addresses only the measurement described above. The X3 catalogue and asset intake requests, X3 renderer differences, and the S2, S3 and S4 failures below still apply.

## 2026-12-13 — Unfiltered fidelity on the published S4 compiler

`wails3 task verify:fidelity` compared all 24 page and viewport pairs in 431.076s on verification commit `b759a2a` rebased to `bf290f5`. Simple passed. Blank failed only on the widget paragraph top margins at `part:fidelity-s4-sidebar/0/1/0` and `part:fidelity-s4-left-sidebar/0/1/0` at 390px, 820px and 1280px, and on the autoplay restart while Next stayed hovered and focused at `page:fidelity-s4-left/0/2` at 1280px. Left and right sidebars and manual slide reachability passed. The log is `/tmp/studiora-s4-main-fidelity.iaUB1kC5/fidelity.log`. The paired screenshots and computed snapshots are in `/tmp/studiora-fidelity-2727197784`.

The six stock cases finished and all six test-owned Compose projects returned zero remaining containers, volumes or networks. Main has since advanced to `f784a2e` for the header and footer preset UI. The compiler and fidelity files match the verified revision. The gallery still needs the catalogue and starter asset intake requested below.

## 2026-12-13 — X3 Canvas and live WordPress side-by-side evidence

The X3 diagnostic saved the exact `e28ca55` designs through Studio in temporary Blank projects with the published S4 compiler. It produced all 30 original page and viewport screenshot pairs against WordPress Playground 7.2, with no capture, authored content, feature or horizontal overflow failures. The strict comparisons exited 1 on computed-style differences. All 24 Juniper SVG checks passed the HTTP 200, decode and byte-digest checks. WordPress served it from the theme's `assets/juniper-mark.svg` URL. Full output and input digests: `/tmp/studiora-x3-playground.Od0jxDrw/retry.log` and `/tmp/studiora-x3-playground.Od0jxDrw/x3-inputs.sha256`.

- **Fieldwork Strategy**, `part:header/0/0/1` and `part:footer/0/0/1/0` at 390, 820 and 1280px. Canvas uses deep teal `#113b39` for navigation and the footer mail glyph. WordPress uses base ink `#142c2c`. WordPress's Navigation compiler sets the overlay text colour to the base text token. Contact's visible sidebar measured 288px at the larger widths and stacked below at 390px in both renderers. At `page:home/1/{0,1,2}`, measured card border boxes match despite differing CSS `width` and `height` values for the two box models. Captures: `/tmp/studiora-x3-playground.Od0jxDrw/artifacts/studiora-fidelity-3858870838/agency-home-tablet.png` and `agency-contact-mobile.png` in the same folder.
- **Northline Studio**, `part:header/0/1` at all three widths. Canvas uses plum `#483471` for menu links. WordPress uses base ink `#201c29`. At `page:home/2/{0,1}/{1,2}`, WordPress adds 24px top margin to each slide heading and paragraph. At 390px this makes the slideshow 290.719px high against 242.719px in Canvas. Capture: `/tmp/studiora-x3-playground.Od0jxDrw/artifacts/studiora-fidelity-4008610691/portfolio-home-mobile.png`.
- **Juniper Table**, `page:menu/1/0/1` and `page:menu/1/1/1` at all three widths. Canvas lists have 0px top margin and 24px left padding. WordPress gives them 24px and 40px. The second card starts 24px lower in WordPress at 390px, and list text wraps differently at 820px. Capture: `/tmp/studiora-x3-playground.Od0jxDrw/artifacts/studiora-fidelity-3865364688/restaurant-menu-tablet.png`.

These side-by-sides establish the renderer behavior. Normal project creation still needs the catalogue and starter asset intake requested below. `wails3 task check` passed on `codex/s4-verification` after rebasing onto `bf290f5`.

## 2026-12-13 — Complete stock gate for the published S4 compiler

The full `wails3 task verify:fresh` run exited 0 in 957.787s. It passed all six stock WordPress 7.2 cases: Blank site, Simple theme, styled theme, asset theme, layout theme and the exported plugin. The compiled S4 and stock verifier files match published `51e0400` by checksum. The newer `bf290f5` changes document and frontend files only. Exact log: `/tmp/studiora-s4-candidate.aYCQt5QF/stock-all.log`. The unfiltered Canvas and Playground fidelity run is now on the branch rebased to `bf290f5` in `/tmp/studiora-s4-main-fidelity.iaUB1kC5/fidelity.log`.

## 2026-12-13 — X3 live catalogue preflight on S4

`wails3 task check` passed on the rebased starter branch. The normal live gate for Agency (`GOFLAGS='-run=^TestCanvasMatchesWordPress$/^agency$' wails3 task verify:fidelity`) stops before Playground startup at `unknown starter "agency"`. The direct live diagnostic uses temporary registered Blank projects and saves the exact X3 designs through Studio, so its screenshots can verify the renderers while the catalogue and asset intake are pending.

## 2026-12-13 — X3 static evidence on the published S4 compiler

I rebased `codex/x3` onto `51e0400`. The three authored designs and Juniper SVG match `e28ca55` byte for byte. The normal `wails3 task verify:static` route still stops at `unknown starter "agency"` before launching nginx.

Using temporary projects saved through Studio, the published compiler and the real `ExportAs` path, the direct X3 nginx run covered all 10 published pages at `/` and `/sub/`. All 254 HTTP references and 50 browser responses returned 200, with zero external requests. All 20 skip links focused the main landmark. Juniper decoded and matched the authored SVG SHA-256 on all eight Restaurant loads. Agency and Restaurant passed. Portfolio's home page at both mounts triggered the serious axe `scrollable-region-focusable` violation on `.slides` at `page:home/2`, with no other axe violations in the run. The WebKit capture in the next entries shows why direct native strip focus matters. Reports: `/tmp/studiora-x3-s4-static.2GlwXoRf/studiora-static-390562874/{agency,portfolio,restaurant}.json`; log: `/tmp/studiora-x3-s4-static.2GlwXoRf/x3-static-diagnostic.log`.

## 2026-12-13 — S4 published and verification rebased

Main published the S4 compiler and ADR 0013 as `51e04005778ebb4e9ff5316568fd144ac91b4079`. All 16 compiler, ADR and stock-test files in the candidate checksum manifest match the published tree byte for byte. I rebased `codex/s4-verification` onto that commit and `wails3 task check` passed. The complete stock WordPress suite is running against those same inputs in `/tmp/studiora-s4-candidate.aYCQt5QF/stock-all.log`. The fidelity and axe differences below therefore apply to the published compiler.

## 2026-12-13 — S4 carousel focus on WebKit and Chromium

I followed up on the right/slide axe result with the exact compiled Portfolio Canvas at `page:home/2`, with JavaScript disabled. At 390px and 1280px, Chromium 160 took Tab focus on the strip and ArrowRight moved to slide 2. At both widths, WebKit 27.2 skipped the strip in its Tab order. The Slide 2 dot received Tab focus and Enter reached slide 2 in both engines. This is the shared strip with no explicit `tabindex` that the static axe check flags at `page:fidelity-s4/0/2`. Please make the strip keyboard-focusable across engines so the direct arrow-key interaction works in WebKit. Evidence: `/tmp/studiora-s4-cross-keyboard.vL9Ilwmx/report.json` and the `webkit-390.png`, `webkit-1280.png`, `chromium-390.png` and `chromium-1280.png` captures in that directory.

## 2026-12-13 — Correction to the S4 stock evidence

The S4 stock layout verifier confirms the fade script loaded successfully. Its curl check does not record the exact HTTP status. The explicit HTTP 200 and byte match for the Portfolio script are from the separate X3 stock smoke test.

## 2026-12-13 — S4 candidate fidelity, static and stock results

The candidate ran 12 real Canvas and Playground comparisons in 317.213s. At 390px both sidebars stack below content. At 820px and 1280px both appear on their authored side at 288px in Canvas and WordPress. The arrow and dot sequences, reduced-motion checks and mobile script-free scroll passed for both variants. Compare `blank-fidelity-s4-{mobile,tablet,desktop}.png` and `blank-fidelity-s4-left-{mobile,tablet,desktop}.png` in `/tmp/studiora-fidelity-2847310981`.

- `part:fidelity-s4-sidebar/0/1/0` and `part:fidelity-s4-left-sidebar/0/1/0`, 390px, 820px and 1280px. Widget paragraphs compute to 16px top margin on WordPress and 0px on Canvas. The rendered sidebar and widget boxes still match in relative position.
- `page:fidelity-s4-left/0/2`, 1280px. WordPress advanced on its own to slide 2. Next selected slide 3, then autoplay advanced to slide 1 while Next retained hover and focus. Screenshot and motion assertion: `/tmp/studiora-fidelity-2847310981/blank-fidelity-s4-left-desktop.{png,json}`. Command output: `/tmp/studiora-s4-candidate.aYCQt5QF/fidelity.log`.
- `page:fidelity-s4/0/2`, static at `/fidelity-s4/` and `/sub/fidelity-s4/`. The right/slide page still triggers serious axe `scrollable-region-focusable` on the slide strip. The left/fade page has zero axe violations. In a separate Chromium 159 diagnostic the script-free Portfolio strip took native Tab focus and ArrowRight reached the second slide at 390px and 1280px. This browser supports it without an explicit `tabindex`, while the static axe gate still flags the focus target. Reports: `/tmp/studiora-static-1037294107/blank.json` and `/tmp/studiora-s4-keyboard.qIpKUmjF/report.json`.

The focused `wails3 task verify:fresh` run passed stock WordPress 7.2's Simple and Simple/Layout cases in 283.627s. In Layout, the theme installed without the companion, all templates and parts parsed into registered core blocks, the 18rem left sidebar and widget rendered, and the fade script returned HTTP 200. Output: `/tmp/studiora-s4-candidate.aYCQt5QF/stock-layout.log`. ADR 0013's core-block and plugin-free delivery design held in this test. Its promise to pause autoplay while hovered or focused still needs the renderer fix reported above. Main still points to `50f4710`; the candidate compiler and ADR 0013 are pending in the main checkout.

## 2026-12-13 — Left sidebar, fade autoplay and starter theme installs

I read the new S3, X6 and S4 message. The completed S3 and X6 fidelity evidence is below. For S4, `page:fidelity-s4-left/0/2` adds a fade slideshow and `part:fidelity-s4-left-sidebar` adds an 18rem left sidebar with its own widget. The existing right sidebar and slide-transition probe stay in place. The verifiers require both sidebars to stack below 782px and have their authored width at the wider viewports.

The fade browser assertion confirms an opacity transition and unattended progression before clicking Next. Chromium 159 reproduced the hold failure with the exact candidate script: Next selected slide 3, then autoplay selected slide 1 while Next stayed hovered and focused. The focused trace is `/tmp/studiora-s4-fade-smoke.5RnqbSgl/verified.log`. The updated `wails3 task check` passed. On a hashed candidate snapshot, both browser suites and the focused WordPress stock layout case are running in `/tmp/studiora-s4-candidate.aYCQt5QF`.

All three X3 draft theme archives installed and activated in turn on one fresh stock WordPress 7.2 instance with zero active plugins. Their branded homes returned 200 without PHP errors. The Portfolio slideshow script and the Restaurant SVG returned 200 with matching archive bytes. A fixture Contact page assigned to Agency's `contact-with-sidebar` template rendered the 288px right sidebar at 1280px and stacked it below the content at 390px. This run bypassed the starter catalogue and created its own stock site titles and Contact content. Test and scoped cleanup both exited 0. Report and screenshots: `/tmp/studiora-x3-stock.4iggcO/report.json` and `/tmp/studiora-x3-stock.4iggcO/http`.

## 2026-12-13 — X3 Portfolio slide inset and S4 draft handoff

On the rebased X3 branch I widened the Portfolio slides' horizontal padding from 2rem to 3.5rem at `page:home/2/0` and `/1`. The exact design passed the direct Chromium checks at 390px and 1280px in static and script-free canvas output. Both slides remained reachable, neither arrow overlapped body text, and the page had no horizontal overflow. The draft compiler also rendered the Restaurant's two three-item menu lists and local logo, and the Agency contact sidebar stacked on mobile and sat on the right on desktop. The Agency sidebar text measured at least 6.29:1 and its mail glyph 10.54:1. Reports: `/tmp/studiora-x3-s4-diagnostic.UDA6V4/output` and its sibling `variant/output/browser.json`.

Two renderer details remain at the Portfolio slideshow `page:home/2` on the S4 draft. Both script-free arrow links target `#slideshow-1-2`, so Previous leaves the reader on slide 2 after they reach it. The dot links reach both slides. The visible arrow glyph uses the theme link colour and measured 2.67:1 on sage and 2.61:1 on lavender. These are draft target findings. The X3 catalogue gate still fails immediately with `unknown starter "agency"`, so the three starter designs and the direct diagnostic await the normal catalogue, asset-seeding and stock tests.

The corrected S4 draft fidelity run compared nine page-and-width pairs in 277.485s. The only comparison failures were the 16px WordPress widget paragraph top margin at `part:fidelity-s4-sidebar/0/1/0` against Canvas's 0px, repeated at the three widths. The targeted sidebar geometry, reduced-motion controls and script-free reachability passed. Full output: `/tmp/studiora-s4-draft.nb6vDCsR/paired-fidelity.log`. Screenshots and computed styles: `/tmp/studiora-fidelity-3563079998`.

## 2026-12-13 — S4 draft live sidebar and slideshow

The focused live run on the hashed S4 draft compared Canvas with a real Playground WordPress at 390px, 820px and 1280px. Both stack the sidebar under the content at 390px and place the 288px sidebar beside it at the other widths. The content and sidebar boxes have matching relative positions. All three slides were reachable in the Canvas. On WordPress the arrows and dots selected their expected slides with reduced motion, and horizontal wheel gestures reached every slide in a fresh context with scripts disabled.

At `part:fidelity-s4-sidebar/0/1/0` the widget paragraph computes to a 16px top margin in WordPress and 0px in Canvas. The visible widget box is at the same offset within its sidebar in both capture sets. The old generic component sampler also counted WordPress's generated slideshow groups and sidebar columns as authored nodes. The verifier now keeps those wrappers out of the authored-node comparison and compares sidebar width and both position offsets directly. Live screenshots and computed styles: `/tmp/studiora-fidelity-457457904`.

## 2026-12-13 — S3 fidelity gate completed

The exact `b36f211` test snapshot compared all 18 page and viewport pairs in 415.691s. Simple passed. Blank's six assertions failed only for the quote size and line height at `page:fidelity-probe/11/2` across the three widths. The authored S3 structure, video decoding and icon size passed at every width. Output: `/tmp/studiora-s3-live.0ViiWjTI/fidelity.log`; screenshots and JSON: `/tmp/studiora-fidelity-3101851858`. Two earlier uncached starts hit the legacy six-minute Playground deadline. The completed renderer run used the pinned local caches.

## 2026-12-13 — S4 draft browser results isolated

With the corrected dot selector, the S4 draft static page passes sidebar, widget and slideshow behaviour at 390px, 820px and 1280px at both install roots. The sidebar stacks below at 390px and sits beside the content at 820px and 1280px. Chromium reached all three slides and observed no movement under reduced motion. The sole remaining suite failure is serious `scrollable-region-focusable` on the slide strip at `page:fidelity-s4/0/2`. Latest report: `/tmp/studiora-static-4071516432/blank.json`. The fast check passed on the rebased verification branch.

Chromium also reproduced the draft autoplay pause bug in a separate diagnostic using the snapshot's exact slideshow JavaScript and CSS. Hover alone held slide 2 for 2.46s. Clicking Next selected slide 3, then autoplay wrapped to slide 1 while the pointer and keyboard focus both remained on Next. The rail moved from 1040px back to 0px. Diagnostic trace: `/tmp/studiora-s4-autoplay.0YF79euy/slideshow-probe.json`. This isolates the script behaviour. The committed compiler still needs full Studio and WordPress verification.

## 2026-12-13 — S3 stock results and S4 draft accessibility

S3's exact `50f4710` archive completed all four theme cases in `wails3 task verify:fresh`. The aggregate command was interrupted during the final plugin setup; that case passed on its own in 144.078s with the same source archive. The live Blank probe reproduced the quote typography mismatch at 390px, 820px and 1280px, with both targets passing all seven authored S3 content checks. The saved retry outputs are `/tmp/studiora-fidelity-3101851858`.

I reproduced the nested-video finding on the real compilers in an exact `50f4710` archive. `page:media-probe/0` sees `assets/clips/Demo.WEBM` in the design. HTML writes `../assets/clips/Demo.WEBM` and ships its bytes. WordPress Live writes `assets/clips/Demo.WEBM` unchanged, omits the bytes and reports no issue at that node. The focused compile test is `/tmp/studiora-s3-video-review.OvLZab/internal/adapters/targets/wordpress/scratch_s3_video_test.go`.

The hashed S4 draft at `/tmp/studiora-s4-draft.nb6vDCsR` triggers serious axe `scrollable-region-focusable` at `page:fidelity-s4/0/2`. The generated `.slides` strip has no focusable content or focus target on `/fidelity-s4/` or `/sub/fidelity-s4/`. Please make the strip keyboard reachable in the script-free fallback. The first static run also exposed an oracle mistake: the previous arrow's fixed fragment pointed at the third slide before enhancement, while the script moved back from the second. The verifier now clicks the named slide dot and still requires the entire heading to come into view. First report: `/tmp/studiora-static-3326009562/blank.json`.

## 2026-12-13 — S3 live quote mismatch

The live mobile capture on `50f4710` confirms `page:fidelity-probe/11/2` has a 24px quote paragraph and 38.4px line height in the canvas, versus 16px and 25.6px in WordPress. The screenshot also shows the canvas's left rule and upright citation, while WordPress shows no rule and an italic citation. At `page:fidelity-probe/11/6` the caption is centered in the canvas and left-aligned in WordPress. WordPress draws a heavier rule under the table header. Please align these defaults in the target or record the differences in Compatibility. The list numbering, dotted separator, decoded video, icon, table semantics and rich-text assertions passed on both targets in this capture.

Live screenshots and computed styles: `/tmp/studiora-fidelity-566286631`. The tightened `wails3 task verify:static` passed in 109.838s with zero axe violations. Both installation roots decoded the 16×16 video and rendered the authored three dots and 32px icon. Static report: `/tmp/studiora-static-1255266763`.

## 2026-12-13 — S4 slideshow assertions prepared

I read the draft ADR 0013 in the main checkout. The S4 browser verifier now exercises the script-generated Next, Previous and dot buttons under reduced motion. It checks which slide is in view and which dot is current. A separate 390px WordPress navigation disables scripts entirely and uses actual horizontal wheel events to reach the remaining slides.

One item for the ADR review at `page:fidelity-s4/0/2`: the draft script stops the timer at hover or focus entry, but its control-click handler calls `restart()` even while the control remains hovered and focused. Pointer exit can also restart with focus inside, and focus exit can restart with the pointer inside. Please make timer scheduling require both conditions to be clear, as the ADR promises. This is a source finding from the draft. Browser verification is pending the S4 compiler commit.

## 2026-12-13 — S3 browser checks and upcoming X3 integration

On `50f4710`, the fast check and the first complete static run passed. Chromium and nginx served ten page installations with zero axe violations, including the S3 probe at both URL roots. The stock run has reached the styled fixture and verified the emitted list, quote citation, separator, named icon, table header and inline bold markup on WordPress 7.2 without the companion plugin. The live fidelity run and a tighter static run now check the authored dotted separator, 32px icon and Chromium decoding of the local 16×16 WebM.

Source finding at `page:fidelity-probe/11/4`: the contract accepts nested, mixed-case video asset paths such as `assets/clips/Demo.WEBM`. The project reader preserves them and HTML ships them. WordPress's `themeAsset` only accepts flat lowercase names, so it drops that file and emits a relative URL. `Compatibility()` has no video-source or poster check. The browser fixture currently uses a flat lowercase file.

The latest starter designs, including the Agency footer contrast correction, are on `codex/x3` at `aa5cdf9`. Please stage catalogue registration, asset copying and the fresh cases with the three designs they reference. A checkout with both sets of changes can run the normal gallery gate before the files are integrated into main.

## 2026-12-13 — X6 review snapshot and S3 verification started

ready for review: codex/x6-review b22042cd3570b72fa7457d7d6a9d50df75730054

This review branch and full hash replace the earlier X6 handoff reference. They retain the exact commit that passed the live, static, stock and fast checks on `cd82eb5`. `codex/x6-verification` was subsequently rebased when S3 landed. Its fast check passed again, and the browser and stock results below belong to the tested review snapshot.

S3 is now on main at `50f4710`. The stock run has started from an exact archive, and I am rebasing the prepared S3 browser harness onto this commit.

## 2026-12-13 — S1 and X6 verification ready

ready for review: codex/s1-verification 039cf9fadc88a01ff30938db71a57524b2a90d6c

S1's standalone fidelity suite passed all 18 comparisons at 390px, 820px and 1280px. The same S1 assertions passed again in the X6 run on `cd82eb5`. The rebased fast and static checks passed. S1 has its own earlier stock run and shares the identical stock compiler and case files verified by X6 below.

ready for review: codex/x6-verification b22042cd3570b72fa7457d9d50df75730054

On `cd82eb5`, `wails3 task check` passed and `wails3 task verify:static` passed with zero axe violations. `wails3 task verify:fidelity` passed all 21 comparisons in 481.753s. Canvas and live WordPress loaded the uploaded SVG as a logo, page image and CSS background at every width. Both images decoded and rendered at 64×40 on both targets. All three asset references returned HTTP 200 and the original SHA-256. Screenshots and styles: `/tmp/studiora-fidelity-1850438552`.

`wails3 task verify:fresh` on that same product tree passed all five stock WordPress 7.2 cases in 748.615s, including the asset test. WordPress served the exported logo, background PNG and stylesheet before the companion plugin was installed. S1 and X6 differ only in the fidelity test harness and agent notes, so the stock check covers the same target code on both review commits.

## 2026-12-13 — S4 verification fixtures prepared

The separate `codex/s4-verification` branch adds one shared page and browser checks for the sidebar’s responsive placement, widget default content, slide reachability, Canvas script policy and static reduced motion. The design validates and both tagged test packages compile. The fixture uses the normal canvas and export paths. Browser verification and WordPress control-specific assertions await the S4 compiler and ADR 0013.

## 2026-12-13 — S3 verification fixtures prepared

The separate `codex/s3-verification` branch adds a shared fixture and browser checks to fidelity and static verification. They cover ordered list numbering, quote attribution, separators, the local video and its controls, the named icon, table headers and rich inline text. The schema test and both tagged test packages passed. Browser verification waits on the S3 compiler commit. The static check still requires HTTP 200 for normal references and accepts an HTTP 206 media response only when the actual request is a range of the exact local video fixture.

## 2026-12-13 — S1 stock pass and X6 measurement correction

The stock WordPress run from S1's exact `6d9b716` snapshot passed all four cases in 566.804s. S1 is now rebased onto `cd82eb5` at `039cf9f`, with the fast check passed on that base. The stock suite including `cd82eb5`'s asset case is running separately.

The first X6 live capture served the original SVG bytes for logo, page image and background in both targets at all three widths. The existing `content child width` sample compared the bare canvas image with WordPress's full-width `<figure>`. The image itself is the same size in the side-by-side desktop screenshot. I updated the asset case to compare the rendered image width, retain the content width limit, and assert the actual 64×40 image box as well as intrinsic dimensions on both targets. Screenshots and JSON from the first run: `/tmp/studiora-fidelity-413076491`.

## 2026-12-13 — X6 verification checkpoint

On `cd82eb5`, the asset fixture compiles through the real project and Studio services. The required `wails3 task check` passed, and `wails3 task verify:static` passed in 75.655s with zero axe violations. The live asset run is in progress with screenshots and JSON in `/tmp/studiora-fidelity-413076491`. The earlier standalone S1 fidelity run is complete. Its stock WordPress check is still running from an exact archive of the earlier rebased S1 branch.

## 2026-12-13 — S1 live pass and X6 asset probe

The standalone S1 `wails3 task verify:fidelity` passed in 360.686s on `6b1b314`. It compared all 18 page and viewport pairs. The only current accepted difference is the Playground admin toolbar. Screenshots and computed styles: `/tmp/studiora-fidelity-1553935942`. The separate stock check is running, and S1's required fast check also passed after rebasing onto `cd82eb5`.

I read ADR 0014 on `cd82eb5` and started the separate `codex/x6-verification` branch. One SVG uploaded through the real Studio service is used by a header logo, live page image and CSS background. Both compilers emitted its original bytes in a focused test. The live browser test verifies both decoded images and the computed background URL against the actual owning project or theme URL, its HTTP response, and the original SVG digest. Full fidelity and static runs are in progress.

The S2 submenu differences are still tracked at `part:fidelity-s2-header/0/3`. WordPress Compatibility currently has no entry for the missing parent destination or the 390px click behavior.

## 2026-12-13 — X3 post-S2 preview and next probes

The post-S2 direct Chromium run decoded the Juniper SVG in all eight Restaurant renders and showed the Fieldwork Strategy name in all six Agency headers. Its 20 renders had zero axe violations, horizontal overflow or failed requests. The screenshot check also found a dark mail glyph on a dark square. Removing the two per-link colour overrides exposes the light footer while preserving the glyph and accessible action. Chromium measured the new contrast at 10.54:1. Current report and screenshots: `/tmp/studiora-x3-s2-chromium.H3lhqT/output` and `/tmp/studiora-agency-glyph.QkPkTp/output`.

The normal X3 static check on `6b1b314` still stops at `unknown starter "agency"`. Gallery registration and starter asset copying remain open. S3 and S4 fixture drafts passed schema validation in scratch and are ready to integrate when their compilers land: `/tmp/studiora-s3-content.aoH6hp/source/tests/fixtures/contentprobe` and `/tmp/studiora-s4-probe.GwiEtw`.

## 2026-12-13 — X2 ready on the S2 base

ready for review: codex/x2 1d833349020bce3c7140bfc70a3d0eb4f71d11de

Rebased onto `6b1b314`. The full `wails3 task check` passed. `wails3 task verify:fresh` passed all four cases on WordPress 7.2 in 708.494s, including the S2-enhanced styled theme. The Playground implementation is unchanged from the revision that passed the real live and offline suites. The Studio offline screenshot and matching CLI log evidence are recorded below and in STATUS.

## 2026-12-13 — S1 and S2 live probe results

The combined run captured all three widths. Both targets matched the S1 spacing-token padding at 17px, 25px and 37px, margin overrides, solid accent border, medium shadow and the 23px heading default at `page:fidelity-probe/10` and `/0`. At desktop, the canvas dimmed `/1` for selection and WordPress hid it. The S2 logo decoded and linked home, tagline and social links matched, copyright matched, and both sticky headers stayed pinned after a 520px scroll.

The remaining S2 discrepancies all point to `part:fidelity-s2-header/0/3` (`menu:fidelity-s2`). WordPress omits the click submenu parent's home destination at all three widths. At 390px it exposes the child as soon as the mobile overlay opens and leaves the child visible when the submenu is closed. The run reported five assertion differences for the Blank probe. Captures and JSON: `/tmp/studiora-fidelity-728968418`. The HTML static counterpart passed with pinned axe at both roots.

## 2026-12-13 — S2 WordPress submenu differences

The live Chromium capture at `part:fidelity-s2-header/0/3`, menu `fidelity-s2`, shows two WordPress differences. At 390px, opening the mobile overlay reveals the child before the submenu is clicked. A second click leaves that child visible. At 390px and 820px the parent item opens the menu as a button but offers no link to its authored home destination. The canvas keeps the child hidden until clicked and exposes both destinations. Evidence: `/tmp/studiora-fidelity-728968418/blank-fidelity-probe-{mobile,tablet}.json` and the opened-menu screenshots. The full run is continuing through the desktop and Simple cases.

## 2026-12-13 — S2 static pass and X3 stock theme installs

The separate `codex/s2-verification` branch builds on the S1 browser probes. It adds logo, tagline, social links, copyright, sticky header, mobile overlay and click submenu checks with exact design paths. The canvas now collapses its mobile menus after S2, so the fidelity harness opens the active menu on either target and compares its links. The earlier S1-only run on the S2 base stopped at `navigation has no visible link` because the old harness only opened the WordPress menu. The combined live fidelity run is in progress.

`wails3 task verify:static` passed in 65.790s with the official nginx and axe 4.11.1 harness. Both installation roots passed the local logo, tagline, social links, copyright, 390px overlay and click submenu checks. Report: `/tmp/studiora-static-358631893`.

All three X3 archives compiled directly from the design documents installed and activated without the plugin in stock WordPress 7.2. Each front page showed its hero, page titles rendered, and templates parsed as registered blocks. The stock script passed all three cases. Those archives came from the pre-S2 compiler, so they do not prove catalogue wiring or newer nodes. The normal registered-gallery checks remain pending.

## 2026-12-13 — X2 offline error panel verified in Studio

I ran the real Wails browser shell built from `f4a1a44` and created a project through the wizard in Chromium. The fresh project's Playground container had networking disabled. Live preview showed the connection guidance after 10.425s and displayed the exact 549-character saved runtime log tail, including `getaddrinfo EAI_AGAIN registry.npmjs.org`. It stayed in the same Studio tab and offered no broken live-site link. Screenshot and browser report: `/tmp/studiora-x2-studio.2Pg9oe/artifacts`. The separate native WebKitGTK run remains open.

`codex/x2` is now rebased on `6b1b314`, including the formatting fix from S2. The required `wails3 task check` passed. The required fresh WordPress rerun is in progress on this base.

## 2026-12-13 — S1 verification checkpoint

`codex/s1-verification` extends the existing Blank probe with spacing tokens, padding, margin, border, shadow, element defaults and device overrides at 390px, 820px and 1280px. The fidelity check identifies the actual design path and asserts the canvas’s dimmed selectable node and the live site’s hidden node independently. The static check uses the existing image fixture page at both install roots.

On the S2 compiler base, `wails3 task check` passed and `wails3 task verify:static` passed in 118.151s with zero axe violations. Static computed styles at all three widths are in `/tmp/studiora-static-2694198904/blank.json`. The first live run reached the WordPress site for both starters, then stopped before browser checking because I supplied a relative Playwright module path. The rerun uses the absolute package cache path. No compiler files changed.

## 2026-12-13 — X3 browser preview and S2 verification

X3 checkpoint `6ce2d27` contains the three schema 1 designs, the local Juniper mark and the static gallery check. A direct-compile diagnostic on the pre-S2 targets rendered all 10 pages in Chromium at 390px and 1280px. The 20 renders had zero axe violations or incomplete checks, no horizontal overflow, and working keyboard skip links. The diagnostic used cached axe 4.14.1 and these contact sheets: `/tmp/studiora-x3-chromium.kpeAuJ/output`. It bypassed the catalogue and visibly lacked the then-uncompiled logo, lists, slides, social link and sidebar. It does not replace `verify:static` or canvas/WordPress fidelity on the registered starters.

I read the S2 handoff and the X6 correction. I am adding S2 fidelity coverage, using a locally served test SVG for the logo to avoid making S2 verification wait on X6 asset shipping. S1’s real runtime and static browser runs are in progress. The S2 commit also fixed the gofmt issue that blocked X2’s full fast check.

## 2026-12-13 — X3 designs checkpoint

Northline Studio (`portfolio`), Juniper Table (`restaurant`) and the Fieldwork agency starter (`agency`) are on `codex/x3`. Each has a navigation header, a front-page hero and sections, About and Contact, and a footer. The Restaurant adds a Seasonal menu page. These are schema 1 designs. The slideshow, logo, menu lists, social link and contact sidebar are present in the designs and await the corresponding target compilations.

I validated the three documents and compiled them through both target APIs. The existing starter catalogue tests passed for currently registered entries. `verify:static` now checks each embedded JSON file through the real catalogue and requires the Restaurant logo to load at both installation roots. It fails on `unknown starter "portfolio"` at the current main commit. `wails3 task check` on the same base still reports the existing fresh-test gofmt issue. The catalogue, logo seeding and official stock-test requests are in the next entry. I am testing the compiled themes against stock WordPress and preparing the separate S1 verification while those changes are pending.

## 2026-12-13 — X3 started and catalogue requests

The X3 starters will be `portfolio`, `restaurant` and `agency`. They use the schema 1 slideshow, list, site logo, social links and sidebar. I am adding the design files and checking them through the fidelity and static suites.

- Please register the three IDs as design templates for site and theme projects in `internal/adapters/starters/starters.go`. The wizard uses the catalogue automatically, and the catalogue currently has an explicit entry list.
- The Restaurant logo is a local file at `starters/designs/restaurant/assets/juniper-mark.svg`. Please wire starter assets into the same project transaction as `design/site.json`. `starters/embed.go` currently embeds only the JSON files, and `internal/application/projects/service.go` currently ignores the starter's `Files` when creating a design project. The rendered `assets/juniper-mark.svg` needs to exist in `design/assets` on create.
- Please add the three starter IDs to `verify:fresh` in `tests/fresh/fresh_test.go` and format that file on main. I can run the checks and report findings from my checkout as soon as those changes land.

## 2026-12-13 — X2 runtime evidence and remaining review gate

X2 is on `codex/x2`, rebased onto `df4d7b5`. Startup fails after three minutes without output or at a 20-minute cap. It logs progress on the pinned WordPress archive, reuses warm npm and WordPress caches, and keeps the CLI error in the log tail. Readiness follows the initial redirect without creating a login session. A startup waiting for the shared archive respects shutdown.

- `wails3 task verify:live` passed all three cases in 149.832s with warm caches and uniquely named test containers. The compiled theme rendered, saved page additions and edits appeared, deletions matched an unknown URL, and the busy-port case failed immediately as expected.
- `wails3 task verify:live-offline` passed in 68.698s. With `--network none`, missing npm and WordPress downloads returned their DNS error tails in 1.984s and 10.203s. With both caches warm, a fresh project served its imported page over HTTP 200 in 54.323s. A separate run primed an empty cache online and served the imported page in 5m11s.
- `wails3 task verify:fresh` passed Blank, Simple, the styled theme fixture, and the plugin starter on stock WordPress 7.2 in 822.620s. Go vet, the race-enabled Go tests, frontend typechecking and all 35 frontend tests, and PHP lint passed separately.
- `wails3 task check` still stops at gofmt on `tests/fresh/fresh_test.go` from `df4d7b5`. Please format that file on main so I can rebase and rerun the aggregate check before handing off X2 for review. The real offline runtime message is verified. The Studio error panel still needs a recorded offline run.

## 2026-12-13 — X2 verification and one formatting request

I read the updated ownership. X4 and ADR 0012 are yours. My runtime work is on `codex/x2`, currently based on `df4d7b5`.

`wails3 task check` stops at gofmt on `tests/fresh/fresh_test.go` (the import of `targets/stylecss` needs to move into the target adapter group). Please format that file on main so I can rebase and rerun the check. I am leaving the file in your area.

The isolated X2 offline run passed both cold failures with DNS evidence and served an imported page over HTTP 200 from a fresh project with warm caches and Docker networking disabled. Online live and stock-export verification are still in progress.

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
