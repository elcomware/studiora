# Performance and maintenance audit

**Phase 1 follow-up (LOG-012, DATA-03/DATA-05):** On `f4f2c727`, a draft
from the preceding React render could put the submitted revision behind a
successful save acknowledgement. The deterministic regression reproduces
revision 13 after the editor has already received 14; fix and evidence are
in [STATUS](STATUS.md#phase-1-follow-up-stale-save-acknowledgement-data-03-data-05-log-012).
LOG-013 (native close feedback/exit) is a separate finding.


Audited on 15 December 2026. Nothing in the app was changed. Every finding was checked twice:

- on `main` at `ed8de89` (Studiora 0.1.1), where the evidence and line numbers below come from;
- on the active branch of draft PR #19, `dot/studio-wizard-dogfood` at `f93b8e0`. [Its state is listed first](#state-on-the-active-branch), because that is where work continues.

This file is for the agent that will fix the issues. Each finding says what happens, how it was proven, where the cause is, what to change, and how to know that it is done. The companion files are [AUDIT-UI-UX.md](AUDIT-UI-UX.md) and [USER-STORIES.md](USER-STORIES.md).

## Summary

Studiora is fast and well built for small sites: it opens in under a second and feels instant. Three things need attention before real users trust it:

1. **Work can be lost.** There are five separate ways (DATA-01 to DATA-05). Fix these first.
2. **Memory grows with the media folder.** A project with 478 MB of photos and video takes 1.4 GB of memory just to open.
3. **Every keystroke sends the whole design.** It is fine at 60 pages, slow at 300, and the canvas goes blank at 1,000.

| Severity | Meaning | Findings |
|---|---|---|
| Critical | User work is lost or destroyed | DATA-01, DATA-02, DATA-03, DATA-04 |
| High | Wrong results, or the app becomes unusable for a likely project | DATA-05, DATA-06, DATA-07, PERF-01, PERF-02, PERF-03 |
| Medium | Slow, fragile or misleading | DATA-08, PERF-04 to PERF-08, MNT-01 to MNT-04 |
| Low | Tidy up when nearby | PERF-09, PERF-10, MNT-05 to MNT-09 |

## State on the active branch

Phase 1 rows record #21 and #22 verification; Phase 2 records #23. Phase 4 rows below record local evidence on draft #25, pending its exact hosted acceptance. The baseline descriptions further down are historical, not the current branch.

| ID | State | Where it is on the active branch |
|---|---|---|
| DATA-01 | **Fixed in #21.** Concurrent uploads use unique, no-replace file writes; six parallel writers across 50 race-detector rounds retain the file bytes. | Asset-service and filesystem regression tests |
| DATA-02 | **Fixed in #21.** Unrelated links, folders and files survive asset edits; unmanaged tree replacement is refused. | Asset-service and filesystem regression tests |
| DATA-03 | **Verified in #22.** Automatic retry works, and File → Save recovers the pending edit even after its retry budget is exhausted. | `frontend/e2e/save-recovery.spec.ts` |
| DATA-04 | **Verified in #22.** Review keeps both drafts. Taking the saved design allows Undo and durable local History recovery. A later revision is rechecked. | `frontend/e2e/conflict-recovery.spec.ts` |
| DATA-05 | **Verified in #22 for normal close.** Real desktop close flushes the pending edit or protects unapplied writing. Confirmed browser close can preserve a recoverable copy if save cannot finish. | `tests/native/close_smoke.py`, `frontend/e2e/browser-close-recovery.spec.ts` |
| DATA-06 | **Fixed in #21.** All six concurrent keeps survive, and named versions are outside the rebuildable cache. | Application history regressions and `docs/PROJECT-FORMAT.md` |
| DATA-07 | **Merged in #23 (`e18a828`).** The guard uses all four available adapters, and Drupal names site settings that require setup or are left out. | `tests/targetcoverage` uses the application registry and checks every Site and Tokens field; a temporary added field failed on all targets. Exact hosted fresh CMS gates passed. |
| DATA-08 | **Merged in #23 (`e18a828`).** Incomplete media saves with selectable placeholders; actual export reports exact paths and never emits broken sources. | Go domain/application/all-target tests and Chromium image/video export workflow |
| PERF-01 | **Backend verified in #25.** Inventory and canvas rendering read no media contents; a range request opens only the requested file. ZIP/folder publishing streams the media. | 478 MiB fixture: editor 9.83 MB and export 12.14 MB peak backend RSS; whole installed desktop memory is not inferred. |
| PERF-02 | **Browser verified in #25.** Visible draft, resolved layout and route summaries only; full persisted document is untouched. | 300-page typed payload 28,220 bytes, completed canvas response 17.1 ms peak in strict local replay. |
| PERF-03 | **Browser verified in #25.** 1,000-page visible outline and canvas render, not a truncated request. | 89,119 bytes, heading visible at 607 ms in an isolated browser test. Truly oversized scenes return localized 413 feedback. |
| PERF-04 | **Browser verified in #25.** Immutable node-path edits, windowed page outline and selective ribbon snapshots; sidebar eligibility no longer clones the project during render. Actions resolve against the latest commit. | Fewer than 40 DOM page rows at 1,000; End/Enter opens page 1,000, and 12 inputs peaked at 11.2 ms to a visible update opportunity locally, with no Chromium long task (50 ms or longer). |
| PERF-05 | **Backend verified in #25.** Warm text edits compare by metadata and do not read or replace unchanged managed media. | Fresh test process recorded 5.49 ms text save plus build for the 478 MiB fixture, and verifies a changed asset is copied once. |
| PERF-06 | **Static and real preview verified in #25.** Local sizes and static 480/960/1,600 renditions; native CMS loading and attachment behavior preserved. | Ten distinct images transferred 884,714 encoded bytes in a DPR2 mobile browser. Local supported images get intrinsic dimensions; remote/unsupported unknown sizes are not guessed. |
| PERF-07 | **Browser verified in #25.** Separate cache-backed 320px image previews, without downloads of originals on tile reopening. | 84 synthetic thumbnails totalled 2,226,196 body bytes; browser reopen reported zero transfer. |
| PERF-08 | **Local gates green in #25.** `task verify:perf` reproduces graph-wide startup gzip, backend RSS and serial browser budgets. | Required pull-request checks include startup/memory in Task check and serial real browser measurements after the e2e suite. |
| PERF-09 | **Still open.** Uploads still use base64 request bodies. | Separate from inventory, export and preview streaming. |
| PERF-10 | **Narrowed.** The older preview compiles generated pages, but does not keep original media bytes in its cache. | The current editor uses only the bounded visible-draft endpoint. |
| MNT-01 | **Merged in #23.** Home capabilities and reports use the registry declarations, not shared CMS labels. | See DATA-07 and the coverage guard. |
| MNT-02 to MNT-08 | **Historical audit remains.** The status here is not a claim that all maintenance findings were closed in Phase 4. | See the individual findings below. |
| MNT-09 | **New** | see below |

| Project, on the active branch | Keystroke to screen, typical / worst | Canvas update | Browser memory |
|---|---:|---:|---:|
| 5 pages | 16 / 24 ms | 23–46 ms | 14 MB |
| 60 pages | 40 / 56 ms | 66–100 ms | 51 MB |
| 300 pages | 104 / 184 ms | 237–291 ms | 82 MB |
| 1 page, 250 sections | 56 / 72 ms | 114–164 ms | 37 MB |

Typing became faster and memory at 300 pages fell by more than half. The main causes are still there.

## How it was tested

- Built with the pinned Go 1.26.12 and Wails 3.0.0. Server mode ran on Linux and was driven in Chromium. The native GTK4/WebKitGTK window was built, opened and used to open a project.
- The machine had 2 virtual cores at 2.3 GHz, close to a modest laptop. Numbers are for comparison and will differ elsewhere.
- Test projects were generated: 5, 60, 300 and 1,000 pages, one page with 250 sections, and one project with 478 MB of media.
- DATA-01, DATA-02, DATA-06 and DATA-07 were proven with temporary Go tests that are not in the repository. Their steps are given so they can be written again as permanent tests.

**Not tested:** WordPress live preview, `verify:fresh`, `verify:e2e`, `verify:live`, `verify:static`, `verify:fidelity` (all need Docker or Node 24.18+), and Windows and macOS.

## Measurements on main

| Project | Design file | Open | Keystroke to screen, typical / worst | Canvas update | Sent per keystroke | Browser memory |
|---|---:|---:|---:|---:|---:|---:|
| 5 pages | 0.08 MB | 0.4 s | 24 / 32 ms | 35–54 ms | 28 KB | 14 MB |
| 60 pages | 1.5 MB | 0.5 s | 48 / 72 ms | 65–97 ms | 520 KB | 45 MB |
| 300 pages | 7.6 MB | 0.9 s | **152 / 208 ms** | **267–285 ms** | **2.6 MB** | **202 MB** |
| 1,000 pages | 25 MB | opens | **canvas stays blank** | fails | 8.4 MB | not measured |
| 1 page, 250 sections | 1.9 MB | 0.6 s | 64 / 80 ms | 130–148 ms | 645 KB | 68 MB |

| Media test (478 MB) | Result |
|---|---|
| App memory before and after opening the project | 30 MB, then **1,436 MB** |
| Highest memory during uploads | **2,006 MB** |
| Add one 4 MB photo | 0.9–1.1 s |
| Add one 45 MB video | 3.8 s |

| Other | Result |
|---|---|
| Native window appears | 1.0 s |
| Export, 3 small pages, any target | 0.06–0.08 s |
| App code | 478 KB, 143 KB compressed |
| Static export of the Simple starter | 2 KB HTML and 11 KB CSS, no script |
| Race-enabled Go tests, 116 frontend tests, PHP lint, `bun audit` | all pass |

## Data safety: fix first

### DATA-01 · Critical · Uploads that overlap delete each other

**What happens.** When two files are added at the same moment, one can disappear although the app reported success.

**Proof.** Six uploads at once, ten rounds: of 60 uploads, 14 failed with an error and **29 were reported as saved but were not on disk**.

**Cause.** `AddAsset` (`internal/application/studio/assets.go:192`) reads the whole media folder, adds one file to that list, and calls `WriteTree` (`internal/adapters/fsstore/store.go:141`). `WriteTree` then deletes every file that is not on the list. A second upload that finished in between is not on it. `RemoveAsset` (`assets.go:217`) has the same flaw. The larger the folder, the longer the dangerous moment.

One upload button sends its files one by one, so this needs two upload places, two windows, or another program writing to the folder.

**Fix.**
1. Add `WriteFile` and `RemoveFile` to `ports.ProjectStore`, each touching one file. Create the new file so that an existing name is refused.
2. Use them in `AddAsset` and `RemoveAsset`. Keep `WriteTree` for build folders only.
3. Hold one lock per project while a name is chosen and the file is written.

**Done when** a test with 6 parallel uploads, repeated 50 times under `-race`, always finds 6 files.

### DATA-02 · Critical · Adding one picture deletes other things in the media folder

**What happens.** Links and empty folders that the user placed in `design/assets` are removed when any file is uploaded. So is a file that another program copies in during the upload. This breaks the rule in AGENTS.md: never delete anything outside `.studiora/` without asking.

**Proof.** A symbolic link and an empty folder in `design/assets` were both gone after one upload.

**Cause.** The same `WriteTree` clean-up, from `store.go:167`. `ReadTree` skips links, so they look like leftovers.

**Fix.** DATA-01 solves it. Also make `WriteTree` refuse to run outside `.studiora/`.

**Done when** a test shows that a link, an empty folder and an unknown file all survive an upload and a removal.

### DATA-03 · Critical · After a failed save, Save does nothing

**What happens.** If a save fails once, for example because a disk was unplugged or full, the badge stays on "Save failed". File › Save looks normal but does nothing, also after the cause is gone. Only another edit starts a new save. Someone who makes one last change and presses Save loses it.

**Proof.** The project file was made unreadable during an edit and then put back. File › Save: still "Save failed", nothing on disk. After one more typed letter: saved.

**Cause.** The save effect stops unless the state is `dirty` (`frontend/src/studio/Studio.tsx:328`). A failure sets `error` (`:355`), and File › Save only raises a counter (`:574`).

**Fix.** Let File › Save set the state to `dirty` when there is unsaved work. After a failure, try again by itself after 2, 5, 15 and 30 seconds. Add a Retry button to the badge.

**Done when** a browser test blocks one save, unblocks it, and sees the design saved both by itself and through File › Save.

### DATA-04 · Critical · Reload after a conflict throws the user's work away

**What happens.** When the design changed on disk, the badge says "Changed elsewhere" with a Reload button. Reload replaces the user's version without a question and empties the undo list.

**Proof.** Typed text, caused a conflict, pressed Reload: the text was gone and Undo was disabled.

**Cause.** `onReload` calls `load()` directly (`Studio.tsx:487` and `:828`). `load` resets the document and both history lists (`:188`).

**Fix.**
1. Before loading, keep the user's version under File › History as "Your version before reload".
2. Offer three choices: keep mine, take the other, or compare. `CompareVersion` already exists.
3. Keep the undo list, so that one Undo brings the user's version back.

**Done when** a browser test creates a conflict, takes the other version, and gets its own text back with Undo and from History.

### DATA-05 · High · Closing the window right after an edit loses that edit

**What happens.** Saving waits 600 ms after the last change, or up to 3 s if set so in Preferences. Closing the window in that time drops the change without a warning.

**Proof.** In server mode the tab was closed 150 ms after typing. The text was not on disk and no question was asked. The desktop window has no close handler in the code either; that case was read, not run.

**Cause.** Nothing listens for closing: there is no `beforeunload` in the frontend and no window-closing hook in `internal/bootstrap/wails.go`. The leave check only covers "← Projects".

**Fix.** On the desktop, hold the close event, save, then close, and ask only if saving fails. In the browser, save when the page is hidden and use `beforeunload` while something is unsaved.

**Done when** a native test and a browser test both find the last edit on disk after an immediate close.

### DATA-06 · High · Saved versions can vanish

**What happens.** Versions are written with the same read-everything, write-everything step, so two at once lose some. They also live in `.studiora/`, which Git ignores and which `docs/PROJECT-FORMAT.md` describes as something Studiora can rebuild. History cannot be rebuilt, and anyone who clears that folder loses it.

**Proof.** Six versions kept at once left two on disk. `internal/application/studio/history.go:92` and `:160`.

**Fix.** Write and delete single files, as in DATA-01. Move history to `design/history/`, and read the old place once. Correct PROJECT-FORMAT.md and record the decision as an ADR.

**Done when** the parallel test keeps all six, and deleting `.studiora/` leaves the history intact.

### DATA-07 · High · The Drupal export drops settings without saying so

**What happens.** Site language, text direction, favicon, theme thumbnail and the scroll-to-top link are missing from the Drupal theme, and the report does not mention them. AGENTS.md forbids exactly this.

**Proof.** The Simple starter with these five settings was compiled for all four targets. The HTML, WordPress and WooCommerce targets used or reported the settings. Drupal reported only its general install note. Its stylesheet contains the scroll-to-top style, but the page template has no link.

**Cause.** `Compatibility` in `internal/adapters/targets/drupal/target.go` checks pages, parts, templates, custom CSS and custom JavaScript only. The guard that should catch it covers two targets: `var targets = []ports.Target{html.Target{}, wordpress.Target{}}` in `tests/targetcoverage/coverage_test.go:26`.

**Fix.**
1. Report or compile each missing setting in the Drupal target.
2. Run the coverage guard over every target in the registry. Its helper asks for live output, which Drupal and WooCommerce refuse, so give it an export mode.
3. Compare every field of `design.Site` and `design.Tokens` through reflection, so a new field cannot be forgotten.

**Done when** the guard runs for all registered targets and adding a field to `design.Site` fails the build until each one handles it.

### DATA-08 · Medium · Unfinished elements are exported as broken ones

**What happens.** A new Image starts with the address `https://`. Validation accepts it, the export contains `<img src="https://" alt="">`, and the dialog says "Everything in this project exports to this CMS."

**Cause.** The defaults in `frontend/src/studio/doc.ts:1391` (image), `:1448` (logo), `:1484` (social link) and `:1548` (video), and `SafeURL` in `internal/domain/design/validate.go:49`, which accepts an address with no host.

**Fix.** Start these elements empty and marked as unfinished. Refuse `http(s)` addresses without a host. List unfinished elements before export, each with a link to it. See UX-02.

**Done when** a design with an empty image can be saved, shows a placeholder, and is named in the export report of every target.

## Performance

### PERF-01 · High · All media is held in memory

**Cause.** Opening a project lists its media by reading every file completely (`Assets` in `assets.go:165`, `canvasFiles` in `internal/application/studio/canvas.go:84`). The bytes stay in memory, and reading them leaves more behind, so 478 MB became 1.4 GB. On a computer with 4 GB, this can stop the whole system.

**Fix.**
1. Change `Source.Assets` from bytes to a small file interface: name, size, hash and open. Targets mostly need names.
2. List media from file information only.
3. Serve canvas media directly from disk.
4. Stream files into the zip during export.

**Done when** opening the 478 MB test project keeps the app below 150 MB, and exporting it stays below 250 MB.

### PERF-02 · High · Every keystroke sends and parses the whole design

**Cause.** The canvas posts the full design for each animation frame with a change (`frontend/src/studio/Canvas.tsx:202` and `:266`). At 300 pages that is 2.6 MB per letter, parsed again in Go and rendered for one page.

**Fix, in this order.**
1. Send only what the visible page needs: that page, its template, its parts, menus, tokens and site settings, plus a short list of page names and addresses.
2. Later, keep the document in Go for the open session and send only changes, each with a revision number.

**Done when** a keystroke in the 300-page project sends less than 100 KB and the canvas updates in under 60 ms.

### PERF-03 · High · Large sites get a blank canvas

**What happens.** At 1,000 pages the request is 8.4 MB and the server refuses anything above 8 MB (`internal/presentation/desktop/preview.go:98`). The canvas stays white with "Preview couldn't update", and Retry can never succeed.

**Fix.** PERF-02 removes the cause. Until then, answer with a clear "too large" status and say so in the message.

**Done when** the 1,000-page project shows its home page in under 2 seconds.

### PERF-04 · Medium · Studio redraws everything on each change

**Cause.** One component holds nearly all state (`Studio.tsx`, 974 lines), so one letter redraws the ribbon, outline, canvas frame and inspector. At 300 pages this caused 15 blocks of the main thread, the longest 176 ms. All page rows are drawn even when they are out of view. The app does avoid much other work: one render at a time and unchanged canvas elements are kept.

**Fix.** Put the document in a small store and let each panel subscribe to its part. Remember the ribbon's command list by selection and not by text. Draw only visible rows in the page list.

**Done when** typing in the 300-page project causes no block above 50 ms.

### PERF-05 · Medium · Live preview re-reads all media on every save

**Cause.** With a live site running, each save calls `build` (`internal/application/studio/service.go`). It reads all media, compiles everything, then reads all old output again to compare (`store.go:160`). With 478 MB that is about 1 GB of disk reading per save. This was found by reading the code; the live preview could not run here.

**Fix.** Compare by size, time and hash. Copy or link media only when it changed. Rebuild only files that depend on the edit.

**Done when** a text change in the media project reaches the live folder in under 300 ms.

### PERF-06 · Medium · Published images are heavy and make pages jump

**Cause.** Images are written without width, height, lazy loading or smaller versions (`internal/adapters/targets/html/target.go:468`, `internal/adapters/targets/wordpress/blocks.go:185`). The original file is shipped, so a 6 MB phone photo reaches every visitor.

**Fix.** Store the size of each image when it is uploaded. Write `width`, `height` and `decoding="async"`, and `loading="lazy"` for images below the first section. In the static target, make 480, 960 and 1,600 pixel versions with `srcset`. In a CMS target, let the CMS make them.

**Done when** `verify:static` finds no image without dimensions and a page with ten phone photos loads less than 1 MB on a phone.

### PERF-07 · Medium · The media window loads full-size originals

**Cause.** Thumbnails use the original file (`frontend/src/studio/assets.tsx:198`), and every answer says `no-store` (`preview.go:200`), so reopening the window loads them again. Each upload also changes the address of every thumbnail (`bust`, `assets.tsx:101`).

**Fix.** Make 320-pixel thumbnails in `.studiora/cache/`. Use the file's hash in its address and let the browser keep it.

**Done when** opening the window with 84 files loads less than 3 MB and reopening it loads nothing.

### PERF-08 · Medium · Nothing stops the app from getting slower

**Cause.** `BenchmarkCanvasRendering` exists but no workflow runs it, and no limit exists for app size, typing or memory.

**Fix.** Add a `verify:perf` task with the four generated projects from this audit and these limits, and run it on pull requests:

| Measure | Limit |
|---|---|
| Keystroke to screen at 300 pages | 50 ms |
| Canvas update at 300 pages | 60 ms |
| App memory with 500 MB of media | 150 MB |
| App code loaded at start, compressed | 180 KB. Load windows such as the template gallery and icon library when they are opened |
| Open 1,000 pages | 2 s |

### PERF-09 · Low · Uploads travel as text

Files are turned into base64 text inside JSON (`assets.tsx:45`), which adds a third to the size and several copies in memory. Send the bytes with a normal upload request, and show progress.

### PERF-10 · Low · An older preview path keeps a second copy

`PreviewFile` (`service.go:183`) compiles the whole site and keeps all files, media included. The frontend now uses the canvas endpoint, and I found no caller of the old path there. Check the tests and tools that use it, then remove it or drop its cache.

## Maintenance

### MNT-01 · Medium · CMS names have reached the generic part

The structure is good: only `internal/bootstrap` names the targets in code. These places still do, and a new CMS would have to change them:

| Place | Now | Change to |
|---|---|---|
| `frontend/src/wizard.ts:39` | starts with `wordpress` | the first available target |
| `frontend/src/i18n/messages.ts:522`, `:568`, `:575` (and French) | help texts name WordPress and WooCommerce | texts supplied by the target |
| `frontend/src/studio/ready.ts:19` | switch tied to one exporter | a capability of the target |

**Fix.** Add a capability list to `TargetInfo`: for each design feature, native, emulated, companion or none. Let Studio, the export report and the coverage guard read it. Add a test that fails when a CMS name appears in the core or in the interface texts. Stories: ADP-CAP-01 to ADP-CAP-07.

### MNT-02 · Medium · The documents disagree with the code

- `docs/ARCHITECTURE.md:15` and `:26` still call Drupal and WooCommerce planned.
- In `docs/ROADMAP.md`, M2 lists menus, image upload and device styles as open, while STATUS.md proves them done.
- `docs/PROJECT-FORMAT.md:4` says that `.studiora/` can be rebuilt (see DATA-06).

Another agent reading these will plan the wrong work. Correct them now, and make the status of targets a table that a test compares with the registry.

### MNT-03 · Medium · A few very large files

`tabs.ts` has 1,886 lines, `doc.ts` 1,821, `panels.tsx` 1,035 and `Studio.tsx` 974. Two agents editing them at once will collide. Split `tabs.ts` by tab, `doc.ts` into model, vocabulary and operations, and move saving out of `Studio.tsx` into its own hook with its own tests. DATA-03 and DATA-04 exist because that logic cannot be tested alone today.

### MNT-04 · Medium · Thin tests where the risk is

No frontend component has its own test; there are 15 files of helper tests and the browser run. The Go side of conflicts is tested, but what the interface does after a conflict or a failed save is not. In Go, the weakest packages are `slideshow` (45% of statements), `application/projects` (56%) and `drupal` (62%), against 92% for `domain/design`.

### MNT-05 · Low · Styles are defined twice

`frontend/src/styles.css` holds the first ribbon design (from line 110) and a second one that overrides it (from line 320). Delete the first. It makes every visual fix harder to reason about.

### MNT-06 · Low · Windows and macOS are compiled but never opened

The release checks build on both and start neither. Add one start, open and close test per system before any installer is signed.

### MNT-07 · Low · Brand files weigh 13 MB

They are downloaded with every copy of the repository. Keep the few files the app uses and move the rest to a release or a separate repository.

### MNT-08 · Low · Errors from Go are always English

French users see messages such as `embed needs "video"` (`internal/domain/design/validate.go:317`). Send a code and its values, and write the sentence in the interface. See UX-04 and UX-14.

### MNT-09 · Low · One check gives different answers

On `f93b8e0`, `fresh-wordpress-languages` failed in the run started by the push and passed in the run started by the pull request. Find out why before trusting or ignoring it. Never retry it until it is green without knowing the cause.

## What is already good

Keep these as they are:

- The design is neutral, targets are pure, and dependencies point inward.
- The canvas is sandboxed, with a policy that forbids all script.
- The local server refuses other websites and foreign host names (403 in every case tried), and refuses to listen beyond this computer.
- Single files are written safely, with a temporary file, a flush and a rename.
- Map and video embeds load nothing until the visitor agrees.
- The static output is small, clean and needs no script.

## Order of work

1. DATA-01, DATA-02 and DATA-06 together, since they share one cause.
2. DATA-03, DATA-04 and DATA-05 together, by moving saving into its own tested hook (MNT-03).
3. DATA-07 and MNT-01, which make "any CMS" true.
4. DATA-08 with UX-02.
5. PERF-01, PERF-05 and PERF-07 together, by replacing media bytes with files.
6. PERF-02 and PERF-03, then PERF-04.
7. PERF-08, to keep what was won.
8. The rest when the code nearby is being changed.

Before each commit run `wails3 task check`. For DATA-07, DATA-08 and PERF-06 also run `wails3 task verify:fresh`, and for PERF-02 also `verify:fidelity` and `verify:e2e`. Record the evidence in STATUS.md.
