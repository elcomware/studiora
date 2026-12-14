<?php
/**
 * Optional frontend language switcher. Polylang owns routes and link state.
 */

defined( 'ABSPATH' ) || exit;

add_shortcode( 'studiora_language_switcher', function ( $attributes ): string {
	if ( ! function_exists( 'pll_the_languages' ) ) {
		return '';
	}
	$languages = pll_the_languages( array( 'raw' => 1, 'hide_if_no_translation' => 1, 'hide_if_empty' => 1 ) );
	if ( ! is_array( $languages ) || count( $languages ) < 2 ) {
		return '';
	}

	$label = is_string( $attributes['label'] ?? null ) ? base64_decode( $attributes['label'], true ) : '';
	if ( ! is_string( $label ) || $label === '' ) {
		$label = __( 'Language versions', wp_get_theme()->get( 'TextDomain' ) );
	}
	$items = array();
	foreach ( $languages as $language ) {
		$url = esc_url( (string) ( $language['url'] ?? '' ) );
		$name = (string) ( $language['name'] ?? '' );
		if ( $url === '' || $name === '' || ! empty( $language['no_translation'] ) ) {
			continue;
		}
		$tag = str_replace( '_', '-', (string) ( $language['locale'] ?? $language['slug'] ?? '' ) );
		$items[] = '<li><a href="' . $url . '" lang="' . esc_attr( $tag ) . '"'
			. ( ! empty( $language['current_lang'] ) ? ' aria-current="page"' : '' )
			. '><bdi>' . esc_html( $name ) . '</bdi></a></li>';
	}
	if ( count( $items ) < 2 ) {
		return '';
	}
	return '<nav class="studiora-language-switcher" aria-label="' . esc_attr( $label ) . '"><ul>' . implode( '', $items ) . '</ul></nav>';
} );
