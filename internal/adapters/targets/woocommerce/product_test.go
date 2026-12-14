package woocommerce

import (
	"strings"
	"testing"

	"studiora/internal/domain/design"
)

func TestProductContentUsesAuthoredOrderAndRuntimeValues(t *testing.T) {
	raw := productContent([]design.ProductField{
		design.ProductGallery, design.ProductTitle, design.ProductPrice, design.ProductPurchase, design.ProductSummary,
	})
	position := -1
	for _, marker := range []string{"store-notices", "product-image-gallery", "post-title", "product-price", "add-to-cart-form", "post-excerpt"} {
		next := strings.Index(raw, marker)
		if next <= position {
			t.Fatalf("%s absent or out of order: %s", marker, raw)
		}
		position = next
	}
	if strings.Contains(raw, "legacy-template") || !strings.Contains(productContent(nil), "legacy-template") {
		t.Fatal("explicit native fields or default fallback were lost")
	}
}
