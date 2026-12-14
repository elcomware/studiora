package design

// StorefrontLayouts names the existing design templates used for store
// views. An empty reference leaves the target's native layout in place.
// Store content, payment and order settings belong to the target CMS.
type StorefrontLayouts struct {
	Catalog  string `json:"catalog,omitempty"`
	Product  string `json:"product,omitempty"`
	Cart     string `json:"cart,omitempty"`
	Checkout string `json:"checkout,omitempty"`
}

func (s *StorefrontLayouts) HasAssignments() bool {
	return s != nil && (s.Catalog != "" || s.Product != "" || s.Cart != "" || s.Checkout != "")
}

func (v *validator) storefront(s *StorefrontLayouts) {
	if !s.HasAssignments() {
		return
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
