# 0007: Project kinds: website, theme only, plugin only

**Context.** Studiora is not only for whole sites. People also want to build
a reusable theme on its own, or a plugin (custom blocks first) on its own.

**Decision.** `studiora.json` has a required `kind`: `site`, `theme` or
`plugin`. It was added before any project existed, so schema 1 carries it.
- `site`: a design (`design/site.json`) with pages. Exports a theme for any
  target, plus content (M3).
- `theme`: a design. Exports a theme for any target.
- `plugin`: `plugin/` (`plugin.php` + `blocks/*`). Exports plugin zip. The local
  site keeps WordPress's default block theme and activates the plugin every
  boot.

Starters declare which kinds they serve. Creating a project with a starter of
another kind is refused. Plugin starters use placeholder identity
(`studiora-starter` / "Studiora Starter") rewritten at creation into the
project's slug (text domain, block namespace) and name.

**Consequences.** One runtime, one editor and one export path serve all
kinds. `task verify:fresh` checks one project of each kind on stock WordPress.
Studio still needs a Blocks panel for plugin projects (roadmap M2b).

**Update (ADR 0008).** Site and theme projects now keep a neutral design that
every target compiles. Plugin projects keep code in `plugin/` and stay with
their home CMS.
