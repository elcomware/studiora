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
	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func TestWooCommerceStorefrontOnFreshWordPress(t *testing.T) {
	if _, err := exec.LookPath("docker"); err != nil {
		t.Skip("docker not installed")
	}
	data, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(data, &doc); err != nil {
		t.Fatal(err)
	}
	bundles, err := (woocommerce.Target{}).Compile(ports.Source{
		Kind: project.KindTheme, Design: &doc, Slug: "studiora-store", Name: "Studiora Store Fixture",
	})
	if err != nil {
		t.Fatal(err)
	}
	root := repoRoot()
	zip := filepath.Join(t.TempDir(), "studiora-store.zip")
	if _, err := (archive.Zip{}).Zip(context.Background(), bundles[0], zip); err != nil {
		t.Fatal(err)
	}
	companion := filepath.Join(root, "internal", "adapters", "targets", "wordpress", "companion", "studiora")
	cmd := exec.Command(filepath.Join(root, "tests", "fresh", "verify.sh"), "theme", zip, companion, "wp-block-site-title")
	cmd.Env = append(os.Environ(), "STUDIORA_FRESH_WOOCOMMERCE=1")
	cmd.Stdout, cmd.Stderr = os.Stdout, os.Stderr
	if err := cmd.Run(); err != nil {
		t.Fatalf("fresh WordPress/WooCommerce check failed: %v", err)
	}
}
