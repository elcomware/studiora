package woocommerce

import (
	"strings"

	"studiora/internal/domain/design"
)

// These blocks read the current WooCommerce product; the export carries
// no product prices, availability, variants or cart handling.
var productBlocks = map[design.ProductField]string{
	design.ProductTitle:    `<!-- wp:post-title {"level":1,"__woocommerceNamespace":"woocommerce/product-title"} /-->`,
	design.ProductGallery:  "<!-- wp:woocommerce/product-image-gallery /-->",
	design.ProductPrice:    "<!-- wp:woocommerce/product-price /-->",
	design.ProductSummary:  `<!-- wp:post-excerpt {"__woocommerceNamespace":"woocommerce/product-summary","excerptLength":100} /-->`,
	design.ProductRating:   "<!-- wp:woocommerce/product-rating /-->",
	design.ProductSKU:      "<!-- wp:woocommerce/product-sku /-->",
	design.ProductPurchase: "<!-- wp:woocommerce/add-to-cart-form /-->",
	design.ProductDetails:  "<!-- wp:woocommerce/product-details /-->",
}

func productContent(fields []design.ProductField) string {
	if len(fields) == 0 {
		return `<!-- wp:woocommerce/legacy-template {"template":"single-product"} /-->`
	}
	var b strings.Builder
	b.WriteString("<!-- wp:woocommerce/store-notices /-->")
	for _, field := range fields {
		b.WriteByte('\n')
		b.WriteString(productBlocks[field])
	}
	return b.String()
}
