package wordpress

import (
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

// menuActive names the Navigation block's markup. Core draws each submenu
// arrow in a button beside the link, or inside the label when it opens by click.
var menuActive = stylecss.MenuActiveSelectors{
	Item: ".wp-block-navigation-item:not(" + stylecss.MegaSectionItems + ")",
	Active: []string{
		`:has(> [aria-current])`,
		`:has(> .wp-block-navigation__submenu-container [aria-current])`,
		// An open overlay shows every submenu, and core marks one as expanded.
		`:has(> [aria-expanded="true"]):not(.is-menu-open *)`,
		".has-child:hover",
	},
	Label: []string{".wp-block-navigation-item__content"},
	Arrow: []string{".wp-block-navigation__submenu-icon"},
}

// menuActivePHP is the filter with the pages that another page stands for.
func menuActivePHP(d *design.Document) string {
	w := blockWriter{doc: d}
	owners := ""
	for _, p := range d.Pages {
		owner := p.BelongsTo
		if primary, ok := d.Page(p.TranslationOf); owner == "" && ok {
			owner = primary.BelongsTo
		}
		if owner != "" {
			// Slugs are validated, so they need no escaping here.
			owners += "\n\t\t'" + w.pageURL(p.ID) + "' => '" + w.pageURL(owner) + "',"
		}
	}
	if owners != "" {
		owners += "\n\t"
	}
	return strings.Replace(menuActiveFilter, "%OWNERS%", owners, 1)
}

// menuActiveFilter marks the current page in menus. The Navigation block does it
// only for links that carry a post ID, which a theme cannot know in advance.
const menuActiveFilter = `function studiora_mark_current_menu_item( $html, $block ) {
	$url = $block['attrs']['url'] ?? '';
	if ( '' === $url || str_contains( $url, '#' ) || str_contains( $block['attrs']['className'] ?? '', '` + menuElsewhereClass + `' ) || ! ( is_front_page() || is_singular() ) ) {
		return $html;
	}
	$path = static fn( $address ) => trailingslashit( (string) wp_parse_url( $address, PHP_URL_PATH ) );
	$here = is_front_page() ? home_url( '/' ) : get_permalink( get_queried_object_id() );
	$host = wp_parse_url( $url, PHP_URL_HOST );
	if ( $host && wp_parse_url( home_url(), PHP_URL_HOST ) !== $host ) {
		return $html;
	}
	// Pages outside the menu, and the page whose item stands for each.
	$owners = array(%OWNERS%);
	if ( $path( $url ) === $path( $here ) ) {
		$current = 'page';
	} elseif ( ( $owners[ $path( $here ) ] ?? '' ) === $path( $url ) ) {
		$current = 'true';
	} else {
		return $html;
	}
	$tags = new WP_HTML_Tag_Processor( $html );
	// The item, then its own link: a click-to-open item has a button instead.
	if ( $tags->next_tag() && $tags->next_tag() && 'A' === $tags->get_tag() ) {
		$tags->set_attribute( 'aria-current', $current );
	}
	return $tags->get_updated_html();
}
add_filter( 'render_block_core/navigation-link', 'studiora_mark_current_menu_item', 10, 2 );
add_filter( 'render_block_core/navigation-submenu', 'studiora_mark_current_menu_item', 10, 2 );
`
