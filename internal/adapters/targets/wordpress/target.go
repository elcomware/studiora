// Package wordpress is the WordPress target: it compiles a Studiora design
// into a block theme (theme.json, templates, parts), turns plugin starters
// into the project's own plugin, and runs projects locally through
// WordPress Playground (subpackage playground).
//
// Everything WordPress-specific lives here; the core never imports it.
package wordpress

import (
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

// ID is the target id stored in manifests.
const ID = "wordpress"

// DefaultPins are the versions new WordPress projects pin.
var DefaultPins = map[string]string{"wordpress": "7.2", "php": "8.3"}

// ThemeRequired lists the files WordPress needs to recognise a block theme.
var ThemeRequired = []string{"style.css", "theme.json", "templates/index.html"}

// Target implements ports.PluginTarget.
type Target struct{}

var _ ports.PluginTarget = Target{}

func (Target) Info() ports.TargetInfo {
	return ports.TargetInfo{
		ID: ID, Name: "WordPress", Status: ports.TargetAvailable, Live: true, Pins: DefaultPins,
		Description: "Block theme (Site Editor ready) and plugins with blocks.",
		Kinds:       []project.Kind{project.KindSite, project.KindTheme, project.KindPlugin},
	}
}

// Compatibility reports design features WordPress output cannot carry yet.
func (Target) Compatibility(src ports.Source) []design.Issue {
	if src.Design == nil {
		return nil
	}
	var out []design.Issue
	if src.Kind == project.KindSite && len(src.Design.Pages) > 0 {
		out = append(out, design.Issue{Path: "pages",
			Message: "Pages are not exported to WordPress yet (content bundle, milestone M3). Menus in headers are included."})
	}
	walk := func(scope string, nodes []design.Node) {
		var visit func(string, []design.Node)
		visit = func(p string, ns []design.Node) {
			for i, n := range ns {
				np := fmt.Sprintf("%s/%d", p, i)
				if n.Type == design.NodeImage && strings.HasPrefix(n.Prop("src"), "assets/") {
					out = append(out, design.Issue{Path: np,
						Message: "Images from design assets in templates and parts are not exported to WordPress yet; use a full URL."})
				}
				visit(np, n.Children)
			}
		}
		visit(scope, nodes)
	}
	for _, p := range src.Design.Parts {
		walk("part:"+p.ID, p.Nodes)
	}
	for _, t := range src.Design.Templates {
		walk("template:"+t.ID, t.Nodes)
	}
	return out
}

// Compile builds a block theme from a design, or packages a plugin.
func (t Target) Compile(src ports.Source) ([]export.Bundle, error) {
	switch src.Kind {
	case project.KindPlugin:
		return t.compilePlugin(src)
	case project.KindSite, project.KindTheme:
		if src.Design == nil {
			return nil, fmt.Errorf("wordpress: %s project has no design", src.Kind)
		}
		if err := src.Design.Validate(); err != nil {
			return nil, err
		}
		theme, err := compileTheme(src)
		if err != nil {
			return nil, err
		}
		if src.Live && src.Kind == project.KindSite {
			content, err := compileLiveContent(src)
			if err != nil {
				return nil, err
			}
			return []export.Bundle{theme, content}, nil
		}
		return []export.Bundle{theme}, nil
	}
	return nil, fmt.Errorf("wordpress: unsupported kind %q", src.Kind)
}

func compileTheme(src ports.Source) (export.Bundle, error) {
	d := src.Design
	root := src.Slug
	files := map[string][]byte{}
	put := func(p string, b []byte) { files[path.Join(root, p)] = b }

	put("style.css", []byte(styleCSS(src)))
	tj, err := themeJSON(d)
	if err != nil {
		return export.Bundle{}, err
	}
	put("theme.json", tj)
	for _, p := range d.Parts {
		w := &blockWriter{doc: d}
		w.nodes(p.Nodes)
		put("parts/"+p.ID+".html", []byte(w.b.String()))
	}
	for _, tpl := range d.Templates {
		w := &blockWriter{doc: d}
		w.nodes(tpl.Nodes)
		put("templates/"+tpl.ID+".html", []byte(w.b.String()))
	}
	return export.Bundle{Kind: export.KindTheme, Root: root, Version: themeVersion(src), Files: files}, nil
}

func themeVersion(src ports.Source) string {
	if src.Version != "" {
		return src.Version
	}
	if v := src.Design.Meta.Version; v != "" {
		return v
	}
	return "0.1.0"
}

func styleCSS(src ports.Source) string {
	version := themeVersion(src)
	clean := func(s string) string { return strings.NewReplacer("*/", "", "\n", " ", "\r", " ").Replace(s) }
	return fmt.Sprintf(`/*
Theme Name: %s
Description: %s
Author: %s
Version: %s
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
License: GNU General Public License v2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html
Text Domain: %s
*/
`, clean(src.Name), clean(src.Design.Meta.Description), clean(src.Design.Meta.Author), clean(version), src.Slug)
}

// themeJSON maps design tokens onto theme.json version 3.
func themeJSON(d *design.Document) ([]byte, error) {
	t := d.Tokens
	palette := []map[string]string{}
	for _, c := range t.Colors {
		palette = append(palette, map[string]string{"slug": c.Slug, "name": c.Name, "color": c.Value})
	}
	fonts := []map[string]string{}
	for _, f := range t.Fonts {
		fonts = append(fonts, map[string]string{"slug": f.Slug, "name": f.Name, "fontFamily": f.Stack})
	}
	sizes := []map[string]string{}
	for _, s := range t.FontSizes {
		sizes = append(sizes, map[string]string{"slug": s.Slug, "name": s.Name, "size": s.Value})
	}
	parts := []map[string]string{}
	for _, p := range d.Parts {
		parts = append(parts, map[string]string{"name": p.ID, "title": p.Name, "area": string(p.Area)})
	}
	customTemplates := []map[string]any{}
	for _, tpl := range d.Templates {
		switch tpl.ID {
		case "index", "page", "front-page", "home", "single", "archive", "404", "search":
		default:
			customTemplates = append(customTemplates, map[string]any{"name": tpl.ID, "title": tpl.Name, "postTypes": []string{"page"}})
		}
	}
	styles := map[string]any{
		"color": map[string]string{
			"background": "var(--wp--preset--color--" + t.Base.Background + ")",
			"text":       "var(--wp--preset--color--" + t.Base.Text + ")",
		},
		"typography": map[string]string{
			"fontFamily": "var(--wp--preset--font-family--" + t.Base.Font + ")",
			"lineHeight": t.Base.LineHeight,
		},
	}
	if hf := t.Base.HeadingFont; hf != "" {
		styles["elements"] = map[string]any{"heading": map[string]any{
			"typography": map[string]string{"fontFamily": "var(--wp--preset--font-family--" + hf + ")"},
		}}
	}
	doc := map[string]any{
		"$schema": "https://schemas.wp.org/wp/6.6/theme.json",
		"version": 3,
		"settings": map[string]any{
			"appearanceTools": true,
			"layout":          map[string]string{"contentSize": t.ContentWidth, "wideSize": t.WideWidth},
			"color":           map[string]any{"defaultPalette": false, "palette": palette},
			"typography":      map[string]any{"fluid": true, "fontFamilies": fonts, "fontSizes": sizes},
		},
		"styles":        styles,
		"templateParts": parts,
	}
	if len(customTemplates) > 0 {
		doc["customTemplates"] = customTemplates
	}
	return json.MarshalIndent(doc, "", "\t")
}

func (Target) compilePlugin(src ports.Source) ([]export.Bundle, error) {
	if _, ok := src.Files[MainFile]; !ok {
		return nil, fmt.Errorf("plugin folder is missing %s", MainFile)
	}
	files := map[string][]byte{}
	for _, p := range sortedKeys(src.Files) {
		if export.Excluded(p) {
			continue
		}
		files[path.Join(src.Slug, p)] = src.Files[p]
	}
	version := HeaderValue(src.Files[MainFile], "Version")
	return []export.Bundle{{Kind: export.KindPlugin, Root: src.Slug, Version: version, Files: files}}, nil
}

// PersonalizePlugin rewrites a plugin starter for the project.
func (Target) PersonalizePlugin(files map[string][]byte, name, slug string) (map[string][]byte, error) {
	out := make(map[string][]byte, len(files))
	for p, data := range files {
		b, _, err := PersonalizePluginFile(p, data, name, slug)
		if err != nil {
			return nil, fmt.Errorf("%s: %w", p, err)
		}
		out[p] = b
	}
	if _, ok := out[MainFile]; !ok {
		return nil, fmt.Errorf("plugin starter has no %s", MainFile)
	}
	return out, nil
}
