<?php
/**
 * Shows an imported page in its own language and reading direction, and a
 * translated home page in the layout of the home page. A translation plugin
 * that knows the page's language does this itself.
 */

defined( 'ABSPATH' ) || exit;

add_action( 'wp', function (): void {
	if ( ! is_page() || defined( 'ICL_SITEPRESS_VERSION' ) ) {
		return;
	}
	$id = get_queried_object_id();
	if ( function_exists( 'pll_get_post_language' ) && pll_get_post_language( $id ) ) {
		return;
	}
	$language = get_post_meta( $id, '_studiora_page_language', true );
	$direction = get_post_meta( $id, '_studiora_page_direction', true );
	if ( ! is_string( $language ) || ! preg_match( '/\A[A-Za-z]{2,8}(-[A-Za-z0-9]{1,8})*\z/', $language )
		|| ! in_array( $direction, array( 'ltr', 'rtl' ), true ) ) {
		return;
	}
	add_filter( 'language_attributes', function ( $attributes ) use ( $language ) {
		return preg_replace( '/\blang="[^"]*"/', 'lang="' . $language . '"', (string) $attributes );
	} );
	// is_rtl(), the body class and the choice of stylesheets all follow these.
	if ( isset( $GLOBALS['wp_locale'] ) ) {
		$GLOBALS['wp_locale']->text_direction = $direction;
	}
	$styles = wp_styles();
	$styles->text_direction = $direction;
	// Blocks registered their stylesheets before the page was known.
	foreach ( $styles->registered as $handle => $style ) {
		$path = (string) ( $style->extra['path'] ?? '' );
		if ( ! preg_match( '/(-rtl)?(\.min)?\.css\z/', $path, $match ) ) {
			continue;
		}
		$suffix = $match[2] ?? '';
		$wanted = substr( $path, 0, -strlen( $match[0] ) ) . ( $direction === 'rtl' ? '-rtl' : '' ) . $suffix . '.css';
		if ( $wanted === $path || ! is_file( $wanted ) ) {
			continue;
		}
		$styles->add_data( $handle, 'path', $wanted );
		if ( $direction === 'rtl' ) {
			$styles->add_data( $handle, 'rtl', 'replace' );
			$styles->add_data( $handle, 'suffix', $suffix );
		}
	}
	if ( get_post_meta( $id, '_studiora_page_home', true ) === '1' && ! get_page_template_slug( $id ) ) {
		add_filter( 'page_template_hierarchy', function ( array $templates ): array {
			return array_merge( array( 'front-page.php' ), $templates );
		} );
	}
} );
