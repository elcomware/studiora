# 0005: Theme and content export separately

**Decision.** Export produces (1) an installable block theme zip named
`<slug>-<target>-theme-<version>.zip` (for example `acme-wordpress-theme-0.1.0.zip`) with `<slug>/` at its root, and (2) a content
bundle (WXR + media). A theme never requires the companion plugin or the content. The static HTML target is the exception: it has no theme layer, so it exports one `site` bundle.

**Consequences.** `task verify:fresh` installs the theme on stock WordPress
without the plugin. Menus and site-specific content travel in the content
bundle (M3).
