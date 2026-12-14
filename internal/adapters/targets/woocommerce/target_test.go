package woocommerce

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
	"studiora/starters"
)

func TestStoreExportAddsNativeTemplatesWithoutReplacingContent(t *testing.T) {
	starter, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var d design.Document
	if err := json.Unmarshal(starter, &d); err != nil {
		t.Fatal(err)
	}
	src := ports.Source{Kind: project.KindSite, Slug: "store", Name: "Store", Design: &d}
	wp, err := (wordpress.Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	if len(bundles) != len(wp) || bundles[0].Kind != export.KindTheme || bundles[1].Kind != export.KindContent {
		t.Fatalf("wanted an ordinary block theme and separate portable content, got %d bundles", len(bundles))
	}
	if string(bundles[0].Files["store/theme.json"]) != string(wp[0].Files["store/theme.json"]) {
		t.Fatal("WooCommerce export discarded the existing design's Global Styles")
	}
	for name, original := range wp[1].Files {
		if !bytes.Equal(bundles[1].Files[name], original) {
			t.Errorf("WooCommerce export rewrote ordinary site content %s", name)
		}
	}
	for file, block := range map[string]string{
		"archive-product.html": "<!-- wp:woocommerce/product-collection",
		"single-product.html":  "<!-- wp:woocommerce/",
		"page-cart.html":       "<!-- wp:post-content",
		"page-checkout.html":   "<!-- wp:post-content",
	} {
		name := "store/templates/" + file
		result := string(bundles[0].Files[name])
		if !strings.Contains(result, block) || !strings.Contains(result, "<!-- wp:template-part") {
			t.Errorf("%s lacks its native store block or the existing shell", name)
		}
		if _, exists := wp[0].Files[name]; exists {
			t.Errorf("plain WordPress unexpectedly emitted %s", name)
		}
	}
	cart := string(bundles[0].Files["store/templates/page-cart.html"])
	checkout := string(bundles[0].Files["store/templates/page-checkout.html"])
	if strings.Contains(cart, "<!-- wp:woocommerce/cart") || strings.Contains(checkout, "<!-- wp:woocommerce/checkout") {
		t.Fatal("cart and checkout must read the pages' own assigned native blocks")
	}
	src.Live = true
	if _, err := (Target{}).Compile(src); err == nil {
		t.Fatal("WooCommerce has no verified home-CMS live runtime yet")
	}
}
