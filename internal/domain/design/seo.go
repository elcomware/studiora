package design

import (
	"net/url"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

// SiteSEO supplies discovery defaults, without changing the visible
// website content or the CMS's own installation address.
type SiteSEO struct {
	BaseURL    string `json:"baseUrl,omitempty"`
	ShareImage string `json:"shareImage,omitempty"`
}

// PageSEO is optional, portable metadata for one page.
type PageSEO struct {
	Title       string `json:"title,omitempty"`
	Description string `json:"description,omitempty"`
	ShareImage  string `json:"shareImage,omitempty"`
	NoIndex     bool   `json:"noIndex,omitempty"`
}

var shareImageName = regexp.MustCompile(`(?i)^assets/[a-z0-9][a-z0-9._-]*\.(?:png|jpe?g|webp)$`)

// SEOBaseURL validates the public address and normalises a trailing slash.
// It is used to construct absolute static export URLs, never to fetch.
func SEOBaseURL(raw string) (string, bool) {
	u, err := url.Parse(raw)
	if err != nil || u == nil || (u.Scheme != "http" && u.Scheme != "https") ||
		u.Hostname() == "" || u.User != nil || u.ForceQuery || strings.ContainsAny(raw, "?#\\\t\r\n ") ||
		strings.ContainsAny(u.Path, "\\\t\r\n") {
		return "", false
	}
	for _, segment := range strings.Split(u.Path, "/") {
		if segment == ".." || segment == "." {
			return "", false
		}
	}
	return strings.TrimRight(u.String(), "/") + "/", true
}

func (v *validator) siteSEO(s *SiteSEO) {
	if s == nil {
		return
	}
	if s.BaseURL != "" {
		if _, ok := SEOBaseURL(s.BaseURL); !ok {
			v.add("site.seo.baseUrl", "use an absolute http or https website address without credentials, a query or a fragment")
		}
	}
	v.seoShareImage("site.seo.shareImage", s.ShareImage)
}

func (v *validator) pageSEO(scope string, p *PageSEO) {
	if p == nil {
		return
	}
	for _, field := range []struct {
		key, value string
		limit      int
	}{{"title", p.Title, 200}, {"description", p.Description, 500}} {
		if utf8.RuneCountInString(field.value) > field.limit || strings.ContainsFunc(field.value, unicode.IsControl) {
			v.add(scope+"."+field.key, "use up to %d characters on one line", field.limit)
		}
	}
	v.seoShareImage(scope+".shareImage", p.ShareImage)
}

func (v *validator) seoShareImage(scope, ref string) {
	if ref != "" && (!shareImageName.MatchString(ref) || strings.Contains(ref, "..")) {
		v.add(scope, "the sharing image must be a local PNG, JPEG or WebP asset")
	}
}
