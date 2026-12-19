package stylecss

import (
	"fmt"

	"studiora/internal/domain/design"
)

// SiteScrollbarCSS colours the native viewport control, not Studio or nested
// controls. It deliberately does not modify width, overflow or scrolling.
func SiteScrollbarCSS(d *design.Document) string {
	thumb, track, ok := d.ScrollbarColours()
	if !ok {
		return ""
	}
	return fmt.Sprintf("@media (forced-colors: none) and (prefers-contrast: no-preference) {\n  :root { scrollbar-color: %s %s; }\n  :root > body { scrollbar-color: auto; }\n}\n", thumb, track)
}
