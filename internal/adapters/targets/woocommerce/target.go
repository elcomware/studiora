// Package woocommerce adds store templates to the existing WordPress
// target. Products and checkout remain the live CMS's responsibility.
package woocommerce

import (
	"encoding/json"
	"fmt"
	"html"
	"path"
	"regexp"
	"slices"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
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
	capabilities := (wordpress.Target{}).Info().Capabilities
	for i := range capabilities {
		if capabilities[i].Feature == "site.storefront" {
			capabilities[i] = ports.Capability{Feature: "site.storefront", Support: ports.CapabilityNative}
		}
	}
	return ports.TargetInfo{
		ID: ID, Name: "WooCommerce", Status: ports.TargetAvailable, ExportOnly: true,
		Capabilities: capabilities,
		Description:  "The WordPress export plus shop, product, cart and checkout layouts. Products, orders and shop settings stay in WooCommerce.",
		Kinds:        []project.Kind{project.KindSite, project.KindTheme},
	}
}

func (Target) Compatibility(src ports.Source) []design.Issue {
	out := slices.DeleteFunc((wordpress.Target{}).Compatibility(src), func(i design.Issue) bool { return i.Path == "site.storefront" })
	return append(out, design.Issue{Path: "target:woocommerce",
		Message: "Install WooCommerce and configure its shop, cart and checkout pages. Products, orders and store settings are not exported."})
}

func (Target) ImageExportWidths() []int { return (wordpress.Target{}).ImageExportWidths() }

func (Target) InlineMediaNames(src ports.Source) []string {
	return (wordpress.Target{}).InlineMediaNames(src)
}

func (Target) CompileMediaNames(src ports.Source) []string {
	return (wordpress.Target{}).CompileMediaNames(src)
}

func (Target) Compile(src ports.Source) ([]export.Bundle, error) {
	if src.Live || src.Kind != project.KindSite && src.Kind != project.KindTheme {
		return nil, fmt.Errorf("woocommerce: only theme and site exports are supported")
	}
	bundles, err := (wordpress.Target{OmitCollectionPreflight: true}).Compile(src)
	if err != nil {
		return nil, err
	}
	theme := bundles[0]
	var layouts design.StorefrontLayouts
	if src.Design.Site != nil && src.Design.Site.Storefront != nil {
		layouts = *src.Design.Site.Storefront
	}
	const pageContent = "<!-- wp:post-title {\"level\":1} /-->\n<!-- wp:post-content /-->"
	for _, view := range []struct {
		file, layout, markup string
		preserveContent      bool
	}{
		{"archive-product", layouts.Catalog, catalog, false},
		{"single-product", layouts.Product, productContent(layouts.ProductFields), false},
		{"page-cart", layouts.Cart, pageContent, true},
		{"page-checkout", layouts.Checkout, pageContent, true},
	} {
		markup := storeShell(src.Design, view.markup)
		if view.layout != "" {
			markup = string(theme.Files[path.Join(theme.Root, "templates", view.layout+".html")])
			if !view.preserveContent {
				markup, err = replaceContentSlot(markup, view.markup)
				if err != nil {
					return nil, fmt.Errorf("woocommerce: %s: %w", view.layout, err)
				}
			}
		}
		theme.Files[path.Join(theme.Root, "templates", view.file+".html")] = []byte(markup)
	}
	return bundles, nil
}

// Matches the single-line void core block emitted by the WordPress
// compiler for a fulfilled design content slot.
var contentSlot = regexp.MustCompile(`<!-- wp:post-content( \{[^\r\n]*?\})? /-->`)

func replaceContentSlot(template, body string) (string, error) {
	matches := contentSlot.FindAllStringSubmatchIndex(template, 2)
	if len(matches) != 1 {
		return "", fmt.Errorf("expected one compiled content slot")
	}
	indices := matches[0]
	attrs := map[string]any{}
	if indices[2] != -1 {
		if err := json.Unmarshal([]byte(strings.TrimSpace(template[indices[2]:indices[3]])), &attrs); err != nil {
			return "", fmt.Errorf("read content slot: %w", err)
		}
	}
	class, _ := attrs["className"].(string)
	wrapper := "wp-block-group"
	if class != "" {
		wrapper += " " + class
	}
	id := ""
	if anchor, _ := attrs["anchor"].(string); anchor != "" {
		id = ` id="` + html.EscapeString(anchor) + `"`
	}
	encoded, err := json.Marshal(attrs)
	if err != nil {
		return "", err
	}
	return template[:indices[0]] + "<!-- wp:group " + string(encoded) + " -->\n<div class=\"" +
		html.EscapeString(wrapper) + "\"" + id + ">\n" + body + "\n</div>\n<!-- /wp:group -->" + template[indices[1]:], nil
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
	strip := func(area design.PartArea, class string) {
		// The default shop shell uses the site's index as its layout reference.
		// An unreferenced part is a saved but hidden strip.
		tpl, _ := doc.Template("index")
		for _, node := range tpl.Nodes {
			if node.Type != design.NodePart {
				continue
			}
			candidate, ok := doc.Part(node.Prop("ref"))
			if !ok || candidate.Area != area {
				continue
			}
			attrs, _ := json.Marshal(map[string]string{
				"slug": candidate.ID, "area": "uncategorized", "className": class,
			})
			fmt.Fprintf(&b, "<!-- wp:template-part %s /-->\n", attrs)
			return
		}
	}
	strip(design.AreaBeforeHeader, stylecss.BeforeHeaderClass)
	part(design.AreaHeader)
	b.WriteString(`<!-- wp:group {"tagName":"main","layout":{"type":"constrained"}} -->` + "\n")
	b.WriteString("<main class=\"wp-block-group\">\n" + inner + "\n</main>\n<!-- /wp:group -->\n")
	part(design.AreaFooter)
	strip(design.AreaAfterFooter, stylecss.AfterFooterClass)
	return b.String()
}
