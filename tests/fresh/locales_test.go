//go:build fresh

package fresh

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"studiora/internal/adapters/archive"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func TestNativeLanguagesOnFreshWordPress(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("docker is required for stock WordPress")
	}
	data, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var d design.Document
	if err := json.Unmarshal(data, &d); err != nil {
		t.Fatal(err)
	}
	d.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
	d.Parts[0].Nodes = append(d.Parts[0].Nodes, design.Node{
		Type: design.NodeLanguageSwitcher, Props: map[string]string{"label": "Choose site language"},
	})
	d.Pages[0].Title = "Localized Studiora Home"
	d.Pages = append(d.Pages, design.Page{
		ID: "accueil", Slug: "accueil", Title: "Accueil bilingue", Language: "fr", TranslationOf: "home", Status: design.PagePublished,
		Nodes: []design.Node{
			{Type: design.NodeParagraph, Props: map[string]string{"text": "Contenu de la page française."}},
			{Type: design.NodePublishedPageList, Props: map[string]string{"pageListLimit": "4"}},
		},
	}, design.Page{
		ID: "apropos", Slug: "apropos", Title: "Brouillon réservé", Language: "fr", TranslationOf: "about", Status: design.PageDraft,
		Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Cette version doit rester privée."}}},
	}, design.Page{
		ID: "guide", Slug: "guide", Title: "Guide français", Language: "fr", Status: design.PagePublished,
		Nodes: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Destination publiée du guide."}}},
	})
	d = d.ForWrite()
	result, err := (wordpress.Target{}).Compile(ports.Source{
		ProjectID: "native-locales-fixture", Kind: project.KindSite, Slug: "locale-fixture", Name: "Localized fixture", Design: &d,
	})
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	theme := filepath.Join(dir, "theme.zip")
	if _, err := (archive.Zip{}).Zip(context.Background(), result[0], theme); err != nil {
		t.Fatal(err)
	}
	for name, data := range result[1].Files {
		p := filepath.Join(dir, name)
		if err := os.MkdirAll(filepath.Dir(p), 0755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(p, data, 0644); err != nil {
			t.Fatal(err)
		}
	}
	root := repoRoot()
	cmd := exec.Command(filepath.Join(root, "tests", "fresh", "verify.sh"), "theme", theme,
		filepath.Join(root, "internal", "adapters", "targets", "wordpress", "companion", "studiora"), "wp-block-site-title")
	cmd.Env = append(os.Environ(), "STUDIORA_FRESH_LOCALES_DIR="+filepath.Join(dir, result[1].Root))
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		t.Fatalf("fresh WordPress localized content: %v", err)
	}
}
