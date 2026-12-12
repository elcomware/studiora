package starters

import (
	"testing"

	"studiora/internal/adapters/targets/html"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

// Every shipped starter must compile for every target it serves; this is
// what lets "New Project" promise a working result.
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
			if (st.Design == nil) == (st.Files == nil) {
				t.Fatal("a starter has either a design or files")
			}
			if st.Design != nil {
				if err := st.Design.Validate(); err != nil {
					t.Fatal(err)
				}
			}
			for _, tg := range targets {
				for _, k := range s.Kinds {
					if !s.Serves(k, tg.Info().ID) || !tg.Info().Supports(k) {
						continue
					}
					src := ports.Source{Kind: k, Name: "Acme", Slug: "acme", Design: st.Design, Files: st.Files}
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
