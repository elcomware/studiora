# 0010: One window: the project list and Studio take turns

**Context.** Studio used to open in its own window (desktop) or tab (browser
shell), next to the project list. The user found two windows confusing. They
asked for one window with a way to go back.

**Decision.** The app has one window. Opening a project replaces the list
with Studio at `/?studio=<dir>`. "← Projects" and the browser's Back return to
the list, and Forward and a reload keep working. Before Studio closes it waits
for autosave. If changes cannot be saved, it asks before leaving. It then
stops the project's live preview, as closing the Studio window did. The
desktop app runs as a single instance: a second launch focuses the running
window. The rule "never two editors on one draft" therefore holds without
tracking windows.

The canvas reloads with `location.replace`, so saves add no browser-history
entries and Back always leaves Studio.

**Consequences.** One project is open at a time per app. The live site still
opens in the user's browser, because it is the real website, not a second
editor. ADR 0009's "one tab per project" row and the Studio-window part of
0004 and 0008 are superseded. `Windows.OpenStudio`, `API.StudioClosed` and the
window-close hook are removed. Leaving Studio calls `StopLive`, and quitting
stops every site (`Services.Shutdown`, run once and waited for).
