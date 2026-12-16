# M1 uninterrupted desktop acceptance: manual runbook and automated evidence

Goal: one run of the native app through an actual desktop project, saved edits and menu, live site and both exports. Do not stitch together old runner successes, invoke server mode, use the preseeded native project, or count this runbook as evidence. If a scripted physical-input run is used, label that separately from the roadmap’s manual desktop check.

## Verified automation, 16 December 2026

[Native WebKitGTK with a physical X input path and clean stock WordPress](https://github.com/elcomware/studiora/actions/runs/49861635224/job/153647731933) passed on diagnostic `a47c319` against `9e9ee1f`. In one app session it used the actual native folder picker, created a Simple business project, edited and persisted Home, published a page nested under About, served both pages via the real guest live site, stopped the exact port, exported actual UI theme/content/static ZIPs, and closed normally. The same hosted job installed the actual theme and separate WXR from those ZIPs on disposable stock WordPress, and fetched the authored Home and published About submenu page. Results distinguish actual export payloads from synthetic seeded exports.

This was not human manual acceptance, Windows coverage, or installed final-candidate bytes. A human run should still edit while the live preview is already running and explicitly confirm the saved update after refresh, then reopen after normal close under the final target environment. Other current native fixtures cover some of those interactions separately; this one does not claim them all.

## Prerequisites

- One checked exact final candidate (reviewed source, SHA256 of the actual package and installed binary). Native, not browser shell: verify executable path and runtime (WebKitGTK or WebView2); name and version Studiora. Start clean app settings in a disposable profile and empty parent directory. Use no user's live preview, project or existing browser profile; no overwrite. Confirm supported local Playground runtime prerequisites before starting. Isolated stock WordPress instance and no external network data other than the approved, ordinary test dependencies.
- Evidence already available, but only partial for this check: `tests/native/smoke.py` launches a native binary from a *pre-seeded* Recent project and verifies start / guest HTTP / Stop; `tests/native/installed_reopen.py` proves clean installed native editing and reopening, not project creation; `frontend/e2e/server.spec.ts` does the combined edit/preview and zip flow in browser shell, not the real desktop picker.

## One uninterrupted operator session

| Step | Native action | Required observation |
|---|---|---|
| 1 | Start desktop; New project → neutral test name → Website → WordPress → Simple. Open actual OS folder chooser and select the empty parent. | Empty project list at start, native dialog selected the recorded directory, app opened the new project without HTTP server mode, manifest and design file created only inside the new project folder. Record UTC and native binary path. |
| 2 | Click/select real canvas heading and type a distinct phrase. Add a new page, choose page layout, create a link to it in the native Menu workspace, and save. | Every typed character and target page in raw saved project; clean saved badge; menu item and page not silently omitted; no private content included. |
| 3 | Press live preview (authorize the documented test runtime download only if the clean profile needs it). Open actual guest site, follow native navigation to the new page, change heading in Studio, refresh guest site. | New page reachable through its menu; both phrases observed at the matching revision, no administrator toolbar on guest request. Record only disposable loopback address and test outputs. |
| 4 | Export WordPress theme, separate WordPress content when necessary to capture authored pages/menus, and static HTML from the same session. | Unique named files exist in the project exports folder, archive checks and SHA256s pass, and HTML loads with navigation and the edited text; nothing silently changes the chosen page or resets editor state. |
| 5 | In disposable stock WordPress, use the actual zip theme and content import from step 4. Activate and inspect guest view; record explicit setup the CMS requires. | Required theme/content parity, real image/navigation or page text, no companion assumed for export. If an adapter explicitly omits a feature, report that omission. No live orders, accounts, payments or published content. |
| 6 | Stop live server and close normally, then reopen same project from Recent. | Port no longer accepts connections, no orphan fixture runtime remains, exact last heading/menu/pages persist; archive receipts map to exact source revision. |

A Windows runtime with a supported Node/Docker setup is separate from mere NSIS install-and-save acceptance. Keep any unrun platform, literal manual acceptance, cold offline native dialog, and signed packages explicitly outstanding. If no connected desktop supports actual operator work yet, retain a disposable scripted native regression for reproducibility, not a pretend manual signature.
