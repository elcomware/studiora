package wordpress

import (
	"fmt"
	"strings"

	"studiora/internal/domain/design"
	"studiora/internal/domain/project"
	"studiora/internal/ports"
)

const anchorClassPrefix = "studiora-anchor-"

// blockAnchor gives a saved core block both its editor attribute and the
// ID its serializer expects on the opening element.
func blockAnchor(anchor string, attrs map[string]any) string {
	if anchor == "" {
		return ""
	}
	attrs["anchor"] = anchor
	return anchorID(anchor)
}

func anchorID(anchor string) string {
	if anchor == "" {
		return ""
	}
	return ` id="` + esc(anchor) + `"`
}

func dynamicAnchorBlock(node design.NodeType) string {
	switch node {
	case design.NodeSiteTitle:
		return "core/site-title"
	case design.NodeMenu:
		return "core/navigation"
	case design.NodeSocialLink:
		return "core/social-link"
	case design.NodePart, design.NodeArea:
		return "core/template-part"
	case design.NodeContent:
		return "core/post-content"
	case design.NodePageTitle:
		return "core/post-title"
	default:
		if block := postBlock(node); block != "" {
			return "core/" + block
		}
		return ""
	}
}

func dynamicAnchor(n design.Node, attrs map[string]any) {
	if anchor := n.Prop("anchor"); anchor != "" {
		// Template parts have no native anchor support. For the other
		// blocks, keep the native editor field alongside the fallback.
		if dynamicAnchorBlock(n.Type) != "core/template-part" {
			attrs["anchor"] = anchor
		}
		class, _ := attrs["className"].(string)
		attrs["className"] = strings.TrimSpace(join(class, anchorClassPrefix+anchor))
	}
}

func usesDynamicAnchors(d *design.Document) bool {
	var found bool
	visit := func(_ string, n design.Node) {
		found = found || n.Prop("anchor") != "" && dynamicAnchorBlock(n.Type) != ""
	}
	for _, part := range d.Parts {
		walkAnchorNodes("", part.Nodes, visit)
	}
	for _, tpl := range d.Templates {
		walkAnchorNodes("", tpl.Nodes, visit)
	}
	for _, page := range d.Pages {
		walkAnchorNodes("", page.Nodes, visit)
	}
	return found
}

// writeAnchorHook covers template parts and the theme's supported core
// versions before server-side anchor support. Native IDs take precedence.
func writeAnchorHook(b *strings.Builder) {
	fmt.Fprintf(b, `add_filter( 'render_block', function ( $content, $block ) {
	static $blocks = array(
		'core/site-title', 'core/navigation', 'core/social-link', 'core/template-part',
		'core/post-content', 'core/post-title', 'core/query-title', 'core/post-date', 'core/post-author',
		'core/post-terms', 'core/post-excerpt', 'core/post-featured-image', 'core/read-more', 'core/query-pagination'
	);
	$class_name = $block['attrs']['className'] ?? '';
	if ( ! is_string( $class_name ) || ! in_array( $block['blockName'] ?? '', $blocks, true ) ) {
		return $content;
	}
	foreach ( preg_split( '/\s+/', $class_name, -1, PREG_SPLIT_NO_EMPTY ) as $class ) {
		if ( 0 !== strpos( $class, '%[1]s' ) ) {
			continue;
		}
		$anchor = substr( $class, strlen( '%[1]s' ) );
		if ( ! preg_match( '/\A[a-z][a-z0-9-]{0,59}\z/', $anchor ) ) {
			continue;
		}
		$html = new WP_HTML_Tag_Processor( $content );
		if ( $html->next_tag() && $html->has_class( $class ) && null === $html->get_attribute( 'id' ) ) {
			$html->set_attribute( 'id', $anchor );
			return $html->get_updated_html();
		}
		break;
	}
	return $content;
}, 10, 2 );
`, anchorClassPrefix)
}

func walkAnchorNodes(base string, nodes []design.Node, visit func(string, design.Node)) {
	for i, node := range nodes {
		at := fmt.Sprintf("%s/%d", base, i)
		visit(at, node)
		walkAnchorNodes(at, node.Children, visit)
	}
}

// anchorCollisions detects authored IDs that become duplicates only when
// a live page renders its template, parts, and content together.
func anchorCollisions(src ports.Source) []design.Issue {
	if src.Kind != project.KindSite {
		return nil
	}
	d := src.Design
	var issues []design.Issue
	for _, page := range d.Pages {
		if page.Status != design.PagePublished {
			continue
		}
		tpl := d.TemplateFor(page)
		owners := map[string]string{}
		record := func(at string, n design.Node) {
			anchor := n.Prop("anchor")
			if anchor == "" || n.Type == design.NodeTableRow || n.Type == design.NodeTableCell {
				return
			}
			if first, exists := owners[anchor]; exists {
				issues = append(issues, design.Issue{Path: at, Message: fmt.Sprintf(
					"The anchor %q also appears at %s on page %q. Links to this fragment reach its first occurrence.", anchor, first, page.Slug)})
				return
			}
			owners[anchor] = at
		}
		walkPart := func(id string) {
			if part, ok := d.Part(id); ok {
				walkAnchorNodes("part:"+id, part.Nodes, record)
			}
		}
		walkAnchorNodes("template:"+tpl.ID, tpl.Nodes, func(at string, n design.Node) {
			record(at, n)
			switch n.Type {
			case design.NodePart:
				walkPart(n.Prop("ref"))
			case design.NodeContent:
				walkAnchorNodes("page:"+page.ID, page.Nodes, record)
				if tpl.Sidebar != nil {
					walkPart(tpl.Sidebar.Part)
				}
			}
		})
	}
	return issues
}
