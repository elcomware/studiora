package stylecss

import (
	"fmt"
	"strings"
	"studiora/internal/domain/design"
)

// Allowlisted, contrast-paired tones apply only to the label, not the image.
func PhotoLabelClass(n design.Node) string {
	if !n.PhotoLabel() {
		return ""
	}
	if colour, ok := n.PhotoLabelBackground(); ok {
		return "studiora-photo-label photo-label-fixed-" + colour[1:]
	}
	switch n.Prop("captionTone") {
	case "blue":
		return "studiora-photo-label photo-label-blue"
	case "light":
		return "studiora-photo-label photo-label-light"
	default:
		return "studiora-photo-label"
	}
}

func PhotoLabelCSS(d *design.Document) string {
	if !d.UsesPhotoLabels() {
		return ""
	}
	var fixed strings.Builder
	for _, colour := range d.PhotoLabelBackgrounds() {
		fmt.Fprintf(&fixed, "figure.photo-label-fixed-%s > figcaption { color: %s; background: %s; }\n",
			colour[1:], design.PhotoLabelForeground(colour), colour)
	}
	return `
@media screen {
figure.studiora-photo-label {
  display: grid; grid-template-columns: var(--studiora-photo-track, fit-content(100%));
  max-inline-size: 100%;
}
:where(figure.studiora-photo-label) { inline-size: fit-content; }
figure.studiora-photo-label > :is(img, a, figcaption) { grid-area: 1 / 1; align-self: end; }
/* Static and WordPress exports carry intrinsic width and height attributes.
   Size the image track by the actual portrait ratio, not that width hint.
   At narrow widths a contained photo still meets its label at the bottom. */
figure.studiora-photo-label > img, figure.studiora-photo-label > a > img {
  inline-size: var(--studiora-photo-size, auto); object-position: var(--studiora-photo-position, center bottom);
}
figure.studiora-photo-label > figcaption {
  z-index: 1; justify-self: stretch; contain: inline-size; box-sizing: border-box;
  max-inline-size: calc(100% - 1rem); overflow-wrap: anywhere;
  margin: .5rem; padding: .35em .65em; border-radius: .2em;
  text-align: start; color: #fff; background: #202733;
}
figure.photo-label-light > figcaption { color: #202733; background: #f6f5ef; }
figure.photo-label-blue > figcaption { color: #fff; background: #273b75; }
` + fixed.String() + `}
@media (forced-colors: active) {
  figure.studiora-photo-label > figcaption { color: CanvasText; background: Canvas; border: 1px solid CanvasText; }
}
`
}
