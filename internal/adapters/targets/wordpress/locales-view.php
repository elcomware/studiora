<?php
/**
 * Frontend language switcher. Polylang owns routes and link state where it
 * runs; otherwise the versions of a page that Studiora published are linked.
 */

defined( 'ABSPATH' ) || exit;

/**
 * The published versions of the page being viewed, in Polylang's format.
 */
function studiora_page_versions(): array {
	$current = is_page() ? get_queried_object_id() : 0;
	$group = $current ? get_post_meta( $current, '_studiora_page_group', true ) : '';
	if ( ! is_string( $group ) || $group === '' ) {
		return array();
	}
	$versions = array();
	foreach ( get_posts( array(
		'post_type'   => 'page',
		'post_status' => 'publish',
		'numberposts' => 100,
		'orderby'     => 'ID',
		'order'       => 'ASC',
		'meta_key'    => '_studiora_page_group',
		'meta_value'  => $group,
	) ) as $page ) {
		$versions[] = array(
			'url'          => get_permalink( $page ),
			'name'         => get_post_meta( $page->ID, '_studiora_page_language_name', true ),
			'locale'       => get_post_meta( $page->ID, '_studiora_page_language', true ),
			'current_lang' => $page->ID === $current,
		);
	}
	return $versions;
}

add_shortcode( 'studiora_language_switcher', function ( $attributes ): string {
	$languages = function_exists( 'pll_the_languages' )
		? pll_the_languages( array( 'raw' => 1, 'hide_if_no_translation' => 1, 'hide_if_empty' => 1 ) )
		: studiora_page_versions();
	if ( ! is_array( $languages ) || count( $languages ) < 2 ) {
		return '';
	}

	$label = is_string( $attributes['label'] ?? null ) ? base64_decode( $attributes['label'], true ) : '';
	if ( ! is_string( $label ) || $label === '' ) {
		$label = __( 'Language versions', wp_get_theme()->get( 'TextDomain' ) );
	}
	$codes = 'code' === ( $attributes['names'] ?? '' );
	$items = array();
	foreach ( $languages as $language ) {
		$url = esc_url( (string) ( $language['url'] ?? '' ) );
		$name = (string) ( $language['name'] ?? '' );
		if ( $url === '' || $name === '' || ! empty( $language['no_translation'] ) ) {
			continue;
		}
		$tag = str_replace( '_', '-', (string) ( $language['locale'] ?? $language['slug'] ?? '' ) );
		// Polylang's own code: its locale can name a country the address does not.
		$code = strtoupper( (string) ( $language['slug'] ?? $tag ) );
		$items[] = '<li><a href="' . $url . '" lang="' . esc_attr( $tag ) . '"'
			. ( ! empty( $language['current_lang'] ) ? ' aria-current="page"' : '' )
			// A code stays readable to those who hear the page: its name is the link's.
			. ( $codes && $code !== '' ? ' aria-label="' . esc_attr( $name ) . '"' : '' )
			. '><bdi>' . esc_html( $codes && $code !== '' ? $code : $name ) . '</bdi></a></li>';
	}
	if ( count( $items ) < 2 ) {
		return '';
	}
	$classes = array( 'studiora-language-switcher', $codes ? 'is-codes' : '', sanitize_html_class( $attributes['class'] ?? '' ) );
	return '<nav class="' . esc_attr( implode( ' ', array_filter( $classes ) ) ) . '" aria-label="' . esc_attr( $label ) . '"><ul>' . implode( '', $items ) . '</ul></nav>';
} );
