# Project format (manifest schema 2, design schemas 1–19)

A Studiora project is a plain folder. The user owns everything outside
`.studiora/`. Studiora can rebuild `.studiora/`, except the live site's
database, which holds content typed into the local CMS directly.

```
acme-bakery/
  studiora.json          manifest (below)
  design/                site and theme projects
    site.json            the neutral design: the source of truth
    assets/              images used by the design (assets/<file>)
  plugin/                plugin projects instead of design/: code for the home CMS
    plugin.php           WordPress: main file, activation path <slug>/plugin.php
    blocks/<name>/       WordPress: one folder per block
  add-ons/<id>.json      what an add-on keeps in this project, if any
  exports/               zips handed to the user (git-ignored)
  .gitignore             ignores .studiora/ and exports/
  .studiora/             editor and runtime state (git-ignored)
    build/<target>/      compiled bundles for the live preview
    runtime/<target>/    the live CMS's state (WordPress: wp-content incl. SQLite)
    logs/<target>.log    last runtime output
```

## studiora.json

```json
{
  "schema": 2,
  "id": "p_3f9c2a1b7d4e8f60",
  "name": "Acme Bakery",
  "slug": "acme-bakery",
  "kind": "site",
  "target": "wordpress",
  "pins": { "wordpress": "7.2", "php": "8.3" },
  "starter": { "kind": "template", "id": "simple" },
  "createdAt": "2026-12-12T17:00:00Z"
}
```

| Field | Rule |
|---|---|
| `schema` | Readers refuse a newer schema. Schema 1 (development builds before ADR 0008) is refused with a "create it again" message. |
| `name` | 1–80 characters, no control characters (targets write it into file headers). |
| `slug` | 2–60 chars, `a-z0-9-`, starts with a letter; the theme/plugin folder, text domain and block namespace. |
| `kind` | `site`, `theme` or `plugin` (ADR 0007). |
| `target` | The home CMS (`^[a-z][a-z0-9-]{1,31}$`, registered in the app): live preview and default export. |
| `pins` | Runtime versions fixed at creation, so a project opened a year later boots the same stack. Keys belong to the target. |
| `starter.kind` | `blank` or `template`. |

## design/site.json

```json
{
  "schema": 1,
  "revision": 7,
  "meta": { "name": "Acme Bakery", "version": "0.1.0", "description": "", "author": "" },
  "tokens": {
    "colors": [{ "slug": "accent", "name": "Accent", "value": "#3858e9" }],
    "fonts": [{ "slug": "body", "name": "System", "stack": "system-ui, sans-serif" }],
    "fontSizes": [{ "slug": "large", "name": "Large", "value": "1.5rem" }],
    "contentWidth": "720px", "wideWidth": "1200px",
    "base": { "background": "base", "text": "contrast", "font": "body", "headingFont": "heading", "lineHeight": "1.6" }
  },
  "parts": [{ "id": "header", "name": "Header", "area": "header", "nodes": [] }],
  "templates": [{ "id": "index", "name": "Index", "nodes": [] }],
  "pages": [{ "id": "home", "slug": "home", "title": "Home", "status": "publish", "home": true, "nodes": [] }],
  "menus": [{ "id": "main", "name": "Main", "items": [{ "label": "About", "page": "about" }] }]
}
```

- `revision` increases on every save. A save based on an older revision is
  refused, so two editors never silently overwrite each other.
- Nodes are `{ "type", "props", "children" }`. Props are strings. The types
  and their props are listed in `internal/domain/design/vocabulary.go`:
  `group`, `columns`, `column`, `spacer`, `heading`, `paragraph`, `button`,
  `image`, `site-title`, `menu`, and the template-only `part`, `content` and
  `page-title`.
- A template needs `index`. `page` and `front-page` are used when present.
- Node paths (`part:header/0/1`, `template:index/2`, `page:about/0`) name a
  node in issues and in preview output.

All rules live in `internal/domain/design/validate.go`; tests cover each one.

### Project-private list styles

The optional `listStyles` catalog records a named marker appearance by nesting
level and native list kind. It stores no list items, links or ongoing references
to lists. It is absent from published adapter inputs, public packages and
rendered canvas frames; private saves and kept versions preserve it.

A project with list styles writes schema 14. The editor retains that schema
guard when styles are removed or an older snapshot is restored. Normal projects
with no catalog keep their existing schema. Published data uses the schema
required by its active content independently of this private editor setting.

An explicitly selected `listStyleDefaults` entry can name a saved style for
new bullet or numbered lists of the matching kind. These editor choices require
schema 15, remain private and keep the same sticky protection after clearing.
A default copies appearance onto a fresh ordinary list inserted with the
List command, or the Numbered list command in the command finder. It does not
restyle existing, pasted, converted
or library lists. Removing a saved style also clears any default pointing at it.

A page may contain a `published-page-list` node (schema 16). It has no
authored child rows. `pageListLimit` is required and is a decimal string
from 1 to 24. `pageListOrder` is `project` (default) or `title` (case-folded,
not locale collation). `pageListHome: "true"` includes home destinations,
including translated home. The owning page is always excluded. One title
link is required in the generated item; an optional `pageListBadge` (up to
40 characters) can appear before or after it via `pageListBadgePosition`
(default after). `pageListEmpty` (up to 160 characters) is optional plain
copy shown only when the list has no results. The resolver chooses only
published pages in the owning page's configured language, even during
preview. The published schema retains this node; removing the last one
does not downgrade the editor's saved schema. Destinations are typed
page identities, not URLs stored in the authored pattern.

A line divider with an independently authored colour stores
`dividerFixedColor` as an opaque `#RRGGBB` value (schema 17). The field
is distinct from a palette colour token and does not follow palette changes.
Existing documents using only palette colours are not upgraded. Once saved
at schema 17, an editable document keeps that protection even if the fixed
colour is removed. Keep an untouched pre-upgrade project copy when testing
rollback to an older build. Browser recovery leaves newer unreadable draft
records untouched.

An adaptive card grid is an ordinary Group with `layout: "adaptive-grid"`
and a canonical whole pixel value `gridMinCardWidth` from 160 to 480 (schema
18). Its authored children are not fixed cells and keep their source order.
It does not use a row count, column count, spans or inherited parent tracks.
Preview and Static HTML calculate columns from the actual available width.
WordPress and WooCommerce export an editable native Grid Group; older core
versions may leave empty tracks instead of expanding sparse rows. Drupal
shows the static one. Older documents
that do not use this layout are not upgraded.

A shared line divider style stores its private `dividerStyles` catalogue
entry and a stable `dividerStyleRef` on linked line nodes (schema 19).
Each link retains ordinary resolved appearance for the line pattern,
thickness and its palette or literal colour. Width, anchors, spacing,
alignment and meaningful topic-break semantics remain local. Published
projections remove the reference and catalogue without changing the
resolved divider. Unresolved, conflicting or incompatible references
are not silently repaired by a save.

### Kept design versions

Named design versions are kept in `design/history/`, so clearing generated
state in `.studiora/` will not delete them. On opening history, Studiora
imports readable legacy versions from `.studiora/history/` without deleting
or changing the original files. It also looks for versions kept after a
rollback to an older build. A valid durable copy wins when both directories
contain the same ID; neither file is overwritten. An explicit deletion records a
tombstone before unlinking the new snapshot so a retained or re-imported legacy
file cannot make that version visible again. Older versions of Studio do not
read the new version directory or these deletion records. The optional
`draft: true` flag marks a recovery snapshot that may be incomplete. Studio
can reopen it for editing without replacing the saved design; it runs the
usual validation before applying any subsequent save.

Asset and version writes publish a complete, flushed file without replacing
an existing destination. The directory entry is not explicitly synchronized
against hardware or power loss. Filesystems without hard-link support reject
new writes without replacing existing files; NTFS, APFS and filesystem-specific
durability remain separate verification targets.
