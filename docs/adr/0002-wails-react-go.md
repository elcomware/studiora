# 0002: Wails 3 + React/TypeScript + Go

**Decision.** The desktop app is Wails 3. Go manages project folders, starters,
the site runtime and export. The launcher UI is React + TypeScript. Studio is
React through `@wordpress/element`, the toolkit the block editor uses. Vue was
considered and rejected, because Studio has to be React to reuse WordPress
components.

**Consequences.** Bindings are generated (`wails3 task bindings`) and
committed. Linux builds need GTK/WebKit development packages.
