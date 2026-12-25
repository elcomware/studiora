package wordpress

import "studiora/internal/adapters/targets/stylecss"

// menuActive names the Navigation block's markup. Core draws each submenu
// arrow in a button beside the link, or inside the label when it opens by click.
var menuActive = stylecss.MenuActiveSelectors{
	Item: ".wp-block-navigation-item",
	Active: []string{
		`:has(> [aria-current="page"])`,
		`:has(> .wp-block-navigation__submenu-container [aria-current="page"])`,
		`:has(> [aria-expanded="true"])`,
		".has-child:hover",
	},
	Label: []string{".wp-block-navigation-item__content"},
	Arrow: []string{".wp-block-navigation__submenu-icon"},
}

// menuActivePHP marks the current page in menus. The Navigation block does it
// only for links that carry a post ID, which a theme cannot know in advance.
const menuActivePHP = `function studiora_mark_current_menu_item( $html, $block ) {
	$url = $block['attrs']['url'] ?? '';
	if ( '' === $url || str_contains( $url, '#' ) || ! ( is_front_page() || is_singular() ) ) {
		return $html;
	}
	$path = static fn( $address ) => trailingslashit( (string) wp_parse_url( $address, PHP_URL_PATH ) );
	$here = is_front_page() ? home_url( '/' ) : get_permalink( get_queried_object_id() );
	$host = wp_parse_url( $url, PHP_URL_HOST );
	if ( ( $host && wp_parse_url( home_url(), PHP_URL_HOST ) !== $host ) || $path( $url ) !== $path( $here ) ) {
		return $html;
	}
	$tags = new WP_HTML_Tag_Processor( $html );
	// The item, then its own link: a click-to-open item has a button instead.
	if ( $tags->next_tag() && $tags->next_tag() && 'A' === $tags->get_tag() ) {
		$tags->set_attribute( 'aria-current', 'page' );
	}
	return $tags->get_updated_html();
}
add_filter( 'render_block_core/navigation-link', 'studiora_mark_current_menu_item', 10, 2 );
add_filter( 'render_block_core/navigation-submenu', 'studiora_mark_current_menu_item', 10, 2 );
`
