package html

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

const galleryScript = "studiora-gallery.js"

func (r *renderer) galleryBody(np string, body design.Node, layout, columns string) {
	french := strings.HasPrefix(strings.ToLower(r.doc.PageLanguage(r.pageCur)), "fr")
	viewer, previous, next, closeLabel := "Photo viewer", "Previous photo", "Next photo", "Close viewer"
	if french {
		viewer, previous, next, closeLabel = "Visionneuse de photos", "Photo précédente", "Photo suivante", "Fermer la visionneuse"
	}
	r.w(`<div%s%s data-gallery-layout="%s" data-viewer-label="%s" data-previous-label="%s" data-next-label="%s" data-close-label="%s">`, classAttr("studiora-gallery", "section-slot-body", styleClass(body)), r.nodeAttrs(np, body), esc(layout), esc(viewer), esc(previous), esc(next), esc(closeLabel))
	track := ""
	if columns != "" {
		track = styleAttr([]string{"--gallery-columns:" + columns})
	}
	r.w(`<div class="gallery-track"%s>`, track)
	for i, photo := range body.Children {
		child := fmt.Sprintf("%s/%d", np, i)
		ref := photo.Prop("src")
		if photo.Type != design.NodeImage || design.MissingMedia(ref) {
			r.node(child, photo)
			continue
		}
		r.hasGallery = true
		src, caption, alt := r.assetSrc(ref), photo.Prop("caption"), photo.Prop("alt")
		name := strings.TrimSpace(caption)
		if name == "" {
			name = strings.TrimSpace(alt)
		}
		if name == "" {
			if french {
				name = fmt.Sprintf("Photo %d", i+1)
			} else {
				name = fmt.Sprintf("Photo %d", i+1)
			}
		}
		crop := photo.Prop("galleryCrop")
		if crop == "" {
			crop = "natural"
		}
		r.w(`<figure%s%s data-gallery-item data-gallery-crop="%s"><a data-gallery-open href="%s" aria-label="%s"><img src="%s" alt="%s"%s></a>`,
			classAttr("gallery-photo", styleClass(photo), stylecss.ContainerWidthClass(photo)), r.nodeAttrs(child, photo), esc(crop), esc(src), esc(name), esc(src), esc(alt), r.imageAttrs(ref, true))
		if strings.TrimSpace(caption) != "" {
			r.w(`<figcaption%s>%s</figcaption>`, r.writable("caption"), esc(caption))
		}
		r.w(`</figure>`)
	}
	r.w(`</div></div>`)
}

const galleryCSS = `
.studiora-gallery { min-inline-size: 0; }
.studiora-gallery .gallery-track { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%, 13rem),1fr)); gap: var(--gap,1rem); }
.studiora-gallery .gallery-photo { min-inline-size: 0; margin: 0; }
.studiora-gallery .gallery-photo > a { display: block; }
.studiora-gallery .gallery-photo a:focus-visible, .gallery-viewer button:focus-visible, .gallery-slide-controls button:focus-visible { outline: 2px solid currentColor; outline-offset: 3px; }
.studiora-gallery .gallery-photo img { display: block; width: 100%; height: auto; }
.studiora-gallery [data-gallery-crop="square"] img { aspect-ratio: 1; object-fit: cover; }
.studiora-gallery [data-gallery-crop="portrait"] img { aspect-ratio: 3 / 4; object-fit: cover; }
.studiora-gallery [data-gallery-crop="landscape"] img { aspect-ratio: 4 / 3; object-fit: cover; }
.studiora-gallery figcaption { margin-block: .4rem; }
.studiora-gallery .gallery-track > :not(.gallery-photo) { grid-column: 1 / -1; }
.studiora-gallery[data-gallery-layout="masonry"] .gallery-track { display: block; columns: 13rem; }
.studiora-gallery[data-gallery-layout="masonry"] .gallery-photo { break-inside: avoid; margin-block-end: var(--gap,1rem); }
/* A chosen number of columns is the most a wide screen shows; narrower ones
   drop columns rather than squeeze the photos. */
.studiora-gallery .gallery-track[style*="--gallery-columns"] { grid-template-columns: repeat(auto-fit, minmax(max(min(100%, 9rem), (100% - (var(--gallery-columns) - 1) * var(--gap,1rem)) / var(--gallery-columns)), 1fr)); }
.studiora-gallery[data-gallery-layout="masonry"] .gallery-track[style*="--gallery-columns"] { columns: var(--gallery-columns) 9rem; }
@media (min-width:48rem) {
  .studiora-gallery[data-gallery-layout="mosaic"] .gallery-track { grid-template-columns: repeat(var(--gallery-columns, 3), minmax(0, 1fr)); }
  .studiora-gallery[data-gallery-layout="mosaic"] .gallery-photo:nth-child(5n+1) { grid-column: span 2; }
}
.studiora-gallery:is([data-gallery-layout="slider"],[data-gallery-layout="filmstrip"]) .gallery-track { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; padding: .25rem; }
.studiora-gallery:is([data-gallery-layout="slider"],[data-gallery-layout="filmstrip"]) .gallery-photo { scroll-snap-align: start; flex: 0 0 100%; }
.studiora-gallery[data-gallery-layout="filmstrip"] .gallery-photo { flex-basis: min(14rem, 72%); }
.gallery-slide-controls { display: flex; gap: .5rem; margin-block-start: .5rem; }
.gallery-viewer { border: 0; padding: 1rem; color: #fff; background: #151619; max-width: none; max-height: none; width: 100%; height: 100%; box-sizing: border-box; }
.gallery-viewer:not([open]) { display: none; }
.gallery-viewer::backdrop { background: #151619; }
.gallery-viewer figure { margin: .5rem 0; text-align: center; }
.gallery-viewer img { display: block; margin-inline: auto; max-width: 100%; max-height: 73dvh; object-fit: contain; touch-action: pan-y; }
.gallery-viewer figcaption { margin-block: .5rem; }
.gallery-viewer button, .gallery-slide-controls button { min-height: 2.75rem; padding: .25rem .8rem; }
.gallery-viewer-controls { display: flex; flex-wrap: wrap; justify-content: center; gap: .5rem; }
`

const galleryJS = `(function () {
  "use strict";
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function make(tag, klass) {
    var el = document.createElement(tag);
    if (klass) el.className = klass;
    return el;
  }
  function button(label, fn) {
    var el = make("button");
    el.type = "button";
    el.textContent = label;
    el.addEventListener("click", fn);
    return el;
  }
  document.querySelectorAll("[data-gallery-layout]").forEach(function (root) {
    if (root.dataset.galleryReady) return;
    var track = root.querySelector(":scope > .gallery-track");
    if (!track) return;
    var photos = Array.from(track.querySelectorAll(":scope > [data-gallery-item] > [data-gallery-open]"));
    if (!photos.length) return;
    root.dataset.galleryReady = "1";
    var sliderIndex = 0;
    if (root.dataset.galleryLayout === "slider" && photos.length > 1) {
      var slider = make("div", "gallery-slide-controls");
      function slide(step) {
        // Scrolling by pointer or touch can change the visible slide.
        var bounds = track.getBoundingClientRect();
        var right = getComputedStyle(track).direction === "rtl";
        var edge = right ? bounds.right : bounds.left;
        var near = Infinity;
        photos.forEach(function (photo, index) {
          var b = photo.getBoundingClientRect();
          var d = Math.abs((right ? b.right : b.left)-edge);
          if (d < near) { near = d; sliderIndex = index; }
        });
        sliderIndex = (sliderIndex + step + photos.length) % photos.length;
        photos[sliderIndex].scrollIntoView({block:"nearest", inline:"start", behavior: reduced ? "instant" : "smooth"});
      }
      slider.append(button(root.dataset.previousLabel, function () { slide(-1); }),
        button(root.dataset.nextLabel, function () { slide(1); }));
      root.append(slider);
    }
    // The section chose a viewer of its own, which reads the same links.
    if (root.closest(".studiora-viewer")) return;
    var dialog = make("dialog", "gallery-viewer");
    if (typeof dialog.showModal !== "function") return;
    dialog.setAttribute("aria-label", root.dataset.viewerLabel);
    var controls = make("div", "gallery-viewer-controls");
    var figure = make("figure"), image = make("img"), caption = make("figcaption"), counter = make("span");
    var openedAt = null, current = 0, startX = null, startY = null;
    counter.setAttribute("aria-live", "polite");
    var close = button(root.dataset.closeLabel, function () { dialog.close(); });
    function show(i) {
      current = (i + photos.length) % photos.length;
      var link = photos[current], thumb = link.querySelector("img"), text = link.parentElement.querySelector("figcaption");
      image.src = link.href;
      image.alt = thumb.alt;
      caption.textContent = text ? text.textContent : "";
      caption.hidden = !caption.textContent;
      counter.textContent = (current + 1) + " / " + photos.length;
    }
    controls.append(close);
    if (photos.length > 1) controls.append(button(root.dataset.previousLabel, function () { show(current-1); }),
      button(root.dataset.nextLabel, function () { show(current+1); }));
    controls.append(counter);
    figure.append(image, caption);
    dialog.append(controls, figure);
    root.append(dialog);
    photos.forEach(function (link, i) {
      link.addEventListener("click", function (event) {
        if (event.defaultPrevented || event.button !== 0 || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        openedAt = link;
        show(i);
        dialog.showModal();
        close.focus();
      });
    });
    dialog.addEventListener("close", function () {
      image.removeAttribute("src");
      if (openedAt && openedAt.isConnected) openedAt.focus();
      openedAt = null;
    });
    dialog.addEventListener("keydown", function (event) {
      if (photos.length < 2 || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      event.preventDefault();
      var rtl = getComputedStyle(dialog).direction === "rtl";
      show(current + ((event.key === "ArrowRight") !== rtl ? 1 : -1));
    });
    image.addEventListener("pointerdown", function (event) {
      if (event.pointerType !== "touch") return;
      startX = event.clientX;
      startY = event.clientY;
    });
    image.addEventListener("pointercancel", function () { startX = startY = null; });
    image.addEventListener("pointerup", function (event) {
      if (startX === null || startY === null || photos.length < 2) return;
      var x = event.clientX - startX, y = event.clientY - startY;
      startX = startY = null;
      if (Math.abs(x) < 45 || Math.abs(x) <= Math.abs(y)) return;
      var rtl = getComputedStyle(dialog).direction === "rtl";
      show(current + ((x < 0) !== rtl ? 1 : -1));
    });
  });
})();`

func usesGallery(doc *design.Document) bool {
	var walk func([]design.Node) bool
	walk = func(nodes []design.Node) bool {
		for _, node := range nodes {
			if node.GalleryLayout() != "" || walk(node.Children) {
				return true
			}
		}
		return false
	}
	for _, p := range doc.Parts {
		if walk(p.Nodes) {
			return true
		}
	}
	for _, t := range doc.Templates {
		if walk(t.Nodes) {
			return true
		}
	}
	for _, p := range doc.Pages {
		if walk(p.Nodes) {
			return true
		}
	}
	return false
}
