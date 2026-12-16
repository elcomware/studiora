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
	if n.Prop("arrows") == "hide" {
		out = append(out, "hide-arrows")
	}
	if n.Prop("dots") == "hide" {
		out = append(out, "hide-dots")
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
const CSS = `:root .studiora-slideshow { position: relative; display: flow-root; }
:root .studiora-slideshow .slides { display: flex; gap: 0; overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x mandatory; scroll-behavior: smooth; scrollbar-width: none; padding-block: .25em; margin-block: -.25em; }
:root .studiora-slideshow .slides::-webkit-scrollbar { display: none; }
:root .studiora-slideshow .slides > * { flex: 0 0 100%; min-width: 0; margin: 0; scroll-snap-align: start; }
:root .studiora-slideshow .slides > * { position: relative; }
:root .studiora-slideshow .slides:focus-visible { outline: 2px solid currentColor; outline-offset: -4px; }
:root .studiora-slideshow .slideshow-arrow { position: absolute; top: 50%; transform: translateY(-50%); z-index: 2; display: inline-flex; align-items: center; justify-content: center; width: 2.5rem; height: 2.5rem; border: 0; border-radius: 50%; background: rgba(0,0,0,.6) !important; color: #fff !important; font-size: 1.25rem; line-height: 1; text-decoration: none !important; cursor: pointer; }
:root .studiora-slideshow .slideshow-arrow:focus-visible { outline: 2px solid #fff; outline-offset: 2px; box-shadow: 0 0 0 4px rgba(0,0,0,.6); }
:root .studiora-slideshow .slideshow-prev { left: .75rem; }
:root .studiora-slideshow .slideshow-next { right: .75rem; }
:root .studiora-slideshow .slideshow-dots { position: absolute; left: 0; right: 0; bottom: .75rem; z-index: 2; display: flex; justify-content: center; gap: .5rem; margin: 0; padding: 0; list-style: none; }
:root .studiora-slideshow .slideshow-dots a, :root .studiora-slideshow .slideshow-dots button { display: block; width: .75rem; height: .75rem; padding: 0; border: 2px solid #fff; border-radius: 50%; background: transparent; box-shadow: 0 0 2px rgba(0,0,0,.6); cursor: pointer; }
:root .studiora-slideshow .slideshow-dots [aria-current="true"] { background: #fff; }
:root .studiora-slideshow.hide-arrows .slideshow-arrow, :root .studiora-slideshow.hide-dots .slideshow-dots { display: none; }
:root .studiora-slideshow.is-fading .slides { display: grid; overflow: hidden; }
:root .studiora-slideshow.is-fading .slides > * { grid-area: 1 / 1; opacity: 0; visibility: hidden; transition: opacity .6s, visibility 0s .6s; }
/* Hide the old slide after its fade, but expose the incoming actions
   immediately so Tab cannot outrun the first animation frame. */
:root .studiora-slideshow.is-fading .slides > .is-current { opacity: 1; visibility: visible; transition: opacity .6s; }
@media (prefers-reduced-motion: reduce) {
  :root .studiora-slideshow .slides { scroll-behavior: auto; }
  :root .studiora-slideshow.is-fading .slides > *,
  :root .studiora-slideshow.is-fading .slides > .is-current { transition: none; }
}
`

// JS is the progressive script. It uses controls already in the page
// (the static target writes them as links) or makes them.
const JS = `(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function setup(show) {
    var track = show.querySelector(".slides");
    if (!track || show.dataset.studioraReady) return;
    show.dataset.studioraReady = "1";
    var slides = Array.prototype.slice.call(track.children);
    if (!slides.length) return;
    var fade = show.classList.contains("has-fade");
    var cur = 0, timer = null;
    if (fade) show.classList.add("is-fading");
    // Script-free pages link each slide to its neighbours; with script one
    // pair of buttons moves through the slides instead.
    Array.prototype.forEach.call(show.querySelectorAll(".slides .slideshow-arrow"), function (a) { a.parentNode.removeChild(a); });
    if (!track.hasAttribute("tabindex")) track.tabIndex = 0;
    var prev = show.querySelector(".slideshow-prev"), next = show.querySelector(".slideshow-next");
    var dots = show.querySelector(".slideshow-dots");
    function button(cls, label, text) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "slideshow-arrow " + cls; b.setAttribute("aria-label", label); b.textContent = text;
      show.appendChild(b); return b;
    }
    if (!prev && slides.length > 1) prev = button("slideshow-prev", "Previous slide", "‹");
    if (!next && slides.length > 1) next = button("slideshow-next", "Next slide", "›");
    if (!dots && slides.length > 1) {
      dots = document.createElement("ol"); dots.className = "slideshow-dots";
      slides.forEach(function (_, i) {
        var li = document.createElement("li"), b = document.createElement("button");
        b.type = "button"; b.setAttribute("aria-label", "Slide " + (i + 1)); li.appendChild(b); dots.appendChild(li);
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
    }
    function go(i) {
      cur = (i + slides.length) % slides.length;
      if (!fade) track.scrollTo({ left: slides[cur].offsetLeft - track.offsetLeft, behavior: reduce ? "auto" : "smooth" });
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
        t = setTimeout(function () { cur = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)); mark(); }, 80);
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
      if (show.classList.contains("has-autoplay") && !reduce && slides.length > 1) timer = setInterval(function () { go(cur + 1); }, every);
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
      e.preventDefault(); go(cur + (e.key === "ArrowRight" ? 1 : -1));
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
