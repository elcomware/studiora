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

**Amendment (2026-12-13), after Codex's browser verification.**
- **Keyboard.** The `.slides` strip takes focus (`tabindex="0"` in static
  HTML; the script adds it on WordPress), so arrow keys reach every slide
  in every engine. WebKit skipped the strip before, and axe reported
  `scrollable-region-focusable`. With the fade, the script moves the
  slides on ArrowLeft and ArrowRight.
- **Script-free arrows.** One fixed pair of links could not be right on
  every slide: Previous always went to the last slide. Static HTML now
  writes the pair inside each slide, linking to that slide's neighbours
  (wrapping). The script removes them and adds one pair of buttons.
- **Contrast.** Arrows are white on 60% black, marked `!important`, so a
  theme's link colour (a later cascade layer) can no longer override
  them. Before, they measured 2.6:1.
- **Autoplay.** The timer runs only while the slideshow is neither
  hovered nor focused. A click on a control while it is hovered or
  focused no longer restarts it, and focus moving inside does not count
  as leaving.

**Authored navigation.** Editors pick arrow placement (opposite edges at top,
middle or bottom, or together at the start, centre or end of the top/bottom),
arrow style, and dots, dashes, lines, numbers or no indicators. These
allowlisted preferences use protected design schema 25. Empty preferences
retain legacy navigation; explicit new visibility choices replace legacy
hide values. In RTL, start/end follow the page direction and keyboard
navigation follows the visible scroll direction. The editor never needs
visitor JavaScript to select or edit a slide. It provides explicit slide
selection, foreground image insertion through the media picker, text as
editable child content, and a shortcut to the slide's own appearance for
background images. Removing the final slide is refused; deleting the whole
slideshow is a separate operation.
