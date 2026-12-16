package wordpress

import (
	_ "embed"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const seoScript = "studiora-seo.php"

//go:embed seo.php
var seoPHP string

func themeSEOImage(src ports.Source, value string) string {
	if value == "" {
		return ""
	}
	name, problem := availableThemeAsset(value, src.AssetSize)
	if problem != "" {
		return ""
	}
	switch path.Ext(name) {
	case ".jpg", ".jpeg", ".png", ".webp":
		return "assets/" + name
	default:
		return ""
	}
}

func seoIssues(src ports.Source) (out []design.Issue) {
	image := func(scope, ref string) {
		if ref != "" && themeSEOImage(src, ref) == "" {
			out = append(out, design.Issue{Path: scope, Message: "The sharing image is not a shippable WordPress theme asset."})
		}
	}
	if s := src.Design.Site; s != nil && s.SEO != nil {
		image("site.seo.shareImage", s.SEO.ShareImage)
		if s.SEO.BaseURL != "" {
			out = append(out, design.Issue{Path: "site.seo.baseUrl", Message: "WordPress uses its own site address and sitemap, not the static export address."})
		}
	}
	for _, p := range src.Design.Pages {
		if p.SEO == nil {
			continue
		}
		scope := "page:" + p.ID + ".seo"
		if src.Kind == project.KindTheme {
			out = append(out, design.Issue{Path: scope, Message: fmt.Sprintf("The SEO details for %q need an imported page. Theme projects do not export page content.", p.Title)})
			continue
		}
		image(scope+".shareImage", p.SEO.ShareImage)
	}
	return out
}

func shipSEO(put func(string, []byte), src ports.Source) bool {
	defaults := struct {
		Enabled bool   `json:"enabled"`
		Image   string `json:"image"`
	}{}
	if s := src.Design.Site; s != nil && s.SEO != nil {
		defaults.Enabled = true
		defaults.Image = themeSEOImage(src, s.SEO.ShareImage)
	}
	if !defaults.Enabled {
		found := false
		for _, p := range src.Design.Pages {
			if src.Kind == project.KindSite && p.SEO != nil {
				found = true
				break
			}
		}
		if !found {
			return false
		}
	}
	data, _ := json.Marshal(defaults) // string and bool values only
	encoded := base64.StdEncoding.EncodeToString(data)
	put(seoScript, []byte(strings.Replace(seoPHP, "STUDIORA_SEO_DEFAULTS", encoded, 1)))
	return true
}

func portableSEOMeta(src ports.Source, seo *design.PageSEO) []wxrMeta {
	if seo == nil {
		return nil
	}
	var m []wxrMeta
	add := func(key, value string) {
		if value = strings.TrimSpace(value); value != "" {
			m = append(m, wxrMeta{Key: "_studiora_seo_" + key, Value: wxrText{value}})
		}
	}
	add("title", seo.Title)
	add("description", seo.Description)
	add("image", themeSEOImage(src, seo.ShareImage))
	if seo.NoIndex {
		add("noindex", "1")
	}
	return m
}
