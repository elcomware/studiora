# Contracts

Interfaces that separately built pieces depend on. Changes are additive, or
they bump the version and add a row to the history.

## 1. Project manifest: `studiora.json` schema 2
Defined in [PROJECT-FORMAT.md](../PROJECT-FORMAT.md) and
`internal/domain/project`.

## 2. Design document: `design/site.json` schema 1
Defined in [PROJECT-FORMAT.md](../PROJECT-FORMAT.md) and
`internal/domain/design`. The node vocabulary is part of the contract. The
frontend mirror (`frontend/src/studio/doc.ts`) is tested against the Go list.

## 3. Target port
`ports.Target` (`Info`, `Compatibility`, `Compile`), `ports.PluginTarget`
and `ports.SiteRuntime`. Compile is pure. Bundles carry their root folder and
version.

## 4. Canvas preview
- `GET /preview/<projectID>/<file>`, same-origin with Studio. Only projects
  loaded in this app session are served. Path traversal returns 404.
- Responses carry `Content-Security-Policy: … script-src 'none' …`.
- Every rendered node has `data-studiora="<scope>:<id>/<i>/<j>…"`, the same
  path format as validation issues.

## 5. REST: `studiora/v1`, contract 2 (WordPress companion plugin)
Requires `edit_theme_options`.

| Route | Status |
|---|---|
| `GET /studiora/v1/status` → `{contract, version, wp, php, theme}` | live; verified on fresh WordPress 7.2 |

## 6. Live content: `pages.json` format 1 (WordPress live preview)
`Source.Live` (additive) asks a target for live-preview output. For a website
the WordPress target then adds a content bundle `<slug>-content/pages.json`,
which the runtime mounts at `wp-content/studiora-content/`. The companion
plugin (0.3.0+, only when `STUDIORA_DESKTOP`) syncs it into pages whenever the
file changes. Exports never set `Live`, so exported zips are unchanged.

```json
{"version": 1, "pages": [
  {"id": "home", "slug": "home", "title": "Home", "status": "publish",
   "front": true, "template": "", "content": "<!-- wp:heading -->…"}
]}
```
- `id` is the design page id; the plugin stores it in the `_studiora_page`
  meta and finds pages by it, so a slug change updates the page.
- `status` is `publish` or `draft`; `front` marks the home page;
  `template` is a custom page template id or empty.
- Pages created by the plugin that leave the design are deleted (they are
  copies of the design). Other pages are never touched. A newer `version` is ignored.

Defined in `internal/adapters/targets/wordpress/content.go` and
`companion/studiora/includes/class-studiora-content.php`.

## History
| Date | Change |
|---|---|
| 2026-12-12 | Initial: manifest schema 1 (with `kind`), boot contract 1, REST contract 1 |
| 2026-12-12 | Generic core (ADR 0008). Manifest schema 2: `target` and `pins` replace `cms` and `wordpress`. Design schema 1 added. `window.studiora` boot contract removed with the in-WordPress Studio. REST contract 2: `theme/sync` removed (themes are compiled from the design). Canvas preview contract added. |
| 2026-12-12 | `Source.Live` and live content format 1 (`pages.json`), companion 0.3.0: a website's pages show on the live preview. REST contract unchanged. |
