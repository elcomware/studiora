package wordpress

import (
	"fmt"
	"strings"

	"studiora/internal/adapters/targets/stylecss"
	"studiora/internal/domain/design"
)

const breadcrumbsClass = "studiora-breadcrumbs"

func (w *blockWriter) breadcrumbs(n design.Node) {
	classes := join(breadcrumbsClass, stylecss.Class(n))
	w.open("html", nil)
	w.raw(fmt.Sprintf(`<nav class="%s"%s data-studiora-breadcrumb-home="%s" data-studiora-breadcrumb-separator="%s"></nav>`,
		classes, anchorID(n.Prop("anchor")), esc(n.Prop("home")), esc(n.Prop("separator"))))
	w.close("html")
}

const breadcrumbsCSS = `:root .studiora-breadcrumbs ol { display: flex; flex-wrap: wrap; list-style: none; margin: 0; padding: 0; }
:root .studiora-breadcrumb-separator { margin-inline: .5em; }
`

// The main queried object stays the page or archive even if this part is
// rendered inside a secondary loop. Keep all labels, separators and URLs
// escaped when turning the compiled marker into navigation.
func writeBreadcrumbsHook(b *strings.Builder) {
	b.WriteString(`add_filter( 'render_block_core/html', function ( $content ) {
	if ( ! preg_match( '~\A\s*<nav\b[^>]*>\s*</nav>\s*\z~i', $content ) ) {
		return $content;
	}
	$html = new WP_HTML_Tag_Processor( $content );
	if ( ! $html->next_tag( 'NAV' ) || ! $html->has_class( 'studiora-breadcrumbs' ) ||
		null === $html->get_attribute( 'data-studiora-breadcrumb-home' ) ) {
		return $content;
	}
	$home = $html->get_attribute( 'data-studiora-breadcrumb-home' ) ?: __( 'Home' );
	$separator = $html->get_attribute( 'data-studiora-breadcrumb-separator' ) ?: '›';
	$classes = $html->get_attribute( 'class' );
	$id = $html->get_attribute( 'id' );
	$crumbs = array();
	$current = $home;
	if ( ! is_front_page() ) {
		$crumbs[] = array( $home, home_url( '/' ) );
		$object = get_queried_object();
		$term_trail = static function ( $term, $include_term ) use ( &$crumbs ) {
			$ancestors = array_reverse( get_ancestors( $term->term_id, $term->taxonomy, 'taxonomy' ) );
			if ( $include_term ) {
				$ancestors[] = $term->term_id;
			}
			foreach ( $ancestors as $term_id ) {
				$ancestor = get_term( $term_id, $term->taxonomy );
				if ( ! ( $ancestor instanceof WP_Term ) ) {
					continue;
				}
				$link = get_term_link( $ancestor );
				if ( ! is_wp_error( $link ) ) {
					$crumbs[] = array( $ancestor->name, $link );
				}
			}
		};
		if ( is_singular() && $object instanceof WP_Post ) {
			if ( is_page() ) {
				foreach ( array_reverse( get_post_ancestors( $object ) ) as $ancestor ) {
					$crumbs[] = array( get_the_title( $ancestor ), get_permalink( $ancestor ) );
				}
			} elseif ( 'post' === $object->post_type ) {
				$posts_page = (int) get_option( 'page_for_posts' );
				$categories = get_the_category( $object->ID );
				if ( $posts_page ) {
					$crumbs[] = array( get_the_title( $posts_page ), get_permalink( $posts_page ) );
				} elseif ( ! empty( $categories[0] ) ) {
					$term_trail( $categories[0], true );
				}
			}
			$current = get_the_title( $object );
		} elseif ( is_archive() && $object instanceof WP_Term ) {
			$term_trail( $object, false );
			$current = $object->name;
		} elseif ( is_archive() ) {
			$current = wp_strip_all_tags( get_the_archive_title() );
		} elseif ( is_search() ) {
			$current = sprintf( __( 'Search results for: %s' ), get_search_query( false ) );
		} elseif ( is_home() ) {
			$posts_page = (int) get_option( 'page_for_posts' );
			$current = $posts_page ? get_the_title( $posts_page ) : __( 'Posts' );
		} elseif ( is_404() ) {
			$current = __( 'Page not found' );
		} else {
			$current = wp_get_document_title();
		}
	}
	if ( '' === trim( $current ) ) {
		$current = __( 'Untitled' );
	}
	$id_attr = is_string( $id ) && '' !== $id ? ' id="' . esc_attr( $id ) . '"' : '';
	$label = esc_attr( __( 'Breadcrumb' ) );
	$nav = '<nav class="' . esc_attr( $classes ) . '"' . $id_attr . ' aria-label="' . $label . '"><ol>';
	$divider = '<span class="studiora-breadcrumb-separator" aria-hidden="true">' . esc_html( $separator ) . '</span>';
	foreach ( $crumbs as $index => $crumb ) {
		$nav .= '<li>' . ( $index > 0 ? $divider : '' ) . '<a href="' . esc_url( $crumb[1] ) . '">' . esc_html( $crumb[0] ) . '</a></li>';
	}
	return $nav . '<li aria-current="page">' . ( $crumbs ? $divider : '' ) . esc_html( $current ) . '</li></ol></nav>';
} );
`)
}
