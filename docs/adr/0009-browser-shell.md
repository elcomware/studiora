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
| Studio | same window as the list (ADR 0010) | same tab as the list (ADR 0010) |
| Open live site | system browser | new tab |

It binds to localhost only (Wails' default, with its DNS-rebinding host
guard). It is a local tool, not a deployment: anyone who can reach the port
can create and edit projects as the user running it. Startup rejects a non-loopback
`WAILS_SERVER_HOST`. Do not publish or reverse-proxy the port to other machines.
Standard Docker port publication cannot reach container loopback; prefer the
native or local server binary. A local Linux development container can use
host networking deliberately without publishing the port.

**Consequences.** `task verify:server` runs the whole M1 path on the real
binary: real Wails runtime, real live WordPress, real exports. The rule that
a project's location is never created for the user now applies to the
desktop shell too, so a mistyped path cannot leave a stray folder tree.

Leaving Studio stops its live site in both shells (ADR 0010). Closing the
browser tab outright does not, because a browser gives no dependable "tab
closed" event. The site then stops with **Stop** or when the app quits.
