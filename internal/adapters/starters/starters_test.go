package starters

import (
	"encoding/json"
	"io/fs"
	"os"
	"path"
	"regexp"
	"slices"
	"strings"
	"testing"
	"testing/fstest"

	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/downloadfile"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

// Every shipped starter must compile for every target it serves; this is
// what lets "New Project" promise a working result.
// assetRef finds asset references in a design's JSON.
var assetRef = regexp.MustCompile(`"assets/([^"]+)"`)

func TestEveryStarterCompiles(t *testing.T) {
	c := New(starters.Designs, starters.Plugins)
	if c.List()[0].ID != BlankID {
		t.Fatal("blank starter must be first")
	}
	targets := []ports.Target{wordpress.Target{}, html.Target{}}
	for _, k := range project.Kinds {
		served := false
		for _, s := range c.List() {
			served = served || s.Serves(k, wordpress.ID)
		}
		if !served {
			t.Fatalf("no WordPress starter serves %s projects", k)
		}
	}
	for _, s := range c.List() {
		t.Run(s.ID, func(t *testing.T) {
			st, err := c.Open(s.ID)
			if err != nil {
				t.Fatal(err)
			}
			if st.Design == nil && st.Files == nil {
				t.Fatal("a starter has a design or files")
			}
			var assets map[string][]byte
			var downloads map[string]ports.MediaInfo
			if st.Design != nil {
				if err := st.Design.Validate(); err != nil {
					t.Fatal(err)
				}
				// A design starter's files are its assets: each one used,
				// and every asset its design names shipped with it.
				assets = map[string][]byte{}
				downloads = map[string]ports.MediaInfo{}
				selections := st.Design.SelectedStarterDownloadNames()
				for p, b := range st.Files {
					if name, ok := strings.CutPrefix(p, "downloads/"); ok {
						if _, found := selections[name]; !found {
							t.Errorf("unused managed download %s", name)
						}
						if _, err := downloadfile.Check(name, b); err != nil {
							t.Errorf("invalid managed download %s: %v", name, err)
						}
						downloads[name] = ports.MediaInfo{Size: int64(len(b))}
						delete(selections, name)
						continue
					}
					name, ok := strings.CutPrefix(p, design.AssetPrefix)
					if !ok || st.Design.AssetUses(name) == 0 {
						t.Errorf("%s is not an asset the design uses", p)
					}
					assets[name] = b
				}
				if len(selections) != 0 {
					t.Errorf("missing managed downloads: %v", selections)
				}
				raw, _ := json.Marshal(st.Design)
				for _, m := range assetRef.FindAllStringSubmatch(string(raw), -1) {
					if _, ok := assets[m[1]]; !ok {
						t.Errorf("the design uses assets/%s, which the starter lacks", m[1])
					}
				}
			}
			for _, tg := range targets {
				for _, k := range s.Kinds {
					if !s.Serves(k, tg.Info().ID) || !tg.Info().Supports(k) {
						continue
					}
					src := ports.Source{Kind: k, Name: "Acme", Slug: "acme", Design: st.Design, Assets: assets, DownloadMetadata: downloads}
					if st.Design == nil {
						src.Files = st.Files
					}
					if pt, ok := tg.(ports.PluginTarget); ok && k == project.KindPlugin {
						if src.Files, err = pt.PersonalizePlugin(st.Files, "Acme", "acme"); err != nil {
							t.Fatal(err)
						}
					}
					if _, err := tg.Compile(src); err != nil {
						t.Errorf("%s/%s: %v", tg.Info().ID, k, err)
					}
				}
			}
		})
	}
	if _, err := c.Open("nope"); err == nil {
		t.Fatal("unknown starter should fail")
	}
}

func TestPluginStarterIsWordPressOnly(t *testing.T) {
	for _, s := range New(starters.Designs, starters.Plugins).List() {
		if s.Serves(project.KindPlugin, "html") {
			t.Errorf("%s serves plugins on html", s.ID)
		}
	}
}

// starter.json is what people choose from, so it has to match the design.
func TestBlankAndPlainStartersAreMarkedBare(t *testing.T) {
	var bare []string
	for _, s := range New(starters.Designs, starters.Plugins).List() {
		if s.Bare {
			bare = append(bare, s.ID)
		}
	}
	if want := []string{BlankID, "simple", "one-page", "side-menu"}; !slices.Equal(bare, want) {
		t.Errorf("bare starters = %v, want %v", bare, want)
	}
}

func TestStarterCardsDescribeTheirDesigns(t *testing.T) {
	c := New(starters.Designs, starters.Plugins)
	listed := map[string]bool{}
	for _, s := range c.List() {
		listed[s.ID] = true
		if fr := s.Translations["fr"]; fr.Name == "" || fr.Description == "" {
			t.Errorf("%s has no French name or description", s.ID)
		}
		if s.Kind != project.StarterTemplate {
			continue
		}
		st, err := c.Open(s.ID)
		if err != nil {
			t.Errorf("%s: %v", s.ID, err)
			continue
		}
		languages := []string{st.Design.DefaultContentLanguage()}
		if st.Design.Site != nil {
			for _, l := range st.Design.Site.Locales {
				languages = append(languages, l.Tag)
			}
		}
		if s.Pages != len(st.Design.Pages) || !slices.Equal(s.Languages, languages) {
			t.Errorf("%s says %d pages in %v; the design has %d in %v", s.ID, s.Pages, s.Languages, len(st.Design.Pages), languages)
		}
		if s.Description == "" || s.Category == "" || s.Translations["fr"].Category == "" {
			t.Errorf("%s needs a description and a category in both languages", s.ID)
		}
		pictures := []string{s.ID, "large/" + s.ID}
		if s.Pages > 1 {
			pictures = append(pictures, "views/"+s.ID+"-1")
		}
		for _, picture := range pictures {
			if _, err := os.Stat("../../../frontend/src/screens/starter-covers/" + picture + ".webp"); err != nil {
				t.Errorf("%s has no gallery picture: %v", s.ID, err)
			}
		}
	}
	files, err := fs.Glob(starters.Designs, "designs/*.json")
	if err != nil {
		t.Fatal(err)
	}
	for _, f := range files {
		if id := strings.TrimSuffix(path.Base(f), ".json"); !listed[id] {
			t.Errorf("%s has no readable designs/%s/starter.json", f, id)
		}
	}
}

func TestGalleryOrderAndUnreadableCards(t *testing.T) {
	c := New(fstest.MapFS{
		"designs/a/starter.json": {Data: []byte(`{"order":2,"name":"Second"}`)},
		"designs/b/starter.json": {Data: []byte(`{"order":1,"name":"First","pages":40,"languages":["en","fr"]}`)},
		"designs/c/starter.json": {Data: []byte(`{`)},
	}, starters.Plugins)
	var ids []string
	for _, s := range c.List() {
		ids = append(ids, s.ID)
	}
	if want := []string{BlankID, "b", "a", "wp-block-plugin"}; !slices.Equal(ids, want) {
		t.Fatalf("got %v, want %v", ids, want)
	}
	if s := c.List()[1]; s.Pages != 40 || !slices.Equal(s.Languages, []string{"en", "fr"}) {
		t.Fatalf("got %+v", s)
	}
}
