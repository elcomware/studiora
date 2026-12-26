# 0017: Studiora draws its own window bar

**Context.** The system title bar looked different on every desktop, repeated
what the project bar already said, and took height from the workspace. The user
asked for one bar that belongs to Studiora and is the same on every system.

**Decision.** On Linux and Windows the window has no system bar. The launcher
shows a 36 px bar, and in Studio the project bar takes its place, so the
workspace gains the height of the old bar. `ShellInfo.windowBar` tells the
frontend to draw it. macOS keeps its system bar for now.

People who use Studiora in a web browser get the same bar, with the same parts
in the same places. Only the window buttons and dragging are left out, because
the browser's own window has them.

The desktop still owns the window. The bar only asks for what a title bar asks:

- Linux: GTK gets an empty title bar, so it keeps the shadow, the resize edges,
  tiling and the window title. Wails' `Frameless` drops those. A drag is handed
  to the desktop with the pointer's real position, because Wails' own drag
  remembers an old one on X11 and the window jumps.
- Windows: `Frameless` keeps the shadow and snapping, and `app-region` makes
  the bar a real title bar. A window larger than its screen starts maximised, so
  the bar is never off the screen.
- Closing goes through the same close gate as before, so unsaved work is saved.

A modal dialog makes the rest of the page inert, so each dialog carries a strip
with the window buttons. Without it an open dialog would lock the window.

**Consequences.** The window buttons stay out of the Tab order, as the system's
do, and are named for screen readers. The Windows 11 layout menu does not open
over the maximise button; dragging to an edge and Windows+arrow keys still
snap. The native smoke closes a window with the bar's own button, and the
installed Windows check maximises, restores, drags and closes with it.
