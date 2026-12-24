package starters

import (
	"encoding/json"
	"regexp"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/downloadfile"
	"testing"

	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/wordpress"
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
