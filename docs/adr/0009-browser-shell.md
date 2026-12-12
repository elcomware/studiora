# 0009: The same app also runs as a browser shell (Wails server mode)

**Context.** The native window (WebKitGTK on Linux) cannot be driven by
automated checks, and some people prefer working in their own browser. Wails 3
can build the same app as a local HTTP server (`-tags server`) that serves the
frontend with the real Wails runtime and bindings.

**Decision.** Support the server build as a second shell, called the browser
shell. One frontend and one API serve both shells. `API.Shell()` tells the
frontend which shell it is in. The frontend then offers only what that shell
can do:

| | Desktop | Browser shell |
|---|---|---|
| Project location | folder dialog | typed full path; must exist |
| Studio | one window per project | one named tab per project |
| Open live site | system browser | new tab |

It binds to localhost only (Wails' default, with its DNS-rebinding host
guard). It is a local tool, not a deployment: anyone who can reach the port
can create and edit projects as the user running it.

**Consequences.** `task verify:server` runs the whole M1 path on the real
binary: real Wails runtime, real live WordPress, real exports. The rule that
a project's location is never created for the user now applies to the
desktop shell too, so a mistyped path cannot leave a stray folder tree.

Closing a Studio tab does not stop its live site, because a browser gives no
dependable "tab closed" event. The site stops with **Stop** or when the app
quits. The desktop window still stops it on close.
