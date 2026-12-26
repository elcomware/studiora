# Architecture

## The idea in one picture

```
 Desktop app (Wails 3), one frontend, one window (ADR 0010)
 ┌───────────────────────────────────────────────────────────────────────┐
 │ Project list  ⇄  Studio (/?studio=<dir>, "← Projects" goes back)      │
 │ projects, wizard    pages │ canvas (iframe /preview/…) │ inspector      │
 │        │                    │ autosave, Export as…, Live preview      │
 │        ▼ Wails bindings     ▼                                         │
 │ Go core (CMS-neutral)                                                 │
 │   design/site.json ──► Target port ──► WordPress adapter ─► block theme│
 │   (source of truth)               ├──► HTML adapter ──────► static site │
 │                                   ├──► Drupal, Joomla, WooCommerce     │
 │                                   │    (planned, shown as "coming")    │
 │                                   └──► SiteRuntime (WordPress:         │
 │                                        Playground) for live preview    │
 └───────────────────────────────────────────────────────────────────────┘
```

**Build once, export as any CMS.** A site or theme project stores a neutral
design (`design/site.json`): colours, fonts, header, footer, page layouts,
pages and menus. Each CMS has one **target adapter** that compiles the design
into that CMS's own format: a WordPress block theme, a static HTML site, and
later a Drupal theme or a Joomla template. Studio edits only the design, so
the editor is the same whatever the CMS (ADR 0008).

A project still has a **home CMS**, chosen in New Project. It gives the
project its live preview on the real CMS and its default export. "Export as…"
lists every target. Each target first reports what it cannot carry
(`Compatibility`), then writes zips.

**Plugins are different.** A plugin is code written against one CMS's hooks
and APIs, so plugin projects stay with their home CMS and cannot be exported
to another. A neutral app model compiled per CMS is on the roadmap
(content types, fields, settings, roles, blocks). Hand-written code will
always stay with its CMS.

## Go layers (`internal/`)

Dependencies point inward: `presentation → application → ports ← adapters`.
`domain` imports nothing of ours, and only `bootstrap` knows everything.

| Package | Role |
|---|---|
| `domain/design` | The neutral design document: types, node vocabulary, validation (`Validate`), safe URLs. No CMS knowledge. |
| `domain/project` | Manifest (`studiora.json` schema 2): kind, home target, pins, slug rules; folder `Layout`. |
| `domain/export` | Bundles (in-memory `path → bytes`), zip naming, excluded files. |
| `ports` | `Target`, `PluginTarget`, `Targets`, `SiteRuntime`, `ProjectStore`, `DesignStore`, `Archiver`, `Starters`, `RecentProjects`. |
| `application/projects` | Create (checks kind × target × starter), open, recents, catalogues. |
| `application/studio` | Load and save the design (validated, revision-checked), canvas preview (cached per revision), compatibility, Export as, live site (build, start, rebuild on save). |
| `adapters/targets/wordpress` | Design → block theme (`theme.json` v3, templates, parts, inline Navigation); plugin packaging and personalisation; WordPress file headers. |
| `adapters/targets/wordpress/playground` | Live WordPress via `@wp-playground/cli` (ADR 0003). Decides all WordPress mounts. Runs another CMS when given a `Kit`. |
| `adapters/targets/drupal/preview` | The kit for a live Drupal (ADR 0025). |
| `adapters/targets/html` | Design → static site (mobile-first CSS from tokens, relative links, skip link). With `Preview`, marks nodes with `data-studiora` and includes drafts. |
| `adapters/targets/registry` | Available and planned targets. |
| `adapters/fsstore` | Project folders: safe create, atomic writes, design revisions, in-place tree sync. |
| `adapters/starters`, `archive`, `recents`, `pluginfs` | Embedded starters, deterministic zips, recent list, companion extraction. |
| `presentation/desktop` | Wails-bound API (DTOs only), `Shell()` (desktop or browser shell, ADR 0009) and the `/preview/` HTTP handler. |
| `bootstrap` | Composition root, Wails windows and dialogs, asset and preview routing. `-tags server` builds the browser shell (`shell_server.go`). |
| `presentation/httpbridge` | Serves the API over plain HTTP by Wails binding id, for `verify:e2e` only. |

Embedded assets: `starters/` (neutral designs and per-CMS plugin starters).
CMS-specific assets live with their adapter, e.g. the WordPress companion
plugin in `adapters/targets/wordpress/companion/`.

## Paths through the system

**Editing.** Studio keeps the design in memory, applies edits through pure
helpers (`frontend/src/studio/doc.ts`) and autosaves after 600 ms. Go
validates and writes with a revision check (`ErrConflict` if the file changed
since it was loaded). The canvas reloads `/preview/<id>/<page>?v=<revision>`.
Validation issues carry node paths (`page:home/0/1`), the same ones the
preview marks, so Studio highlights the node at fault.

**Canvas.** The Go preview handler compiles with the HTML target
(`Preview: true`) and serves the files same-origin with a CSP that forbids
scripts. Studio attaches click-to-select from the parent window, so the
design itself never runs code.

**Live preview (home CMS).** `StartLive` compiles for the home target into
`.studiora/build/<target>/`, then starts its runtime. For WordPress,
Playground runs with these mounts:

| Host | Inside WordPress | When |
|---|---|---|
| WordPress itself, one read-only copy in Studiora's cache for all projects (ADR 0026) | `/wordpress/wp-admin`, `wp-includes` and the files beside them | before install |
| `.studiora/runtime/wordpress/` | `/wordpress/wp-content` | before install, so the SQLite database persists |
| `.studiora/build/wordpress/<slug>/` | `themes/<slug>` or `plugins/<slug>` | after install |
| extracted companion plugin | `plugins/studiora` | after install |

Saving the design while the site runs rebuilds the build folder in place, so
a browser refresh shows the change. Leaving Studio stops its site; quitting
stops every site and waits for them (process-group kill, `verify:server`).

**Export.** `ExportAs(target)` compiles and writes one zip per bundle into
`exports/` as `<slug>-<target>-<kind>-<version>.zip`, with the bundle root as
the zip's single top folder. An extra plugin has a name of its own in place of
the kind, so two never overwrite each other.

## What a target must do

1. `Info`: id, name, the kinds it builds, live or not, default pins.
2. `Compatibility(src)`: every design feature it cannot express, as issues.
   This is how a CMS-specific gap is shown to the user instead of silently
   dropped.
3. `Compile(src)`: pure; validate the design, return bundles.
4. Optionally a `SiteRuntime` for a live preview, and `PluginTarget` if it
   builds plugins.

Its tests must compile every shipped starter. A target that produces
installable output needs a fresh-install check like `tests/fresh` before its
milestone closes.

## Data and contracts

- Project format: [PROJECT-FORMAT.md](PROJECT-FORMAT.md)
- Versioned interfaces: [contracts/](contracts/README.md)
