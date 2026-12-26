package wordpress

import (
	"fmt"
	"hash/fnv"
	"net/url"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

// Native Navigation blocks store only opt-in style classes. The exported theme
// styles decorate the links and panels without replacing their text, expanding
// their click targets, inserting blocks into the menus, or changing core's
// open/close/focus handling. Outside the paired theme, the menu remains usable.
func menuArtworkClass(kind, ref string) string {
	h := fnv.New64a()
	_, _ = h.Write([]byte(ref))
	return fmt.Sprintf("studiora-menu-%s-%016x", kind, h.Sum64())
}

func menuItemArtworkClasses(it design.MenuItem, top bool) string {
	var cls []string
	if _, builtin := design.Icons[it.Icon]; builtin || (design.LocalIcon(it.Icon) && themeAsset(it.Icon) != "") {
		cls = append(cls, menuArtworkClass("icon", it.Icon))
	}
	if top && len(it.Items) > 0 {
		cls = append(cls, panelArtworkClass(it))
	}
	return strings.TrimSpace(strings.Join(cls, " "))
}

func panelArtworkClass(it design.MenuItem) string {
	if !design.MenuPanelImage(it.PanelImage) || themeAsset(it.PanelImage) == "" {
		return ""
	}
	return menuArtworkClass("panel", it.PanelImage)
}

func eachMenuArtwork(d *design.Document, visit func(path, kind, ref string)) {
	var walk func(string, []design.MenuItem, bool)
	walk = func(path string, items []design.MenuItem, top bool) {
		for i, it := range items {
			at := fmt.Sprintf("%s/items/%d", path, i)
			if it.Icon != "" {
				visit(at, "icon", it.Icon)
			}
			if top && len(it.Items) > 0 && it.PanelImage != "" {
				visit(at, "panel", it.PanelImage)
			}
			walk(at, it.Items, false)
		}
	}
	for _, menu := range d.Menus {
		walk("menu:"+menu.ID, menu.Items, true)
	}
}

func menuArtworkIssues(src ports.Source) []design.Issue {
	var out []design.Issue
	eachMenuArtwork(src.Design, func(path, kind, ref string) {
		if kind == "icon" {
			if _, builtin := design.Icons[ref]; builtin {
				return
			}
		}
		if _, problem := availableThemeAsset(ref, src.AssetSize); problem != "" {
			out = append(out, design.Issue{Path: path, Message: "Navigation " + kind + ": " + problem})
		}
	})
	return out
}

func menuArtworkCSS(src ports.Source) string {
	rules := map[string]string{}
	eachMenuArtwork(src.Design, func(_ string, kind string, ref string) {
		class := menuArtworkClass(kind, ref)
		if _, seen := rules[class]; seen {
			return
		}
		if kind == "icon" {
			const icon = ".wp-block-navigation .%s > .wp-block-navigation-item__content::before"
			selector := fmt.Sprintf(icon, class)
			const geometry = " { content: \"\"; display: inline-block; inline-size: 1em; block-size: 1em; vertical-align: -.13em; align-self: center; margin-inline-end: .4em;"
			if svg := design.IconSVG(ref, ""); svg != "" {
				asset := "data:image/svg+xml," + strings.ReplaceAll(url.QueryEscape(svg), "+", "%20")
				rules[class] = selector + geometry + fmt.Sprintf(" background-color: currentColor; mask: url(\"%s\") center / contain no-repeat; }\n", asset)
				if design.DirectionalIcon(ref) {
					rules[class] += strings.Replace(selector, "::before", ":dir(rtl)::before", 1) + " { transform: scaleX(-1); }\n"
				}
				return
			}
			if name, problem := availableThemeAsset(ref, src.AssetSize); design.LocalIcon(ref) && problem == "" {
				rules[class] = selector + geometry + fmt.Sprintf(" background: url(\"assets/%s\") center / contain no-repeat; }\n", name)
			}
			return
		}
		if name, problem := availableThemeAsset(ref, src.AssetSize); design.MenuPanelImage(ref) && problem == "" {
			// A top-level branch only; this also matches core's separate mobile
			// dialog. The pseudo-element cannot be focused or intercept clicks.
			const panel = ".studiora-mega-menu .wp-block-navigation__container > .%s > .wp-block-navigation__submenu-container::after"
			rules[class] = fmt.Sprintf(panel+" { content: \"\"; display: block; inline-size: 100%%; aspect-ratio: 16 / 7; max-block-size: 12rem; grid-column: 1 / -1; background: url(\"assets/%s\") center / cover no-repeat; pointer-events: none; }\n", class, name)
			// With a caption the picture belongs to the link that names it.
			const feature = ".studiora-mega-menu .studiora-mega-feature.%s > .wp-block-navigation-item__content::before"
			rules[class] += fmt.Sprintf(feature+" { content: \"\"; display: block; inline-size: 100%%; aspect-ratio: 4 / 3; max-block-size: 12rem; margin-block-end: .5rem; background: url(\"assets/%s\") center / cover no-repeat; }\n", class, name)
		}
	})
	var b strings.Builder
	for _, key := range sortedKeys(rules) {
		b.WriteString(rules[key])
	}
	return b.String()
}
