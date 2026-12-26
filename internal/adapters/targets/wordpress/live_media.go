package wordpress

import (
	"fmt"
	"hash/crc32"
	"maps"
	"path"
	"slices"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/ports"
)

// LiveMedia is one of the website's own files in pages.json. The companion
// plugin puts a copy of it in the preview's Media Library, so the library
// holds what the portable content's media/ folder brings to a real site.
type LiveMedia struct {
	// File is the file in the theme, relative to wp-content.
	File  string `json:"file"`
	Title string `json:"title"`
	Alt   string `json:"alt,omitempty"`
	// Stamp changes when the file does.
	Stamp string `json:"stamp"`
}

// liveMedia lists the files in the order the pages show them, home page
// first, and those nothing shows last.
func liveMedia(src ports.Source) []LiveMedia {
	alts := map[string]string{}
	order := []string{}
	var walk func([]design.Node)
	walk = func(nodes []design.Node) {
		for _, n := range nodes {
			for _, key := range slices.Sorted(maps.Keys(n.Props)) {
				name := themeAsset(n.Props[key])
				if name == "" {
					continue
				}
				if _, seen := alts[name]; !seen {
					alts[name] = ""
					order = append(order, name)
				}
				if key == "src" && alts[name] == "" {
					alts[name] = strings.TrimSpace(n.Prop("alt"))
				}
			}
			walk(n.Children)
		}
	}
	for _, home := range []bool{true, false} {
		for _, p := range src.Design.Pages {
			if p.Home == home {
				walk(p.Nodes)
			}
		}
	}
	for _, p := range src.Design.Parts {
		walk(p.Nodes)
	}
	for _, t := range src.Design.Templates {
		walk(t.Nodes)
	}

	stamps := map[string]string{}
	for _, name := range src.AssetNames() {
		if themeAsset("assets/"+name) == "" || export.Excluded(name) || !portableMedia(name) {
			continue
		}
		if info, ok := src.AssetMetadata[name]; ok {
			stamps[name] = fmt.Sprintf("%d-%d", info.Size, info.Modified.Unix())
		} else {
			stamps[name] = fmt.Sprintf("%d-%08x", len(src.Assets[name]), crc32.ChecksumIEEE(src.Assets[name]))
		}
	}
	out := []LiveMedia{}
	add := func(name string) {
		if stamp, ok := stamps[name]; ok {
			delete(stamps, name)
			out = append(out, LiveMedia{
				File:  path.Join("themes", src.Slug, "assets", name),
				Title: strings.TrimSuffix(name, path.Ext(name)), Alt: alts[name], Stamp: stamp,
			})
		}
	}
	for _, name := range order {
		add(name)
	}
	for _, name := range slices.Sorted(maps.Keys(stamps)) {
		add(name)
	}
	return out
}
