# 0013: Slideshows are scroll-snap slides with a shared progressive script

**Context.** The `slideshow` node (S4) has no core equivalent in WordPress.
The Studio canvas forbids script. Slides must stay reachable without
script. Autoplay must respect `prefers-reduced-motion`. A plugin block would
break the rule that a theme works without the companion plugin (ADR 0005).

**Decision.** Every target writes the same structure:

- a container with the class `studiora-slideshow` and option classes
  (`has-fade`, `has-autoplay` with `interval-N`, `hide-arrows`,
  `hide-dots`);
- a `.slides` row inside it, holding one element per slide.

One CMS-neutral package (`internal/adapters/targets/slideshow`) holds the
classes, the CSS and the script.

- **Without script.** The row is a horizontal scroll-snap strip: swipe,
  scroll or keyboard reaches every slide. That is what the canvas shows.
- **Script.** `studiora-slideshow.js` adds arrows and dots (unless hidden),
  the fade transition and autoplay. Autoplay pauses on hover and focus, and
  is skipped under reduced motion.
- **Static HTML.** It writes the arrows and dots as links to slide anchors,
  so they work without script too. Only pages with a slideshow load the
  script.
- **WordPress.** The slideshow, the row and each slide are core group
  blocks carrying those classes, so slides stay editable in the Site
  Editor. The CSS goes into theme.json `styles.css`. The theme ships the
  script, and the generated `functions.php` enqueues it (deferred).

**Consequences.**
- No plugin and no custom block. A fresh WordPress shows working
  slideshows, and a CMS without script support still shows every slide.
- On WordPress the arrows and dots come from the script. With script off,
  visitors swipe or scroll instead.
- Another CMS reuses the package and writes the same classes.
