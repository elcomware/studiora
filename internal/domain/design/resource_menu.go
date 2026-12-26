package design

import (
	"errors"
	"net"
	"net/netip"
	"net/url"
	"strconv"
	"strings"
)

// ResourceRelation describes a destination. It does not set target or rel.
type ResourceRelation string

const (
	ResourceSite    ResourceRelation = "site"
	ResourceOutside ResourceRelation = "external"
	ResourceContact ResourceRelation = "contact"
	ResourceUnknown ResourceRelation = "unknown"
)

var (
	ErrResourceMenuMissing = errors.New("resource list menu is missing")
	ErrResourceMenuLimit   = errors.New("resource list menu exceeds 3 levels or 512 items")
)

// ResourceEntry keeps the destination typed. Each adapter resolves PageID and
// Anchor using its own locale and route rules, rather than transplanting a URL.
type ResourceEntry struct {
	Label    string
	PageID   string
	Anchor   string
	URL      string
	Icon     string
	Relation ResourceRelation
	Children []ResourceEntry
}

type ResourceMenuProjection struct {
	Name    string
	Entries []ResourceEntry
	Omitted int
}

// ProjectResourceMenu is the menu-first read path for a future resource-list
// binding. It does not write a snapshot into the menu or edit any source entry.
// Public descendants of unpublished or invalid destinations retain their
// relative reading order without publishing the rejected parent's label.
func ProjectResourceMenu(doc Document, id string) (ResourceMenuProjection, error) {
	menu, ok := doc.Menu(id)
	if !ok {
		return ResourceMenuProjection{}, ErrResourceMenuMissing
	}
	index := make(map[string]struct{}, len(doc.Pages))
	for _, p := range doc.Pages {
		if p.Status == PagePublished {
			index[p.ID] = struct{}{}
		}
	}
	origin := ""
	if doc.Site != nil && doc.Site.SEO != nil {
		if raw, ok := SEOBaseURL(doc.Site.SEO.BaseURL); ok {
			origin, _ = resourceWebOrigin(raw)
		}
	}
	result := ResourceMenuProjection{Name: menu.Name}
	visited := 0
	var project func([]MenuItem, int) ([]ResourceEntry, error)
	project = func(items []MenuItem, depth int) ([]ResourceEntry, error) {
		if len(items) == 0 {
			return nil, nil
		}
		if depth > 3 || len(items) > 512-visited {
			return nil, ErrResourceMenuLimit
		}
		visited += len(items)
		out := make([]ResourceEntry, 0, len(items))
		for _, source := range items {
			children, err := project(source.Items, depth+1)
			if err != nil {
				return nil, err
			}
			entry, ok := resourceEntryFromMenu(source, index, origin)
			if !ok {
				result.Omitted++
				out = append(out, children...)
				continue
			}
			entry.Children = children
			out = append(out, entry)
		}
		return out, nil
	}
	entries, err := project(menu.Items, 1)
	if err != nil {
		return ResourceMenuProjection{}, err
	}
	result.Entries = entries
	return result, nil
}

func resourceEntryFromMenu(src MenuItem, published map[string]struct{}, origin string) (ResourceEntry, bool) {
	label := strings.TrimSpace(src.Label)
	if label == "" {
		return ResourceEntry{}, false
	}
	entry := ResourceEntry{Label: label}
	if _, ok := Icons[src.Icon]; ok || (LocalIcon(src.Icon) && !strings.Contains(src.Icon, "..")) {
		entry.Icon = src.Icon
	}
	if src.Page != "" {
		_, found := published[src.Page]
		if !found || src.URL != "" || (src.Anchor != "" && !slugRe.MatchString(src.Anchor)) {
			return ResourceEntry{}, false
		}
		entry.PageID, entry.Anchor, entry.Relation = src.Page, src.Anchor, ResourceSite
		return entry, true
	}
	href := strings.TrimSpace(src.URL)
	if src.Anchor != "" || !SafeURL(href) || strings.ContainsAny(href, "\\\r\n\t") {
		return ResourceEntry{}, false
	}
	u, err := url.Parse(href)
	if err != nil || u.User != nil {
		return ResourceEntry{}, false
	}
	entry.URL = href
	switch strings.ToLower(u.Scheme) {
	case "":
		entry.Relation = ResourceSite
	case "mailto", "tel":
		entry.Relation = ResourceContact
	case "http", "https":
		key, ok := resourceWebOrigin(href)
		entry.Relation = ResourceUnknown
		if ok && origin != "" {
			if origin == key {
				entry.Relation = ResourceSite
			} else {
				entry.Relation = ResourceOutside
			}
		}
	default:
		return ResourceEntry{}, false
	}
	return entry, true
}

func resourceWebOrigin(href string) (string, bool) {
	u, err := url.Parse(href)
	if err != nil || u.User != nil {
		return "", false
	}
	scheme := strings.ToLower(u.Scheme)
	if scheme != "http" && scheme != "https" {
		return "", false
	}
	host := strings.ToLower(u.Hostname())
	if host == "" {
		return "", false
	}
	if ip, err := netip.ParseAddr(host); err == nil && ip.Zone() == "" {
		host = ip.String()
	} else {
		// Let a full browser/adapter resolve non-ASCII or noncanonical numeric hosts.
		// This prototype never claims an outside-site relation for those.
		numeric := true
		for _, c := range host {
			if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '.') {
				return "", false
			}
			if !(c >= '0' && c <= '9' || c == '.') {
				numeric = false
			}
		}
		if numeric {
			return "", false
		}
	}
	port := u.Port()
	if port == "" {
		if scheme == "https" {
			port = "443"
		} else {
			port = "80"
		}
	} else {
		value, err := strconv.Atoi(port)
		if err != nil || value < 1 || value > 65535 {
			return "", false
		}
		port = strconv.Itoa(value)
	}
	return scheme + "://" + net.JoinHostPort(host, port), true
}

// ResourceMenu changes only the display of a native menu node, not its data source.
func (n Node) ResourceMenu() bool {
	return n.Type == NodeMenu && n.Prop("menuDisplay") == "resources"
}

// MenuInRows is true for a menu drawn as a panel of shortcuts.
func (n Node) MenuInRows() bool {
	return n.Type == NodeMenu && (n.Prop("menuDisplay") == "rows" || n.Prop("menuDisplay") == "tiles")
}

func (d Document) UsesMenuRows() bool { return d.anyDesignNode(Node.MenuInRows, false) }

func (d Document) UsesResourceMenus() bool {
	return d.Schema >= ResourceMenuSchemaVersion && d.anyDesignNode(Node.ResourceMenu, false)
}
