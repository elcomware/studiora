// Package woocommerce adds store templates to the existing WordPress
// target. Products and checkout remain the live CMS's responsibility.
package woocommerce

import (
	"encoding/json"
	"fmt"
	"path"
	"strings"

	"studiora/internal/adapters/targets/wordpress"
	"studiora/internal/domain/design"
	"studiora/internal/domain/export"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const ID = "woocommerce"

type Target struct{}

var _ ports.Target = Target{}

func (Target) Info() ports.TargetInfo {
	return ports.TargetInfo{
		ID: ID, Name: "WooCommerce", Status: ports.TargetAvailable,
		Description: "WordPress block theme with native WooCommerce storefront templates.",
		Kinds:       []project.Kind{project.KindSite, project.KindTheme},
	}
}

func (Target) Compatibility(src ports.Source) []design.Issue {
	out := (wordpress.Target{}).Compatibility(src)
	return append(out, design.Issue{Path: "target:woocommerce",
		Message: "Install WooCommerce and configure its shop, cart and checkout pages. Products, orders and store settings are not exported."})
}

func (Target) Compile(src ports.Source) ([]export.Bundle, error) {
	if src.Live || src.Kind != project.KindSite && src.Kind != project.KindTheme {
		return nil, fmt.Errorf("woocommerce: only theme and site exports are supported")
	}
	bundles, err := (wordpress.Target{}).Compile(src)
	if err != nil {
		return nil, err
	}
	theme := bundles[0]
	add := func(file, inner string) {
		theme.Files[path.Join(theme.Root, "templates", file+".html")] = []byte(storeShell(src.Design, inner))
	}
	add("archive-product", catalog)
	// Use WooCommerce's maintained product renderer for the baseline.
	// Editable product-specific nodes are a separate step in this milestone.
	add("single-product", `<!-- wp:woocommerce/legacy-template {"template":"single-product"} /-->`)
	add("page-cart", `<!-- wp:post-title {"level":1} /-->`+"\n<!-- wp:post-content /-->")
	add("page-checkout", `<!-- wp:post-title {"level":1} /-->`+"\n<!-- wp:post-content /-->")
	return bundles, nil
}

const catalog = `<!-- wp:query-title {"type":"archive","showPrefix":false,"level":1} /-->
<!-- wp:woocommerce/product-collection {"collection":"woocommerce/product-collection/product-catalog","query":{"inherit":true,"postType":"product","isProductCollectionBlock":true},"displayLayout":{"type":"flex","columns":3,"shrinkColumns":true}} -->
<div class="wp-block-woocommerce-product-collection">
<!-- wp:woocommerce/product-template -->
<!-- wp:woocommerce/product-image /-->
<!-- wp:post-title {"isLink":true,"level":2,"__woocommerceNamespace":"woocommerce/product-title"} /-->
<!-- wp:woocommerce/product-price /-->
<!-- wp:woocommerce/product-button /-->
<!-- /wp:woocommerce/product-template -->
<!-- wp:query-pagination {"layout":{"type":"flex","justifyContent":"center"}} -->
<!-- wp:query-pagination-previous /-->
<!-- wp:query-pagination-numbers /-->
<!-- wp:query-pagination-next /-->
<!-- /wp:query-pagination -->
<!-- wp:woocommerce/product-collection-no-results -->
<!-- wp:paragraph -->
<p>No products were found.</p>
<!-- /wp:paragraph -->
<!-- /wp:woocommerce/product-collection-no-results -->
</div>
<!-- /wp:woocommerce/product-collection -->`

func storeShell(doc *design.Document, inner string) string {
	var b strings.Builder
	part := func(area design.PartArea) {
		for _, candidate := range doc.Parts {
			if candidate.Area != area {
				continue
			}
			attrs, _ := json.Marshal(map[string]string{
				"slug": candidate.ID, "tagName": string(area), "area": string(area),
			})
			fmt.Fprintf(&b, "<!-- wp:template-part %s /-->\n", attrs)
			return
		}
	}
	part(design.AreaHeader)
	b.WriteString(`<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->` + "\n")
	b.WriteString("<main class=\"wp-block-group\">\n" + inner + "\n</main>\n<!-- /wp:group -->\n")
	part(design.AreaFooter)
	return b.String()
}
