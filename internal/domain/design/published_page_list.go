package design

import (
	"errors"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"unicode"
	"unicode/utf8"
)

const MaxPublishedPageListRows = 24

type publishedPageListConfig struct {
	limit                             int
	byTitle, includeHome, badgeBefore bool
	badge, empty                      string
}

// PublishedPageItem carries an authored source identity, not a target URL.
type PublishedPageItem struct{ PageID, Title string }

// PublishedPageList is a compile/preview projection, never saved as authored
// list items. Empty is exposed only when no issued page qualifies.
type PublishedPageList struct {
	Items       []PublishedPageItem
	Badge       string
	BadgeBefore bool
	Empty       string
}

func boundedPageListText(value string, maxRunes int) bool {
	return len(value) <= maxRunes*utf8.UTFMax && utf8.ValidString(value) &&
		utf8.RuneCountInString(value) <= maxRunes && strings.IndexFunc(value, unicode.IsControl) < 0
}

func (n Node) publishedPageListConfig() (cfg publishedPageListConfig, err error) {
	if n.Type != NodePublishedPageList || len(n.Children) != 0 {
		return cfg, errors.New("published page list uses one fixed item pattern, not authored child items")
	}
	raw := n.Prop("pageListLimit")
	limit, err := strconv.Atoi(raw)
	if err != nil || limit < 1 || limit > MaxPublishedPageListRows || strconv.Itoa(limit) != raw {
		return cfg, fmt.Errorf("published page list limit must be a whole number from 1 to %d", MaxPublishedPageListRows)
	}
	cfg.limit = limit
	switch n.Prop("pageListOrder") {
	case "title":
		cfg.byTitle = true
	case "project", "":
	default:
		return cfg, errors.New("published page list order must be project or title")
	}
	switch n.Prop("pageListHome") {
	case "true":
		cfg.includeHome = true
	case "":
	default:
		return cfg, errors.New("invalid published page list home option")
	}
	badge, empty := n.Prop("pageListBadge"), n.Prop("pageListEmpty")
	cfg.badge, cfg.empty = strings.TrimSpace(badge), strings.TrimSpace(empty)
	if !boundedPageListText(badge, 40) || (badge != "" && cfg.badge == "") || !boundedPageListText(empty, 160) {
		return cfg, errors.New("published page list badge and empty copy must be short plain text")
	}
	switch n.Prop("pageListBadgePosition") {
	case "":
	case "before", "after":
		if cfg.badge == "" {
			return cfg, errors.New("published page list badge position requires a badge")
		}
		cfg.badgeBefore = n.Prop("pageListBadgePosition") == "before"
	default:
		return cfg, errors.New("published page list badge position must be before or after")
	}
	return cfg, nil
}

// ProjectPublishedPageList exposes only published destinations in the owner
// page's exact configured language. Preview may call it for a draft owner, but
// it cannot transmit draft destination data. Per-target paths stay separate.
func ProjectPublishedPageList(d Document, ownerID string, n Node) (PublishedPageList, error) {
	cfg, err := n.publishedPageListConfig()
	if err != nil {
		return PublishedPageList{}, err
	}
	owner, ok := d.Page(ownerID)
	if !ok || ownerID == "" {
		return PublishedPageList{}, errors.New("published page list requires an owning page")
	}
	locale := d.PageLanguage(owner)
	if !strings.EqualFold(d.DefaultContentLanguage(), locale) {
		if _, ok := d.alternateLocale(locale); !ok {
			return PublishedPageList{}, errors.New("published page list requires a configured owning language")
		}
	}
	home := ""
	if !cfg.includeHome {
		for _, p := range d.Pages {
			if p.Home {
				home = p.ID
				break
			}
		}
	}
	type keyed struct {
		item PublishedPageItem
		key  string
	}
	rows := make([]keyed, 0, cfg.limit+1)
	for _, p := range d.Pages {
		if p.Status != PagePublished || p.ID == "" || p.ID == ownerID ||
			(!cfg.includeHome && (p.Home || (home != "" && p.TranslationOf == home))) ||
			!strings.EqualFold(d.PageLanguage(p), locale) {
			continue
		}
		title := strings.TrimSpace(p.Title)
		if title == "" {
			continue
		}
		item := PublishedPageItem{PageID: p.ID, Title: title}
		if !cfg.byTitle {
			rows = append(rows, keyed{item: item})
			if len(rows) == cfg.limit {
				break
			}
			continue
		}
		// Retain at most limit entries. Insert after equal keys so ties stay
		// in project order; this is deterministic, not language collation.
		key := strings.ToLower(title)
		at := sort.Search(len(rows), func(i int) bool { return rows[i].key > key })
		if at >= cfg.limit {
			continue
		}
		rows = append(rows, keyed{})
		copy(rows[at+1:], rows[at:])
		rows[at] = keyed{item: item, key: key}
		if len(rows) > cfg.limit {
			rows = rows[:cfg.limit]
		}
	}
	if len(rows) == 0 {
		return PublishedPageList{Empty: cfg.empty}, nil
	}
	out := PublishedPageList{Items: make([]PublishedPageItem, len(rows)), Badge: cfg.badge, BadgeBefore: cfg.badgeBefore}
	for i, r := range rows {
		out.Items[i] = r.item
	}
	return out, nil
}
