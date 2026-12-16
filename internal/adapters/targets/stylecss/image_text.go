package stylecss

import (
	"fmt"
	"sort"
	"strconv"
	"strings"

	"studiora/internal/domain/design"
)

// ImageTextClasses is shared by the canvas, static and native block output.
// Only validated layout, role and share values can become class identifiers.
func ImageTextClasses(n design.Node) string {
	if n.Type != design.NodeGroup {
		return ""
	}
	var classes []string
	switch n.Prop("imageTextRole") {
	case "media":
		classes = append(classes, "studiora-image-text-media")
	case "copy":
		classes = append(classes, "studiora-image-text-copy")
	}
	if mode := n.ImageTextLayout(); mode != "" {
		classes = append(classes, "studiora-image-text", "image-text-"+mode)
		if share := n.Prop("imageTextShare"); design.ValidImageTextShare(share) {
			classes = append(classes, "image-text-share-"+share)
		}

		if (mode == "left" || mode == "right") && n.Prop("containerWidth") == "full" && n.Prop("imageTextBleed") == "true" {
			classes = append(classes, "image-text-bleed")
		}
		if mode == "behind" {
			for _, option := range [][2]string{{"imageTextTreatment", "treatment"}, {"imageTextOpacity", "opacity"}, {"imageTextSide", "side"}, {"imageTextFocal", "focal"}} {
				if value := n.ImageTextBehindOption(option[0]); value != "" {
					classes = append(classes, "image-text-"+option[1]+"-"+value)
				}
			}
		}
	}
	return strings.Join(classes, " ")
}

func ImageTextCSS(d *design.Document) string {
	used := false
	shares := map[int]bool{}
	var scan func([]design.Node)
	scan = func(nodes []design.Node) {
		for _, n := range nodes {
			if n.ImageTextLayout() != "" {
				used = true
				if raw := n.Prop("imageTextShare"); design.ValidImageTextShare(raw) {
					share, _ := strconv.Atoi(raw)
					shares[share] = true
				}
			}
			scan(n.Children)
		}
	}
	for _, p := range d.Pages {
		scan(p.Nodes)
	}
	for _, p := range d.Parts {
		scan(p.Nodes)
	}
	for _, p := range d.Templates {
		scan(p.Nodes)
	}
	if !used {
		return ""
	}
	var b strings.Builder
	b.WriteString(imageTextCSS)
	var ordered []int
	for n := range shares {
		ordered = append(ordered, n)
	}
	sort.Ints(ordered)
	for _, n := range ordered {
		fmt.Fprintf(&b, ".studiora-image-text.image-text-share-%d{--studiora-image-share:%d%%;--studiora-image-share-fraction:%.2f}\n", n, n, float64(n)/100)
	}
	return b.String()
}

// The default is a readable stack. The compactness check is against the
// component, not a viewport that may contain narrow sidebars or columns.
const imageTextCSS = `
.studiora-image-text {
  --studiora-image-gap: 1.5rem; --studiora-image-share: 50%;
  container: studiora-image-text / inline-size;
  display: grid; grid-template: "media" auto "copy" auto / minmax(0,1fr);
  align-items: center; gap: var(--studiora-image-gap);
}
.studiora-image-text > :is(.studiora-image-text-media,.studiora-image-text-copy) {
  min-inline-size: 0; margin: 0; overflow-wrap: anywhere;
}
.studiora-image-text > .studiora-image-text-media { grid-area: media; }
.studiora-image-text > .studiora-image-text-copy { grid-area: copy; }
.studiora-image-text-media figure { margin: 0; }
.studiora-image-text-media img { display: block; width: 100%; height: auto; }
.studiora-image-text.image-text-top { align-items: start; }
.studiora-image-text.image-text-bottom {
  grid-template: "copy" auto "media" auto / minmax(0,1fr);
}
@media (min-width:782px) {
  .studiora-image-text:is(.image-text-left,.image-text-right) { display: flex; flex-wrap: wrap; }
  .studiora-image-text.image-text-right, .studiora-image-text.image-text-left:dir(rtl) { flex-direction: row-reverse; }
  .studiora-image-text.image-text-right:dir(rtl) { flex-direction: row; }
  .studiora-image-text:is(.image-text-left,.image-text-right) > .studiora-image-text-media {
    flex: 0 1 min(var(--studiora-image-share),calc(100% - 17.5rem)); min-inline-size: min(11rem,100%);
  }
  .studiora-image-text:is(.image-text-left,.image-text-right) > .studiora-image-text-copy { flex: 1 1 16rem; }
  .studiora-image-text.image-text-behind {
    grid-template: "cover" auto / minmax(0,1fr); isolation: isolate;
  }
  .studiora-image-text.image-text-behind > .studiora-image-text-media,
  .studiora-image-text.image-text-behind > .studiora-image-text-copy { grid-area: cover; }
  .studiora-image-text.image-text-behind > .studiora-image-text-copy {
    z-index: 1; margin: 1rem 1rem 2.5rem;
    max-inline-size: min(34rem,calc(100% - 2rem)); padding: 1rem 1.25rem;
    background: rgba(23,26,31,var(--studiora-behind-opacity,0.9490196)); color: white;
    justify-self: var(--studiora-behind-side,start);
  }
  .studiora-image-text.image-text-behind:where(.image-text-treatment-plain) > .studiora-image-text-copy {
    background: transparent;
  }
  .studiora-image-text.image-text-behind:where(.image-text-treatment-plain) > .studiora-image-text-media { position: relative; align-self: stretch; }
  .studiora-image-text.image-text-behind:where(.image-text-treatment-plain) > .studiora-image-text-media::after {
    content: ""; position: absolute; inset: 0; pointer-events: none;
    background: rgba(23,26,31,var(--studiora-behind-opacity,0.9490196));
  }
  .studiora-image-text.image-text-behind:where(.image-text-treatment-plain) > .studiora-image-text-media figcaption { position: relative; z-index: 1; }
  .studiora-image-text.image-text-behind:where(.image-text-treatment-frosted) > .studiora-image-text-copy {
    backdrop-filter: blur(9px);
  }
  .image-text-behind.image-text-opacity-85 { --studiora-behind-opacity: 0.85; }
  .image-text-behind.image-text-opacity-90 { --studiora-behind-opacity: 0.9; }
  .image-text-behind.image-text-opacity-95 { --studiora-behind-opacity: 0.95; }
  .image-text-behind.image-text-opacity-100 { --studiora-behind-opacity: 1; }
  .image-text-behind.image-text-side-start { --studiora-behind-side: start; }
  .image-text-behind.image-text-side-center { --studiora-behind-side: center; }
  .image-text-behind.image-text-side-end { --studiora-behind-side: end; }
  .image-text-behind.image-text-focal-center { --studiora-behind-focal: center center; }
  .image-text-behind.image-text-focal-top-left { --studiora-behind-focal: left top; }
  .image-text-behind.image-text-focal-top { --studiora-behind-focal: center top; }
  .image-text-behind.image-text-focal-top-right { --studiora-behind-focal: right top; }
  .image-text-behind.image-text-focal-left { --studiora-behind-focal: left center; }
  .image-text-behind.image-text-focal-right { --studiora-behind-focal: right center; }
  .image-text-behind.image-text-focal-bottom-left { --studiora-behind-focal: left bottom; }
  .image-text-behind.image-text-focal-bottom { --studiora-behind-focal: center bottom; }
  .image-text-behind.image-text-focal-bottom-right { --studiora-behind-focal: right bottom; }
  .studiora-image-text.image-text-behind[class*="image-text-focal-"] > .studiora-image-text-media img {
    aspect-ratio: 16 / 9; object-fit: cover; object-position: var(--studiora-behind-focal,center);
  }
  .studiora-image-text.image-text-behind > .studiora-image-text-copy :is(h1,h2,h3,h4,p,a:not(.wp-block-button__link)) { color: inherit; }
  .studiora-image-text.image-text-overlap {
    grid-template: "overlap" auto / minmax(0,1fr); isolation: isolate;
  }
  .studiora-image-text.image-text-overlap > :is(.studiora-image-text-media,.studiora-image-text-copy) { grid-area: overlap; }
  .studiora-image-text.image-text-overlap > .studiora-image-text-media { inline-size: min(80%,calc(var(--studiora-image-share) + 10%)); justify-self: start; }
  .studiora-image-text.image-text-overlap > .studiora-image-text-copy {
    /* Reserve 16rem for the actual copy, not for copy plus panel padding. */
    --studiora-overlap-pad: 1.25rem;
    --studiora-overlap-min: calc(16rem + 2 * var(--studiora-overlap-pad));
    box-sizing: border-box; z-index: 1; min-inline-size: min(var(--studiora-overlap-min),100%);
    inline-size: clamp(var(--studiora-overlap-min),calc(110% - var(--studiora-image-share)),80%);
    justify-self: end; align-self: end; margin-block-end: 1.25rem; padding: var(--studiora-overlap-pad);
    background: var(--color-neutral-light,Canvas); color: CanvasText;
  }
  .studiora-image-text.image-text-wrap { display: flow-root; }
  .studiora-image-text.image-text-wrap > .studiora-image-text-media {
    float: inline-start; inline-size: min(var(--studiora-image-share),calc(100% - 17.5rem));
    margin: 0; margin-inline-end: var(--studiora-image-gap); margin-block-end: .75rem;
  }
  .studiora-image-text.image-text-wrap > .studiora-image-text-copy { display: contents; }
}
/* The shared desktop rail belongs to the full-width page section.
   Logical grid tracks spend only the media-side gutter. No viewport units,
   negative margins, DOM measurements, or overflow clipping are necessary. */
@media (min-width:1024px) {
  :is(.content,.wp-block-post-content) > .studiora-image-text.image-text-bleed {
    --studiora-bleed-rail: var(--wide-width,var(--wp--style--global--wide-size,72rem));
    --studiora-bleed-gutter: max(1rem,calc((100% - var(--studiora-bleed-rail)) / 2));
    --studiora-bleed-inner: calc(100% - 2 * var(--studiora-bleed-gutter) - var(--studiora-image-gap));
    --studiora-bleed-media: max(0px,min(calc(var(--studiora-bleed-inner) * var(--studiora-image-share-fraction,.5)),calc(var(--studiora-bleed-inner) - 16rem)));
    display: grid; gap: 0; grid-template-rows: auto; grid-template-areas: none;
  }
  :is(.content,.wp-block-post-content) > .image-text-bleed:is(.image-text-left:not(:dir(rtl)),.image-text-right:dir(rtl)) {
    grid-template-columns: var(--studiora-bleed-gutter) var(--studiora-bleed-media) var(--studiora-image-gap) minmax(0,1fr) var(--studiora-bleed-gutter);
  }
  :is(.content,.wp-block-post-content) > .image-text-bleed:is(.image-text-right:not(:dir(rtl)),.image-text-left:dir(rtl)) {
    grid-template-columns: var(--studiora-bleed-gutter) minmax(0,1fr) var(--studiora-image-gap) var(--studiora-bleed-media) var(--studiora-bleed-gutter);
  }
  :is(.content,.wp-block-post-content) > .image-text-bleed:is(.image-text-left:not(:dir(rtl)),.image-text-right:dir(rtl)) > .studiora-image-text-media { grid-area: 1 / 1 / 2 / 3; }
  :is(.content,.wp-block-post-content) > .image-text-bleed:is(.image-text-left:not(:dir(rtl)),.image-text-right:dir(rtl)) > .studiora-image-text-copy { grid-area: 1 / 4 / 2 / 5; }
  :is(.content,.wp-block-post-content) > .image-text-bleed:is(.image-text-right:not(:dir(rtl)),.image-text-left:dir(rtl)) > .studiora-image-text-media { grid-area: 1 / 4 / 2 / 6; }
  :is(.content,.wp-block-post-content) > .image-text-bleed:is(.image-text-right:not(:dir(rtl)),.image-text-left:dir(rtl)) > .studiora-image-text-copy { grid-area: 1 / 2 / 2 / 3; }
}
@media (forced-colors:active) and (min-width:782px) {
  .studiora-image-text.image-text-behind > .studiora-image-text-copy {
    background: Canvas; color: CanvasText; backdrop-filter: none;
  }
  .studiora-image-text.image-text-behind > .studiora-image-text-media::after { display: none; }
}
@container studiora-image-text (max-width: 28.5rem) {
  .studiora-image-text.image-text-behind > .studiora-image-text-media { grid-area: 1 / 1; }
  .studiora-image-text.image-text-behind > .studiora-image-text-copy {
    grid-area: 2 / 1; margin: 0; max-inline-size: none; padding: 0;
    background: transparent; color: inherit; justify-self: stretch; backdrop-filter: none;
  }
  .studiora-image-text.image-text-behind > .studiora-image-text-media::after { display: none; }
  .studiora-image-text.image-text-behind[class*="image-text-focal-"] > .studiora-image-text-media img {
    aspect-ratio: auto; object-fit: fill;
  }

  .studiora-image-text:is(.image-text-left,.image-text-right) > :is(.studiora-image-text-media,.studiora-image-text-copy) { flex-basis: 100%; }
  .studiora-image-text.image-text-wrap > .studiora-image-text-media { float: none; inline-size: 100%; margin-inline-end: 0; }
  .studiora-image-text.image-text-wrap > .studiora-image-text-copy { display: block; }
  .studiora-image-text.image-text-overlap > .studiora-image-text-media {
    grid-area: 1 / 1; inline-size: 100%; justify-self: stretch;
  }
  .studiora-image-text.image-text-overlap > .studiora-image-text-copy {
    grid-area: 2 / 1; inline-size: auto; min-inline-size: 0; margin-block-end: 0;
    padding: 0; background: transparent; color: inherit; justify-self: stretch;
  }
}
`
