# 0004: Open Studio opens a dedicated tab or window

> **Superseded by [0008](0008-generic-core-cms-targets.md).** Studio is now a desktop window per project; the "one window per project" rule still holds.

**Context.** Studio was first treated as an admin tool in the same tab
(simple back navigation, no duplicate drafts). But it is a workspace people
design in for an hour, and keeping WP admin open beside it helps.

**Decision.** "Open Studio" (admin menu and toolbar) opens a new tab with the
same login. The page hides admin chrome. On desktop each project gets one
Studio window. Opening it again focuses that window.

**Consequences.** Duplicate drafts across a browser tab and the desktop are
still possible. M2 adds detection.
