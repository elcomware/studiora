# 0017: A theme's preview picture is drawn from the design, in Go

**Context.** A CMS lists its themes with a picture. An exported theme had none
unless the user uploaded a thumbnail, so it looked unfinished. A screenshot
needs a browser, which an export cannot count on, and `Target.Compile` must
stay pure: no process, filesystem or clock.

**Decision.** `internal/adapters/targets/themepicture` draws a 1200 by 900
picture from the design document: header, first section, its words, button,
colours and picture. It uses `golang.org/x/image` and two bundled OFL fonts, a
sans and a serif, because a design's own fonts are WOFF2 files Go cannot read.

- A target that draws with a project's media names those files through the
  optional port `CompileMediaTarget`. The application reads them, within the
  usual limits, only for an export or a live build.
- A thumbnail the user chose always wins. WordPress then gets it as
  `screenshot.png`; a drawn picture is `screenshot.jpg`.

**Consequences.**
- Every exported theme has a recognisable picture, with no browser or network.
- It is an impression, not a screenshot: fonts are close, not the same.
- Another target can use the same package for its own theme list.
