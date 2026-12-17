package wordpress

// phoneColumnsPHP adds only visitor semantics. The saved native core Columns
// block remains valid and retains ordinary mobile stacking outside the theme.
const phoneColumnsPHP = `
add_filter( 'render_block_core/columns', static function ( $content, $block ) {
	if ( is_admin() || ! class_exists( 'WP_HTML_Tag_Processor' )
		|| count( $block['innerBlocks'] ?? array() ) < 2
		|| false === ( $block['attrs']['isStackedOnMobile'] ?? true ) ) {
		return $content;
	}
	$tag = new WP_HTML_Tag_Processor( $content );
	if ( ! $tag->next_tag( 'DIV' ) || ! $tag->has_class( 'wp-block-columns' )
		|| ! $tag->has_class( 'studiora-columns-scroll' ) ) {
		return $content;
	}
	$tag->set_attribute( 'tabindex', '0' );
	$tag->set_attribute( 'role', 'region' );
	$tag->set_attribute( 'aria-label', preg_match( '/^fr(?:[-_]|$)/i', get_bloginfo( 'language' ) )
		? 'Colonnes défilantes' : 'Scrollable columns' );
	return $tag->get_updated_html();
}, 10, 2 );
`
