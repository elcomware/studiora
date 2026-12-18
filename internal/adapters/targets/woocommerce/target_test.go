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

func TestStorefrontUsesChosenLayoutsAndPreservesNativeCheckoutContent(t *testing.T) {
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var doc design.Document
	if err := json.Unmarshal(raw, &doc); err != nil {
		t.Fatal(err)
	}
	doc.Templates = append(doc.Templates, design.Template{
		ID: "my-store-layout", Name: "My store layout",
		Nodes: []design.Node{
			{Type: design.NodeHeading, Props: map[string]string{"text": "Made by the store owner", "level": "2"}},
			{Type: design.NodeContent, Props: map[string]string{"padding": "12px"}},
		},
	})
	doc.Site = &design.Site{Storefront: &design.StorefrontLayouts{Catalog: "my-store-layout", Checkout: "my-store-layout"}}
	src := ports.Source{Kind: project.KindTheme, Design: &doc, Name: "Store", Slug: "store"}
	bundles, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	files := bundles[0].Files
	catalog := string(files["store/templates/archive-product.html"])
	checkout := string(files["store/templates/page-checkout.html"])
	if !strings.Contains(catalog, "Made by the store owner") || !strings.Contains(catalog, "wp:woocommerce/product-collection") ||
		strings.Contains(catalog, "wp:post-content") ||
		!strings.Contains(catalog, "wp-block-group ") {
		t.Fatalf("did not insert native catalog inside authored layout: %s", catalog)
	}
	if !strings.Contains(checkout, "Made by the store owner") || !strings.Contains(checkout, "wp:post-content") ||
		strings.Contains(checkout, "wp:woocommerce/checkout") {
		t.Fatalf("checkout bypassed its assigned CMS page: %s", checkout)
	}
	for _, issue := range (Target{}).Compatibility(src) {
		if issue.Path == "site.storefront" {
			t.Fatal("WooCommerce reported its supported layouts as unavailable")
		}
	}
}

func TestCollectionPreflightIsOmittedFromWooCommerce(t *testing.T) {
	raw, err := starters.Designs.ReadFile("designs/simple.json")
	if err != nil {
		t.Fatal(err)
	}
	var d design.Document
	if err := json.Unmarshal(raw, &d); err != nil {
		t.Fatal(err)
	}
	d.Site = &design.Site{Language: "en", Locales: []design.ContentLocale{{Tag: "fr", Label: "Français"}}}
	d.Pages = append(d.Pages,
		design.Page{ID: "fr-list", Slug: "ressources", Title: "Ressources", Language: "fr", Status: design.PagePublished,
			Nodes: []design.Node{{Type: design.NodePublishedPageList, Props: map[string]string{"pageListLimit": "4"}}}},
		design.Page{ID: "fr-guide", Slug: "guide", Title: "Le guide", Language: "fr", Status: design.PagePublished})
	d = d.ForWrite()
	src := ports.Source{ProjectID: "woo-collection-test", Kind: project.KindSite, Slug: "store", Name: "Store", Design: &d}
	wp, err := (wordpress.Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	woo, err := (Target{}).Compile(src)
	if err != nil {
		t.Fatal(err)
	}
	root := "store-content/"
	if len(wp[1].Files[root+"published-page-preflight.json"]) == 0 {
		t.Fatal("positive control: WordPress did not produce a report")
	}
	if len(woo[1].Files[root+"published-page-preflight.json"]) != 0 ||
		len(woo[1].Files[root+"preview-published-pages.php"]) != 0 ||
		bytes.Contains(woo[1].Files[root+"README.md"], []byte("preview-published-pages.php")) {
		t.Fatal("WooCommerce acquired an unverified WordPress report")
	}
	for _, filename := range []string{"content.xml", "page-languages.json", "assign-page-languages.php"} {
		if !bytes.Equal(woo[1].Files[root+filename], wp[1].Files[root+filename]) {
			t.Fatalf("WooCommerce unexpectedly changed the shared %s", filename)
		}
	}
}
