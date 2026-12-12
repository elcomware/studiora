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

## History
| Date | Change |
|---|---|
| 2026-12-12 | Initial: manifest schema 1 (with `kind`), boot contract 1, REST contract 1 |
| 2026-12-12 | Generic core (ADR 0008). Manifest schema 2: `target` and `pins` replace `cms` and `wordpress`. Design schema 1 added. `window.studiora` boot contract removed with the in-WordPress Studio. REST contract 2: `theme/sync` removed (themes are compiled from the design). Canvas preview contract added. |
