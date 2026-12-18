package wordpress

import (
	"bytes"
	"encoding/json"
	"reflect"
	"strings"
	"testing"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
)

func TestPortableCollectionPreflightUsesExistingLocaleIdentityWithoutRendering(t *testing.T) {
	src := liveSource(t, project.KindSite, false)
	src.ProjectID = "preflight-fixture"
	src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
	n := design.Node{Type: design.NodePublishedPageList, Props: map[string]string{
		"pageListLimit": "3", "pageListOrder": "title", "pageListBadge": "Ressource", "pageListBadgePosition": "before",
	}}
	owner := design.Page{ID: "fr-owner", Slug: "ressources", Title: "Ressources", Language: "fr", Status: design.PagePublished}
	src.Design.Pages = append(src.Design.Pages,
		owner,
		design.Page{ID: "fr-b", Slug: "b", Title: "B guide", Language: "fr", Status: design.PagePublished},
		design.Page{ID: "fr-a", Slug: "a", Title: "A guide", Language: "fr", Status: design.PagePublished},
		design.Page{ID: "fr-draft", Slug: "brouillon", Title: "Draft cannot appear", Language: "fr", Status: design.PageDraft},
		design.Page{ID: "en-other", Slug: "other", Title: "Other language cannot appear", Status: design.PagePublished},
	)
	for i := range src.Design.Pages {
		if src.Design.Pages[i].ID == owner.ID {
			src.Design.Pages[i].Nodes = []design.Node{n}
		}
	}
	*src.Design = src.Design.ForWrite()
	base, err := (Target{OmitCollectionPreflight: true}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	got, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	root := ContentRoot(src.Slug) + "/"
	files := got[1].Files
	for _, name := range []string{"content.xml", "page-languages.json", "assign-page-languages.php"} {
		if !bytes.Equal(base[1].Files[root+name], files[root+name]) {
			t.Errorf("%s must stay byte-identical without native list output", name)
		}
	}
	var result struct {
		Version     int `json:"version"`
		Collections []struct {
			Owner    string `json:"owner"`
			Language string `json:"language"`
			Items    []struct {
				Identity string `json:"identity"`
				Title    string `json:"title"`
			} `json:"items"`
		} `json:"collections"`
	}
	raw := files[root+"published-page-preflight.json"]
	if len(raw) == 0 {
		t.Fatal("portable multilingual published list should provide an optional read-only destination manifest")
	}
	if err := json.Unmarshal(raw, &result); err != nil {
		t.Fatal(err)
	}
	if result.Version != 1 || len(result.Collections) != 1 {
		t.Fatalf("incorrect manifest shape: %s", raw)
	}
	list := result.Collections[0]
	if list.Owner != localeIdentity(src, owner.ID) || list.Language != "fr" {
		t.Fatalf("incorrect source identity or language: %s", raw)
	}
	ids, titles := []string{}, []string{}
	for _, item := range list.Items {
		ids = append(ids, item.Identity)
		titles = append(titles, item.Title)
	}
	if !reflect.DeepEqual(ids, []string{localeIdentity(src, "fr-a"), localeIdentity(src, "fr-b")}) ||
		!reflect.DeepEqual(titles, []string{"A guide", "B guide"}) {
		t.Fatalf("unexpected collection identities or order: %s", raw)
	}
	if strings.Contains(string(raw), "https://") || strings.Contains(string(raw), "Other language") ||
		strings.Contains(string(raw), "Draft cannot") {
		t.Fatalf("manifest guessed a route or included unqualified pages: %s", raw)
	}
	if len(files[root+"preview-published-pages.php"]) == 0 ||
		!bytes.Contains(files[root+"README.md"], []byte("preview-published-pages.php")) {
		t.Fatal("manifest must include a runnable optional preflight and its staging instructions")
	}
}

func TestPortableCollectionPreflightDoesNotExpandOtherScopes(t *testing.T) {
	for _, rule := range []string{"no-collections", "no-project-identity", "single-language", "draft-owner", "nested-only", "preview", "live", "theme", "too-many-lists"} {
		t.Run(rule, func(t *testing.T) {
			src := liveSource(t, project.KindSite, false)
			src.ProjectID = "scoped-project"
			src.Design.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
			node := design.Node{Type: design.NodePublishedPageList, Props: map[string]string{"pageListLimit": "2"}}
			owner := design.Page{ID: "fr-owner", Slug: "ressources", Title: "Ressources", Language: "fr", Status: design.PagePublished,
				Nodes: []design.Node{node}}
			target := design.Page{ID: "fr-guide", Slug: "guide", Title: "Guide", Language: "fr", Status: design.PagePublished}
			switch rule {
			case "no-collections":
				owner.Nodes = nil
			case "no-project-identity":
				src.ProjectID = ""
			case "single-language":
				src.Design.Site.Locales = nil
				owner.Language = ""
				target.Language = ""
			case "draft-owner":
				owner.Status = design.PageDraft
			case "nested-only":
				owner.Nodes = []design.Node{{Type: design.NodeGroup, Children: []design.Node{node}}}
			case "preview":
				src.Preview = true
			case "live":
				src.Live = true
			case "theme":
				src.Kind = project.KindTheme
			case "too-many-lists":
				for range maxPreflightLists {
					owner.Nodes = append(owner.Nodes, node)
				}
			}
			src.Design.Pages = append(src.Design.Pages, owner, target)
			*src.Design = src.Design.ForWrite()
			bundles, err := (Target{}).Compile(src)
			if err != nil {
				t.Fatal(err)
			}
			for _, b := range bundles {
				for file := range b.Files {
					if strings.HasSuffix(file, "/"+pagePreflightManifest) || strings.HasSuffix(file, "/"+pagePreflightScript) {
						t.Fatalf("report leaked to %s: %s", rule, file)
					}
				}
			}
			if rule == "too-many-lists" && !strings.Contains(string(bundles[1].Files[ContentRoot(src.Slug)+"/README.md"]), "limits were not satisfied") {
				t.Fatal("oversize optional report must be named, not silently truncated")
			}
		})
	}
}
