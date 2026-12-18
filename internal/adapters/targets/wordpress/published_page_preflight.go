package wordpress

import (
	_ "embed"
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

const (
	pagePreflightManifest = "published-page-preflight.json"
	pagePreflightScript   = "preview-published-pages.php"
	maxPreflightLists     = 256
	maxPreflightBytes     = 1 << 20
)

//go:embed published_page_preflight.php
var pagePreflightPHP []byte

type pagePreflightItem struct {
	Identity string `json:"identity"`
	Title    string `json:"title"`
}

type pagePreflightList struct {
	Owner       string              `json:"owner"`
	Language    string              `json:"language"`
	Position    int                 `json:"position"`
	Items       []pagePreflightItem `json:"items"`
	Badge       string              `json:"badge,omitempty"`
	BadgeBefore bool                `json:"badgeBefore,omitempty"`
	Empty       string              `json:"empty,omitempty"`
}

type pagePreflight struct {
	Version     int                 `json:"version"`
	Collections []pagePreflightList `json:"collections"`
}

func addPublishedPagePreflight(src ports.Source, locales *portableLocalePlan, root string, files map[string][]byte) string {
	if src.ProjectID == "" {
		return ""
	}
	manifest, err := collectPagePreflight(src, locales)
	if err != nil {
		return "\n\nThe optional published-page preflight was omitted because its identity or size limits were not satisfied. The page collections are not included in the browser-facing WordPress content.\n"
	}
	if len(manifest.Collections) == 0 {
		return ""
	}
	data, err := json.MarshalIndent(manifest, "", "  ")
	if err != nil || len(data)+1 > maxPreflightBytes {
		return "\n\nThe optional published-page preflight was omitted because its identity or size limits were not satisfied. The page collections are not included in the browser-facing WordPress content.\n"
	}
	files[path.Join(root, pagePreflightManifest)] = append(data, '\n')
	files[path.Join(root, pagePreflightScript)] = pagePreflightPHP
	return `

## Optional: review published-page links on staging

After importing and assigning languages with Polylang, an administrator can
run this read-only check from the destination's WordPress terminal:

    wp --user=ADMIN eval-file preview-published-pages.php published-page-preflight.json page-languages.json

Run the script with the two JSON files from this same content pack beside
it. It reports the installed IDs and current links for eligible published
pages, or why a page could not be matched. It does not insert, update, or
synchronize a list. This preview covers top-level collections on published
pages only. Review the JSON and use the WordPress editor for any changes.
`
}

func collectPagePreflight(src ports.Source, locales *portableLocalePlan) (pagePreflight, error) {
	out := pagePreflight{Version: 1}
	members := make(map[string]string, len(locales.Pages))
	for _, p := range locales.Pages {
		members[p.Identity] = p.Language
	}
	issue := func(pageID, language string) (string, error) {
		id := localeIdentity(src, pageID)
		if members[id] != language {
			return "", fmt.Errorf("preflight identity missing from the existing locale plan")
		}
		return id, nil
	}
	for _, page := range src.Design.Pages {
		if page.Status != design.PagePublished {
			continue
		}
		for i, n := range page.Nodes {
			if n.Type != design.NodePublishedPageList {
				continue
			}
			if len(out.Collections) == maxPreflightLists {
				return pagePreflight{}, fmt.Errorf("too many collections for the portable preflight")
			}
			language := strings.ToLower(src.Design.PageLanguage(page))
			owner, err := issue(page.ID, language)
			if err != nil {
				return pagePreflight{}, err
			}
			items, err := design.ProjectPublishedPageList(*src.Design, page.ID, n)
			if err != nil {
				return pagePreflight{}, err
			}
			list := pagePreflightList{Owner: owner, Language: language, Position: i + 1,
				Items: make([]pagePreflightItem, 0, len(items.Items)), Badge: items.Badge, BadgeBefore: items.BadgeBefore, Empty: items.Empty}
			for _, item := range items.Items {
				id, err := issue(item.PageID, language)
				if err != nil {
					return pagePreflight{}, err
				}
				list.Items = append(list.Items, pagePreflightItem{Identity: id, Title: item.Title})
			}
			out.Collections = append(out.Collections, list)
		}
	}
	return out, nil
}
