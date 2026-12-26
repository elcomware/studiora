# 0027: the app never leaves an empty window

**Context.** On Linux, clicking a menu link that was open for writing on the
canvas turned the whole window blank, and the window could not be closed. WebKit
reports no events from the canvas, which runs no scripts, so the editor could
not stop the click. The frame followed the link; until the new page had loaded,
the canvas belonged to neither page, and drawing it failed. React then removes
everything it drew, the window buttons included, and nobody was left to answer
the close gate.

**Decision.** Four layers, each of which works when the one before it does not:

1. The canvas page has `<base target="_blank">`. A link then asks for a new
   window, which the frame's sandbox refuses in every engine.
2. If another page does load in the frame (WebKit's own "Open Link" does this),
   the canvas keeps the words being written and loads itself again.
3. `CrashGuard` replaces a screen that failed. It first keeps unsaved edits as a
   private recovery copy, which the project offers when it opens. The window bar
   is outside it, so the window still moves and closes.
4. The page confirms each close request as soon as it takes it
   (`studiora:close-heard`). If it does not within 15 seconds, it has stopped
   working and the window closes without an answer. A page that confirmed may
   take as long as it needs to save or ask.

Links and files dropped on the app's own window are refused as well.

**Consequences.** Text still open on the canvas when a screen fails for another
reason is not in the recovery copy; edits that left the text are.
