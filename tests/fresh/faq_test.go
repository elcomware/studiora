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
	"studiora/internal/adapters/targets/woocommerce"
	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func TestFAQOnFreshWordPress(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("docker not installed")
	}
	fixture, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	question := func(label string, opened bool) design.Node {
		props := map[string]string{"summary": label}
		if opened {
			props["open"] = "true"
		}
		return design.Node{Type: design.NodeDetails, Props: props,
			Children: []design.Node{{Type: design.NodeParagraph, Props: map[string]string{"text": "Answer: " + label}}}}
	}
	group := func(mode, label string) design.Node {
		return design.Node{Type: design.NodeGroup, Props: map[string]string{"tag": "section", "sectionCategory": "faq", "sectionFrame": "stack", "faqMode": mode},
			Children: []design.Node{{Type: design.NodeGroup, Props: map[string]string{"sectionSlot": "body"}, Children: []design.Node{
				question(label+" question one", true), question(label+" question two", true),
			}}}}
	}
	const minimum = "wordpress:6.6.2-php8.3-apache@sha256:04be81de853887fca707742785b32bf93fb4a692246dd1bc90b3790105071a9a"
	for _, run := range []struct {
		name, image, version string
		woo                  bool
	}{
		{"minimum-6.6", minimum, "6.6.2", false},
		{"current-wordpress", "wordpress:php8.3-apache", "", false},
		{"current-woocommerce", "wordpress:php8.3-apache", "", true},
	} {
		t.Run(run.name, func(t *testing.T) {
			var doc design.Document
			if err := json.Unmarshal(fixture, &doc); err != nil {
				t.Fatal(err)
			}
			doc.Pages[0].Title = "Native FAQ verification"
			sample := question("Unreviewed sample", false)
			sample.Props["sectionSample"] = "true"
			single := group("single", "Primary")
			body := &single.Children[0]
			body.Children = append(body.Children, sample)
			doc.Pages[0].Nodes = append(doc.Pages[0].Nodes, single, group("multiple", "Multiple"),
				group("single", "Repeat"), question("Ordinary disclosure", false))
			doc.Pages[1].Title = "Private FAQ draft"
			doc.Pages[1].Status = design.PageDraft
			doc.Pages[1].Nodes = append(doc.Pages[1].Nodes, group("single", "Private"))
			var target ports.Target = wordpress.Target{}
			var woo string
			if run.woo {
				target, woo = woocommerce.Target{}, "1"
			}
			out, err := target.Compile(ports.Source{Kind: project.KindSite, Design: &doc, Slug: "studiora-faq-fixture", Name: "Studiora FAQ Fixture"})
			if err != nil || len(out) != 2 {
				t.Fatalf("compile: %v; bundles: %d", err, len(out))
			}
			dir := t.TempDir()
			// The stock WP-CLI container reads the synthetic fixture as www-data.
			if err := os.Chmod(dir, 0755); err != nil {
				t.Fatal(err)
			}
			theme, wxr := filepath.Join(dir, "theme.zip"), out[1].Files[out[1].Root+"/content.xml"]
			if _, err := (archive.Zip{}).Zip(context.Background(), out[0], theme); err != nil {
				t.Fatal(err)
			}
			if len(wxr) == 0 || out[1].Kind != export.KindContent {
				t.Fatal("FAQ native content bundle is missing")
			}
			if err := os.WriteFile(filepath.Join(dir, "content.xml"), wxr, 0644); err != nil {
				t.Fatal(err)
			}
			root := repoRoot()
			companion := filepath.Join(root, "internal", "adapters", "targets", "wordpress", "companion", "studiora")
			cmd := exec.Command(filepath.Join(root, "tests", "fresh", "verify.sh"), "theme", theme, companion, "wp-block-site-title")
			cmd.Env = append(os.Environ(), "STUDIORA_FRESH_FAQ_DIR="+dir, "STUDIORA_FRESH_WP_IMAGE="+run.image,
				"STUDIORA_FRESH_FAQ_VERSION="+run.version, "STUDIORA_FRESH_FAQ_WOO="+woo)
			cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
			if err := cmd.Run(); err != nil {
				t.Fatalf("stock FAQ verification failed: %v", err)
			}
		})
	}
}
