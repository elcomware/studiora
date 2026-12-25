package wordpress

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
	"studiora/internal/ports"
)

const (
	headerOverlayClass = "studiora-header-overlay"
	sidebarFullClass   = "sidebar-full"
)

type videoRegion struct {
	class, block, source string
}

type themeVideos struct {
	body    string
	regions []videoRegion
}

func (v themeVideos) any() bool { return v.body != "" || len(v.regions) > 0 }

func backgroundVideoBlock(node design.NodeType) string {
	switch node {
	case design.NodeGroup, design.NodeSlideshow, design.NodeSlide:
		return "core/group"
	case design.NodeColumns:
		return "core/columns"
	case design.NodeColumn:
		return "core/column"
	case design.NodeTable:
		return "core/table"
	case design.NodeArea:
		return "core/template-part"
	}
	return ""
}

func backgroundVideoSource(value string, assetSize func(string) (int64, bool)) (source, problem string) {
	if !strings.HasPrefix(value, design.AssetPrefix) {
		return value, ""
	}
	name, problem := availableThemeAsset(value, assetSize)
	if problem != "" {
		return "", problem
	}
	return design.AssetPrefix + name, ""
}

func collectThemeVideos(src ports.Source) themeVideos {
	body, _ := backgroundVideoSource(src.Design.Tokens.Body["backgroundVideo"], src.AssetSize)
	out := themeVideos{body: body}
	for _, styled := range stylecss.Collect(src.Design) {
		if choosesBackground(styled.Node) {
			continue // studiora-background.php draws it
		}
		block := backgroundVideoBlock(styled.Node.Type)
		source, _ := backgroundVideoSource(styled.Node.Prop("backgroundVideo"), src.AssetSize)
		if block != "" && source != "" {
			out.regions = append(out.regions, videoRegion{class: styled.Class, block: block, source: source})
		}
	}
	return out
}

// phpQuote quotes data as a PHP single-quoted literal.
func phpQuote(value string) string {
	return "'" + strings.NewReplacer(`\`, `\\`, "'", `\'`).Replace(value) + "'"
}

// writeHooks decorates already rendered core blocks so the editor keeps
// its normal block tree. The track sees only authored slides and the table's
// caption stays last.
func (v themeVideos) writeHooks(b *strings.Builder) {
	if !v.any() {
		return
	}
	const srcMarker = "STUDIORA-VIDEO-SOURCE"
	before, after, _ := strings.Cut(stylecss.BackgroundVideoMarkup(srcMarker), srcMarker)
	markup := phpQuote(before) + " . esc_url( $src ) . " + phpQuote(after)
	if v.body != "" {
		fmt.Fprintf(b, `add_filter( 'body_class', function ( $classes ) {
	$classes[] = '%s';
	return $classes;
} );
add_action( 'wp_body_open', function () {
	$src = %s;
	echo %s;
} );
`, stylecss.BackgroundVideoHost, videoURL(v.body), markup)
	}
	if len(v.regions) == 0 {
		return
	}
	b.WriteString("add_filter( 'render_block', function ( $content, $block ) {\n\tstatic $regions = array(\n")
	for _, region := range v.regions {
		fmt.Fprintf(b, "\t\t'%s' => array( '%s', %s ),\n", region.class, region.block, phpQuote(region.source))
	}
	fmt.Fprintf(b, `	);
	$class_name = $block['attrs']['className'] ?? '';
	if ( ! is_string( $class_name ) || '' === $class_name ) {
		return $content;
	}
	$source = '';
	foreach ( explode( ' ', $class_name ) as $class ) {
		if ( isset( $regions[$class] ) && $regions[$class][0] === $block['blockName'] ) {
			$source = $regions[$class][1];
			break;
		}
	}
	if ( '' === $source ) {
		return $content;
	}
	$html = new WP_HTML_Tag_Processor( $content );
	if ( ! $html->next_tag() || ! $html->has_class( $class ) ) {
		return $content;
	}
	$tag = strtolower( $html->get_tag() );
	$html->add_class( '%s' );
	$updated = $html->get_updated_html();
	if ( ! preg_match( '~</' . $tag . '>\s*\z~i', $updated, $match, PREG_OFFSET_CAPTURE ) ) {
		return $content;
	}
	$offset = $match[0][1];
	if ( 'core/table' === $block['blockName'] ) {
		$end_table = strripos( substr( $updated, 0, $offset ), '</table>' );
		if ( false === $end_table ) {
			return $content;
		}
		$offset = $end_table + strlen( '</table>' );
	}
	$src = 0 === strpos( $source, 'assets/' ) ? get_theme_file_uri( $source ) : $source;
	return substr_replace( $updated, %s, $offset, 0 );
}, 10, 2 );
`, stylecss.BackgroundVideoHost, markup)
}

func videoURL(source string) string {
	quoted := phpQuote(source)
	if strings.HasPrefix(source, design.AssetPrefix) {
		return "get_theme_file_uri( " + quoted + " )"
	}
	return quoted
}

func depthLayoutCSS(d *design.Document) string {
	var b strings.Builder
	for _, part := range d.Parts {
		if part.Overlay {
			b.WriteString(`:root .studiora-header-overlay { height: 0; min-height: 0; z-index: 10; }
:root .studiora-header-overlay:not(.is-position-sticky) { position: relative; }
:root .studiora-header-overlay > .wp-block-template-part { position: absolute; inset-block-start: 0; inset-inline: 0; margin-block: 0; }
:root .studiora-header-overlay + * { margin-block-start: 0; }
`)
			break
		}
	}
	for _, tpl := range d.Templates {
		if tpl.Sidebar != nil {
			b.WriteString(`:root .wp-block-columns.with-sidebar > .wp-block-column:last-child { display: flex; flex-direction: column; }
:root .wp-block-columns.with-sidebar > .wp-block-column:last-child > .sidebar { flex: 1 0 auto; }
`)
			break
		}
	}
	for _, tpl := range d.Templates {
		if tpl.Sidebar != nil && tpl.Sidebar.Height == "full" {
			b.WriteString(":root .with-sidebar .sidebar-full { min-height: 100vh; min-height: 100dvh; }\n")
			break
		}
	}
	return b.String()
}
