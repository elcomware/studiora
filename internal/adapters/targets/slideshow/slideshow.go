// Package slideshow holds what every target shares for the slideshow node
// (schema batch S4, ADR 0013): the classes that carry its options, its CSS,
// and the small script that adds motion. Slides work without the script:
// they sit in a scroll-snap row, reachable by swiping, scrolling or the
// keyboard. The script adds arrows and dots (unless hidden), fading,
// and autoplay, which it skips when the visitor prefers reduced motion.
// It knows no CMS.
package slideshow

import (
	"strconv"

	"studiora/internal/domain/design"
)

// File names targets ship.
const (
	Script = "studiora-slideshow.js"
)

// Classes are the option classes of a slideshow node, after the base
// class "studiora-slideshow". The script and CSS read only these, so every
// target's markup can carry them (WordPress keeps them in className).
func Classes(n design.Node) []string {
	out := []string{"studiora-slideshow"}
	if n.Prop("transition") == "fade" {
		out = append(out, "has-fade")
	}
	if n.Prop("autoplay") == "true" {
		out = append(out, "has-autoplay", "interval-"+strconv.Itoa(Interval(n)))
	}
	placement, appearance, indicators := n.SlideshowNavigation()
	if n.Prop("arrows") == "hide" || appearance == "none" {
		out = append(out, "hide-arrows")
	}
	if n.Prop("dots") == "hide" || indicators == "none" {
		out = append(out, "hide-dots")
	}
	if placement != "" {
		out = append(out, "arrows-"+placement)
	}
	if appearance != "" && appearance != "none" {
		out = append(out, "arrows-"+appearance)
	}
	if indicators != "" && indicators != "none" {
		out = append(out, "indicators-"+indicators)
	}
	if place := n.Prop("indicatorPlacement"); place != "" {
		out = append(out, "indicators-at-"+place)
	}
	if n.Prop("navigationTone") == "light" {
		out = append(out, "navigation-light")
	}
	if n.Prop("arrowBackground") == "none" {
		out = append(out, "arrows-clear")
	}
	if n.Prop("loop") == "false" {
		out = append(out, "no-loop")
	}
	return out
}

// Interval is the autoplay interval in seconds (default 5).
func Interval(n design.Node) int {
	if i, err := strconv.Atoi(n.Prop("interval")); err == nil && i >= 2 && i <= 30 {
		return i
	}
	return 5
}

// Uses reports whether the document has a slideshow anywhere.
func Uses(d *design.Document) bool {
	var walk func([]design.Node) bool
	walk = func(ns []design.Node) bool {
		for _, n := range ns {
			if n.Type == design.NodeSlideshow || walk(n.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range d.Parts {
		if walk(p.Nodes) {
			return true
		}
	}
	for _, t := range d.Templates {
		if walk(t.Nodes) {
			return true
		}
	}
	for _, p := range d.Pages {
		if walk(p.Nodes) {
			return true
		}
	}
	return false
}

// CSS styles slideshows. Selectors start with :root so they hold against
// CMS block styles; it suits plain HTML too. The scroll strip reserves room
// for text ink outside its line box (some fallback fonts have taller glyph
// metrics). Offset the added room so the slide still aligns with its region.
const CSS = `:root .studiora-slideshow { position: relative; display: flow-root;
  --arrow-size: 2.5rem; --arrow-edge: .75rem; --arrow-pair: 3.5rem;
  --prev-start: var(--arrow-edge); --prev-end: auto; --next-start: auto; --next-end: var(--arrow-edge);
  --arrow-top: 50%; --arrow-bottom: auto; --arrow-translate: -50%; --selector-bottom: .75rem;
  --arrow-radius: 50%; --arrow-bg: rgba(0,0,0,.6);
  --arrow-ink: #fff; --selector-top: auto; --selector-justify: safe center;
  --selector-fill: #303030; --selector-line: #fff; --selector-current: #fff; --selector-current-ink: #151515; --selector-ink: #fff; --selector-glow: 0 0 2px #000;
  --selector-size: .75rem; --selector-height: .75rem; --selector-radius: 50%; --selector-number: none;
}
:root .studiora-slideshow:is(.arrows-edge-top,.arrows-top-start,.arrows-top-center,.arrows-top-end) { --arrow-top: var(--arrow-edge); --arrow-translate: 0px; }
:root .studiora-slideshow:is(.arrows-edge-bottom,.arrows-bottom-start,.arrows-bottom-center,.arrows-bottom-end) { --arrow-top: auto; --arrow-bottom: var(--arrow-edge); --arrow-translate: 0px; --selector-bottom: 3.6rem; }
:root .studiora-slideshow:is(.indicators-at-bottom-start,.indicators-at-top-start) { --selector-justify: safe start; }
:root .studiora-slideshow:is(.indicators-at-bottom-end,.indicators-at-top-end) { --selector-justify: safe end; }
:root .studiora-slideshow:is(.indicators-at-top-start,.indicators-at-top-center,.indicators-at-top-end) { --selector-top: .75rem; --selector-bottom: auto; }
:root .studiora-slideshow:is(.indicators-at-top-start,.indicators-at-top-center,.indicators-at-top-end):is(.arrows-edge-top,.arrows-top-start,.arrows-top-center,.arrows-top-end):not(.hide-arrows) { --selector-top: 3.6rem; }
:root .studiora-slideshow.navigation-light { --arrow-bg: rgba(255,255,255,.88); --arrow-ink: #151515; --selector-fill: #fff; --selector-line: #303030; --selector-current: #202020; --selector-current-ink: #fff; --selector-ink: #151515; --selector-glow: 0 0 2px #fff; }
/* Below the slides the page itself is the backdrop, so controls use its text colour. */
:root .studiora-slideshow.indicators-at-below { padding-block-end: 2.75rem; --selector-bottom: .5rem; --selector-fill: transparent; --selector-line: currentColor; --selector-current: currentColor; --selector-ink: currentColor; --selector-current-ink: currentColor; --selector-glow: none; }
:root .studiora-slideshow.indicators-at-below:not(.arrows-edge-top,.arrows-edge-bottom,.arrows-top-start,.arrows-top-center,.arrows-top-end,.arrows-bottom-start,.arrows-bottom-center,.arrows-bottom-end) { --arrow-top: calc(50% - 1.375rem); }
:root .studiora-slideshow.indicators-at-below:is(.arrows-edge-bottom,.arrows-bottom-start,.arrows-bottom-center,.arrows-bottom-end) { --arrow-bottom: 3.5rem; }
:root .studiora-slideshow.indicators-at-below.indicators-numbers > .slideshow-dots [aria-current="true"]::before { background: color-mix(in srgb, currentColor 22%, transparent); border-width: 2px; }
:root .studiora-slideshow:is(.arrows-top-start,.arrows-bottom-start) { --next-start: var(--arrow-pair); --next-end: auto; }
:root .studiora-slideshow:is(.arrows-top-center,.arrows-bottom-center) { --prev-start: calc(50% - 2.65rem); --next-start: calc(50% + .15rem); --next-end: auto; }
:root .studiora-slideshow:is(.arrows-top-end,.arrows-bottom-end) { --prev-start: auto; --prev-end: var(--arrow-pair); }
:root .studiora-slideshow.arrows-plain { --arrow-radius: .25rem; --arrow-bg: rgba(0,0,0,.72); }
:root .studiora-slideshow.indicators-dashes { --selector-size: 1rem; --selector-height: .375rem; --selector-radius: .25rem; }
:root .studiora-slideshow.indicators-lines { --selector-size: 1.375rem; --selector-height: .125rem; --selector-radius: 0; }
:root .studiora-slideshow.indicators-numbers { --selector-size: 1.5rem; --selector-height: 1.5rem; --selector-radius: .25rem; --selector-number: inline; }
:root .studiora-slideshow > .slides { display: flex; gap: 0; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scroll-behavior: smooth; scrollbar-width: none; padding-block: .25em; margin-block: -.25em; }
:root .studiora-slideshow > .slides::-webkit-scrollbar { display: none; }
:root .studiora-slideshow > .slides > * { flex: 0 0 100%; min-width: 0; margin: 0; scroll-snap-align: start; position: relative; }
:root .studiora-slideshow > .slides:focus-visible { outline: 2px solid currentColor; outline-offset: -4px; }
:root .slideshow-arrow { position: absolute; margin: 0; inset-block-start: var(--arrow-top); inset-block-end: var(--arrow-bottom); transform: translateY(var(--arrow-translate)); z-index: 2; display: inline-flex; align-items: center; justify-content: center; width: var(--arrow-size); height: var(--arrow-size); border: 0; border-radius: var(--arrow-radius); background: var(--arrow-bg) !important; color: var(--arrow-color, var(--arrow-ink)) !important; font-size: var(--arrow-glyph, 1.25rem); line-height: 1; text-decoration: none !important; cursor: pointer; }
:root .slideshow-arrow:focus-visible, :root .studiora-slideshow > .slideshow-dots :focus-visible { outline: 2px solid #fff; outline-offset: 2px; box-shadow: 0 0 0 4px rgba(0,0,0,.6); }
:root .slideshow-prev { inset-inline-start: var(--prev-start); inset-inline-end: var(--prev-end); }
:root .slideshow-next { inset-inline-start: var(--next-start); inset-inline-end: var(--next-end); }
:root .slideshow-arrow > span:dir(rtl) { transform: scaleX(-1); }
:root .studiora-slideshow > .slideshow-dots { position: absolute; inset-inline: 0; top: var(--selector-top); bottom: var(--selector-bottom); z-index: 2; display: flex; justify-content: var(--selector-justify); overflow-x: auto; max-inline-size: 100%; gap: .125rem; margin: 0; padding: .25rem; list-style: none; pointer-events: none; }
:root .studiora-slideshow > .slideshow-dots > li { flex: 0 0 auto; }
:root .studiora-slideshow > .slideshow-dots :is(a,button) { position: relative; display: grid; place-items: center; min-width: 1.5rem; min-height: 1.5rem; padding: 0; border: 0; background: transparent; color: var(--selector-ink) !important; text-decoration: none; font-size: .75rem; line-height: 1; cursor: pointer; pointer-events: auto; isolation: isolate; }
:root .studiora-slideshow > .slideshow-dots :is(a,button)::before { content: ""; position: absolute; box-sizing: border-box; width: var(--selector-size); height: var(--selector-height); border: 1px solid var(--selector-line); border-radius: var(--selector-radius); background: var(--selector-fill); box-shadow: var(--selector-glow); z-index: -1; }
:root .studiora-slideshow > .slideshow-dots [aria-current="true"]::before { background: var(--selector-current); }
:root .studiora-slideshow.indicators-lines > .slideshow-dots [aria-current="true"]::before { height: .25rem; }
:root .studiora-slideshow > .slideshow-dots [aria-current="true"] { color: var(--selector-current-ink) !important; }
:root .studiora-slideshow > .slideshow-count { position: absolute; inset-inline: .75rem; top: var(--selector-top); bottom: var(--selector-bottom); z-index: 2; display: flex; justify-content: var(--selector-justify); margin: 0; pointer-events: none; font-size: .875rem; line-height: 1; font-variant-numeric: tabular-nums; }
:root .studiora-slideshow > .slideshow-count > span { padding: .4em .7em; border-radius: 1em; background: var(--arrow-bg); color: var(--arrow-ink); }
:root .studiora-slideshow.indicators-at-below > .slideshow-count > span { background: transparent; color: inherit; }
:root .studiora-slideshow.arrows-clear { --arrow-glyph: 2rem; }
:root .studiora-slideshow.arrows-clear .slideshow-arrow { --arrow-bg: transparent; --arrow-ink: #151515; }
:root .studiora-slideshow.arrows-clear.navigation-light .slideshow-arrow { --arrow-ink: #fff; }
:root .slideshow-arrow[aria-disabled="true"] { opacity: .4; cursor: default; }
:root .studiora-slideshow > .slideshow-dots span { display: var(--selector-number); }
:root .studiora-slideshow.hide-arrows > .slideshow-arrow, :root .studiora-slideshow.hide-arrows > .slides > .slide > .slideshow-arrow, :root .studiora-slideshow.hide-dots > :is(.slideshow-dots,.slideshow-count) { display: none; }
:root .studiora-slideshow.is-fading > .slides { display: grid; overflow: hidden; }
:root .studiora-slideshow.is-fading > .slides > * { grid-area: 1 / 1; opacity: 0; visibility: hidden; transition: opacity .6s, visibility 0s .6s; }
/* Hide the old slide after its fade, but immediately expose incoming links. */
:root .studiora-slideshow.is-fading > .slides > .is-current { opacity: 1; visibility: visible; transition: opacity .6s; }
@media (forced-colors: active) {
  :root .studiora-slideshow > .slideshow-dots :is(a,button)::before { border-color: ButtonText; background: ButtonFace; }
  :root .studiora-slideshow > .slideshow-dots [aria-current="true"]::before { border: 2px solid Highlight; }
}
@media (prefers-reduced-motion: reduce) {
  :root .studiora-slideshow > .slides { scroll-behavior: auto; }
  :root .studiora-slideshow.is-fading > .slides > *,
  :root .studiora-slideshow.is-fading > .slides > .is-current { transition: none; }
}
`

// JS is the progressive script. It uses controls already in the page
// (the static target writes them as links) or makes them.
const JS = `(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function setup(show) {
    var track = show.querySelector(":scope > .slides");
    if (!track || show.dataset.studioraReady) return;
    show.dataset.studioraReady = "1";
    var slides = Array.prototype.slice.call(track.children);
    if (!slides.length) return;
    var fade = show.classList.contains("has-fade");
    var cur = 0, timer = null;
    if (fade) show.classList.add("is-fading");
    // Script-free pages link each slide to its neighbours; with script one
    // pair of buttons moves through the slides instead.
    Array.prototype.forEach.call(show.querySelectorAll(".slides .slideshow-arrow"), function (a) { if (a.closest(".studiora-slideshow") === show) a.remove(); });
    if (!track.hasAttribute("tabindex")) track.tabIndex = 0;
    var prev = show.querySelector(":scope > .slideshow-prev"), next = show.querySelector(":scope > .slideshow-next");
    var dots = show.querySelector(":scope > .slideshow-dots");
    var indicators = show.classList.contains("indicators-numbers");
    var arrows = show.classList.contains("arrows-arrow");
    var loop = !show.classList.contains("no-loop");
    var rtl = getComputedStyle(track).direction === "rtl";
    function button(cls, label, text) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "slideshow-arrow " + cls; b.setAttribute("aria-label", label);
      var icon = document.createElement("span");
      icon.setAttribute("aria-hidden", "true"); icon.textContent = text; b.appendChild(icon);
      show.appendChild(b); return b;
    }
    if (!prev && slides.length > 1 && !show.classList.contains("hide-arrows")) prev = button("slideshow-prev", "Previous slide", arrows ? "←" : "‹");
    if (!next && slides.length > 1 && !show.classList.contains("hide-arrows")) next = button("slideshow-next", "Next slide", arrows ? "→" : "›");
    var count = null;
    if (show.classList.contains("indicators-fraction")) {
      if (slides.length > 1 && !show.classList.contains("hide-dots")) {
        var line = document.createElement("p");
        line.className = "slideshow-count";
        count = document.createElement("span");
        line.appendChild(count);
        show.appendChild(line);
      }
    } else if (!dots && slides.length > 1 && !show.classList.contains("hide-dots")) {
      dots = document.createElement("ol"); dots.className = "slideshow-dots";
      slides.forEach(function (_, i) {
        var li = document.createElement("li"), b = document.createElement("button");
        b.type = "button"; b.setAttribute("aria-label", "Slide " + (i + 1));
        if (indicators) {
          var number = document.createElement("span");
          number.setAttribute("aria-hidden", "true"); number.textContent = i + 1; b.appendChild(number);
        }
        li.appendChild(b); dots.appendChild(li);
      });
      show.appendChild(dots);
    }
    var dotEls = dots ? Array.prototype.slice.call(dots.querySelectorAll("a, button")) : [];
    function mark() {
      // A fading slide remains painted during its transition. Remove its
      // controls from navigation immediately, but rescue focus first if a
      // keyboard command came from inside that slide. Scroll-only fallback
      // never hides slides or their actions.
      if (fade) {
        var active = show.ownerDocument.activeElement;
        if (slides.some(function (s, i) { return i !== cur && s.contains(active); })) {
          track.focus({ preventScroll: true });
        }
      }
      slides.forEach(function (s, i) {
        s.classList.toggle("is-current", i === cur);
        if (fade) s.toggleAttribute("inert", i !== cur);
      });
      dotEls.forEach(function (d, i) { d.setAttribute("aria-current", i === cur ? "true" : "false"); });
      if (count) count.textContent = (cur + 1) + " / " + slides.length;
      if (!loop) {
        // Stay focusable at the ends, so the keyboard does not lose its place.
        if (prev) prev.setAttribute("aria-disabled", cur === 0 ? "true" : "false");
        if (next) next.setAttribute("aria-disabled", cur === slides.length - 1 ? "true" : "false");
      }
    }
    function go(i) {
      cur = loop ? (i + slides.length) % slides.length : Math.max(0, Math.min(slides.length - 1, i));
      if (!fade) {
        var edge = rtl ? "right" : "left";
        track.scrollBy({ left: slides[cur].getBoundingClientRect()[edge] - track.getBoundingClientRect()[edge], behavior: reduce ? "auto" : "smooth" });
      }
      mark();
    }
    function on(el, fn) { if (el) el.addEventListener("click", function (e) { e.preventDefault(); fn(); restart(); }); }
    on(prev, function () { go(cur - 1); });
    on(next, function () { go(cur + 1); });
    dotEls.forEach(function (d, i) { on(d, function () { go(i); }); });
    if (!fade) {
      var t = null;
      track.addEventListener("scroll", function () {
        clearTimeout(t);
        t = setTimeout(function () {
          var edge = rtl ? "right" : "left", anchor = track.getBoundingClientRect()[edge];
          var best = Infinity;
          slides.forEach(function (slide, i) {
            var distance = Math.abs(slide.getBoundingClientRect()[edge] - anchor);
            if (distance < best) { best = distance; cur = i; }
          });
          mark();
        }, 80);
      }, { passive: true });
    }
    var m = /(?:^| )interval-(\d+)(?: |$)/.exec(show.className);
    var every = (m ? parseInt(m[1], 10) : 5) * 1000;
    // Autoplay waits while the reader points at or works in the slideshow:
    // it runs only when neither is the case (ADR 0013).
    var hovered = false, focused = false;
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function restart() {
      stop();
      if (hovered || focused) return;
      if (show.classList.contains("has-autoplay") && !reduce && slides.length > 1) timer = setInterval(function () {
        if (!loop && cur === slides.length - 1) { stop(); return; }
        go(cur + 1);
      }, every);
    }
    show.addEventListener("mouseenter", function () { hovered = true; stop(); });
    show.addEventListener("mouseleave", function () { hovered = false; restart(); });
    show.addEventListener("focusin", function () { focused = true; stop(); });
    show.addEventListener("focusout", function (e) {
      if (e.relatedTarget && show.contains(e.relatedTarget)) return;
      focused = false; restart();
    });
    track.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.target.closest(".studiora-slideshow") !== show) return;
      e.preventDefault(); go(cur + ((e.key === "ArrowRight") !== rtl ? 1 : -1));
    });
    function openFragment() {
      var id = window.location.hash.slice(1);
      if (!id) return false;
      try { id = decodeURIComponent(id); } catch (_) { return false; }
      var target = document.getElementById(id);
      if (!target) return false;
      var index = slides.findIndex(function (slide) { return slide === target || slide.contains(target); });
      if (index === -1) return false;
      go(index);
      restart();
      return true;
    }
    function followCurrentFragment(e) {
      if (e.defaultPrevented || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      var link = e.target.closest && e.target.closest("a[href]");
      if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      if (link.hash === window.location.hash && link.origin === window.location.origin &&
          link.pathname === window.location.pathname && link.search === window.location.search) openFragment();
    }
    window.addEventListener("hashchange", openFragment);
    document.addEventListener("click", followCurrentFragment);
    if (!openFragment()) {
      mark();
      restart();
    }
  }
  function init() { Array.prototype.forEach.call(document.querySelectorAll(".studiora-slideshow"), setup); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
`
