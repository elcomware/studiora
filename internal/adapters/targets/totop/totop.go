// Package totop is the "back to top" button (tokens.scrollToTop), shared
// by every target so it looks and works the same everywhere: a plain link
// to the top of the page, fixed in the corner once the visitor has scrolled.
// It needs no script and stays under an open header menu.
package totop

import "fmt"

// Markup is the button, written once at the end of every page.
const Markup = `<a class="to-top" href="#" aria-label="Back to top"><span aria-hidden="true">↑</span></a>`

// CSS styles the button. prefix scopes the rules (":root " on WordPress,
// whose theme.json styles need it); bg and fg are CSS colour values.
func CSS(prefix, bg, fg, style string) string {
	css := fmt.Sprintf(`%[1]s.to-top { position: fixed; right: 1rem; bottom: 1rem; z-index: 9; display: grid; place-items: center; width: 2.75rem; height: 2.75rem; border-radius: 50%%; background: %[2]s; color: %[3]s; text-decoration: none; font-size: 1.25rem; line-height: 1; box-shadow: 0 2px 8px rgba(0,0,0,.2); }
%[1]s.to-top:focus-visible { outline: 2px solid %[2]s; outline-offset: 3px; }
@supports (animation-timeline: scroll()) { %[1]s.to-top { animation: studiora-appear 1ms linear both; animation-timeline: scroll(root); animation-range: 420px 500px; } }
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
`, prefix, bg, fg)
	switch style {
	case "rounded-square":
		css += fmt.Sprintf("%s.to-top { border-radius: .55rem; }\n", prefix)
	case "outline":
		css += fmt.Sprintf("%[1]s.to-top { box-sizing: border-box; border: 2px solid %[2]s; background: %[3]s; color: %[2]s; box-shadow: none; }\n", prefix, bg, fg)
	}
	return css
}
