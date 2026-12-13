package design

import (
	"strconv"
	"strings"
)

// Shared wording for S2 site nodes, so every target prints the same text.

// socialNames are the display names of SocialServices.
var socialNames = map[string]string{
	"bluesky": "Bluesky", "facebook": "Facebook", "github": "GitHub", "instagram": "Instagram",
	"linkedin": "LinkedIn", "mail": "Email", "mastodon": "Mastodon", "pinterest": "Pinterest",
	"threads": "Threads", "tiktok": "TikTok", "whatsapp": "WhatsApp", "x": "X", "youtube": "YouTube",
	"link": "Website",
}

// SocialName is a service's display name, the default label of a
// social-link.
func SocialName(service string) string {
	if n, ok := socialNames[service]; ok {
		return n
	}
	return service
}

// SocialLabel is a social-link's accessible label.
func SocialLabel(n Node) string {
	if l := strings.TrimSpace(n.Prop("label")); l != "" {
		return l
	}
	return SocialName(n.Prop("service"))
}

// CopyrightText is "© 2019–2026 Holder", or "© 2026 Holder" without from,
// or when from is year or later. holder defaults to the design's name.
func CopyrightText(n Node, siteName string, year int) string {
	holder := strings.TrimSpace(n.Prop("holder"))
	if holder == "" {
		holder = siteName
	}
	years := strconv.Itoa(year)
	from, err := strconv.Atoi(n.Prop("from"))
	switch {
	case year <= 0 && err == nil: // no clock: the first year is all we know
		years = strconv.Itoa(from)
	case year <= 0:
		years = ""
	case err == nil && from < year:
		years = strconv.Itoa(from) + "–" + years
	}
	if years == "" {
		return strings.TrimSpace("© " + holder)
	}
	return strings.TrimSpace("© " + years + " " + holder)
}
