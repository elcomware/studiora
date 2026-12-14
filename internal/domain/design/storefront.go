package design

import "fmt"

// StorefrontLayouts names the existing design templates used for store
// views. An empty reference leaves the target's native layout in place.
// Store content, payment and order settings belong to the target CMS.
type StorefrontLayouts struct {
	Catalog       string         `json:"catalog,omitempty"`
	Product       string         `json:"product,omitempty"`
	Cart          string         `json:"cart,omitempty"`
	Checkout      string         `json:"checkout,omitempty"`
	ProductFields []ProductField `json:"productFields,omitempty"`
}

func (s *StorefrontLayouts) HasAssignments() bool {
	return s != nil && (s.Catalog != "" || s.Product != "" || s.Cart != "" || s.Checkout != "" || len(s.ProductFields) > 0)
}

// ProductField selects a native dynamic value instead of storing product data
// in the project. A zero-length sequence leaves WooCommerce's renderer intact.
type ProductField string

const (
	ProductTitle    ProductField = "title"
	ProductGallery  ProductField = "gallery"
	ProductPrice    ProductField = "price"
	ProductSummary  ProductField = "summary"
	ProductRating   ProductField = "rating"
	ProductSKU      ProductField = "sku"
	ProductPurchase ProductField = "purchase"
	ProductDetails  ProductField = "details"
)

func (f ProductField) valid() bool {
	switch f {
	case ProductTitle, ProductGallery, ProductPrice, ProductSummary, ProductRating, ProductSKU, ProductPurchase, ProductDetails:
		return true
	}
	return false
}

func (v *validator) storefront(s *StorefrontLayouts) {
	if !s.HasAssignments() {
		return
	}
	seen := map[ProductField]bool{}
	for i, field := range s.ProductFields {
		at := fmt.Sprintf("site.storefront.productFields[%d]", i)
		if !field.valid() {
			v.add(at, "unknown product field %q", field)
		}
		if seen[field] {
			v.add(at, "product field %q is repeated", field)
		}
		seen[field] = true
	}
	for _, ref := range []struct{ role, template string }{
		{"catalog", s.Catalog}, {"product", s.Product}, {"cart", s.Cart}, {"checkout", s.Checkout},
	} {
		if ref.template == "" {
			continue
		}
		at := "site.storefront." + ref.role
		tpl, ok := v.doc.Template(ref.template)
		if !ok {
			v.add(at, "unknown template %q", ref.template)
		} else if countType(tpl.Nodes, NodeContent) != 1 {
			v.add(at, "needs a content slot in template %q", ref.template)
		}
	}
}
