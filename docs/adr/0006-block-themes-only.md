# 0006: Block themes and native blocks only

> **Scope narrowed by [0008](0008-generic-core-cms-targets.md):** this is how the WordPress target compiles designs. Menus are inline Navigation blocks in the theme, not `wp_navigation` posts.

**Decision.** Projects are block themes (`theme.json` v3, HTML templates,
template parts, patterns). Studio refuses classic themes with a clear message.
Headers are template parts, menus are `wp_navigation` posts, and styles are
`theme.json`/global styles.

**Consequences.** Output is standard and editable in the core Site Editor
after export. Requires WordPress 6.6+.
