# Studiora editor release readiness

This pass targets the local edit–preview–save loop. It does not turn the
desktop browser shell into a network service or publish installers.

## Editor architecture and checks

- The canvas is a persistent, scriptless preview document. It displays the
  latest in-memory draft without waiting for an autosave. Plain text edits
  echo in place; the Go HTML renderer supplies the active view and styles.
  Unchanged elements are not recreated. The document, selection and scroll
  stay in place on an ordinary edit. Switching pages intentionally starts at
  the top. Disk saves still use revision checks and can refuse invalid edits.
- Rendering uses one request in flight with one latest pending snapshot.
  Stale responses cannot overwrite newer selections. The canvas keeps the
  most recent visual if an intermediate draft is invalid; the save badge
  and inspector still display validation issues.
- The real CMS preview is separate from the editing canvas. Startup can take
  time, especially on an uncached machine; the app reports progress without
  freezing the canvas. Keeping a live site open does not delay a local
  design save: CMS refreshes run separately and coalesce rapid changes.
  The browser shell is intended for local use only.
- Review the project in a clean installation before putting it into
  production, especially any third-party CMS packages, custom HTML/CSS
  assets, and system dependencies. The preview cannot run site scripts.

## Performance baseline

On cloud Linux/amd64 (AMD EPYC 9V74; synthetic 100-page fixture, no network
or disk I/O in the renderer benchmark), one active view took approximately
0.26 ms and allocated 86 KB; the previous whole-site compilation path took
3.84 ms and allocated 1.06 MB. That compares renderer work only, not
end-to-end input latency or a user's specific machine. Reproduce with:

```sh
go test -run '^$' -bench '^BenchmarkCanvasRendering$' -benchmem ./internal/adapters/targets/html
```

The Chromium test holds the actual disk-save acknowledgement while typing,
then confirms the text appeared in the same canvas document and its
unchanged navigation node remained intact. A separate regression seeks
a local clip, holds the save, inserts a paragraph immediately before the
clip, and verifies the same clip element and playhead survive both the edit
and the save. Ambiguous duplicate media and deliberate movement across
different containers still do not have persistent content IDs.
The catalogue and draft canvas share **metadata** without reading media
contents. A media request opens only its file. Performance regression gates
cover compressed startup JavaScript, isolated Go backend memory with a
478 MiB fixture, visible typing response and a 1,000-page browser canvas.
Run `wails3 task verify:perf`; installed desktop resource use is separate.

## Reference study

| Reference | Pattern adopted or reserved |
|---|---|
| [Pinegrow local editor](https://pinegrow.com/docs/getting-started/quick-intro-to-the-pinegrow-web-editor/) | Edit local projects directly; keep the preview, structure, and properties together. |
| [Webflow canvas](https://help.webflow.com/hc/en-us/articles/33961319255059-Webflow-canvas-overview) and [style panel](https://help.webflow.com/hc/en-us/articles/33961362040723-Style-panel-overview) | Coordinate selection and breadcrumbs; inherited-style labels are follow-up, not a release claim. |
| [Framer preview](https://www.framer.com/help/articles/how-to-preview-your-site/) | Keep device-width preview separate from publishing. |
| [WordPress Site Editor](https://wordpress.org/documentation/article/site-editor/) | Keep local saves separate from export; make shared template/part editing contexts clear. |
| [Office ribbon keyboard behavior](https://support.microsoft.com/en-us/accessibility/windows/use-the-keyboard-to-work-with-the-ribbon) | Keep compact commands and keyboard access rather than copying product visuals. |

Offline editing, browser and native checks do not prove signed installers or
all combinations of OS/browser/CMS versions. See the [roadmap](ROADMAP.md)
and [status](STATUS.md) for the project-wide support boundaries.
