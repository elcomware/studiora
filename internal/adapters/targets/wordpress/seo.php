<?php
/**
 * Optional Studiora search and social metadata for native pages.
 *
 * Pages own their overrides. Theme activation never changes a post or its
 * visibility, and the canonical URL comes from the destination site.
 */

$studiora_seo_defaults = json_decode( base64_decode( 'STUDIORA_SEO_DEFAULTS' ), true );
$studiora_seo_page = static function () {
	if ( ! is_singular( 'page' ) || is_preview() ) {
		return 0;
	}
	$id = get_queried_object_id();
	return get_post_status( $id ) === 'publish' && ! post_password_required( $id ) ? $id : 0;
};

add_filter( 'pre_get_document_title', static function ( $title ) use ( $studiora_seo_page ) {
	$id = $studiora_seo_page();
	if ( ! $id || '' !== $title ) {
		return $title;
	}
	$custom = trim( (string) get_post_meta( $id, '_studiora_seo_title', true ) );
	return '' === $custom ? $title : esc_html( $custom );
} );

add_action( 'wp_head', static function () use ( $studiora_seo_page, $studiora_seo_defaults ) {
	$id = $studiora_seo_page();
	if ( ! $id || ! apply_filters( 'studiora_seo_metadata_enabled', true ) ) {
		return;
	}
	$description = trim( (string) get_post_meta( $id, '_studiora_seo_description', true ) );
	$image = (string) get_post_meta( $id, '_studiora_seo_image', true );
	$custom_title = (string) get_post_meta( $id, '_studiora_seo_title', true );
	$noindex = '1' === (string) get_post_meta( $id, '_studiora_seo_noindex', true );
	if ( empty( $studiora_seo_defaults['enabled'] ) && '' === $description &&
		 '' === $image && '' === $custom_title && ! $noindex ) {
		return;
	}
	if ( '' === $description ) {
		$description = get_bloginfo( 'description' );
	}
	if ( '' === $image ) {
		$image = $studiora_seo_defaults['image'] ?? '';
	}
	// Resolve only named local images that the theme actually provides.
	$image_url = preg_match( '~^assets/[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp)$~D', $image ) &&
		false === strpos( $image, '..' ) && is_file( get_theme_file_path( $image ) )
		? get_theme_file_uri( $image ) : '';
	$title = wp_specialchars_decode( wp_get_document_title(), ENT_QUOTES );
	$url = wp_get_canonical_url( $id );
	$meta = static function ( $type, $name, $value ) {
		if ( '' !== $value && false !== $value ) {
			printf( "<meta %s=\"%s\" content=\"%s\">\n", $type, esc_attr( $name ), esc_attr( $value ) );
		}
	};
	$meta( 'name', 'description', $description );
	$meta( 'property', 'og:type', 'website' );
	$meta( 'property', 'og:title', $title );
	$meta( 'property', 'og:description', $description );
	$meta( 'property', 'og:url', $url );
	$meta( 'property', 'og:image', $image_url );
	$meta( 'name', 'twitter:card', '' === $image_url ? 'summary' : 'summary_large_image' );
	$meta( 'name', 'twitter:title', $title );
	$meta( 'name', 'twitter:description', $description );
	$meta( 'name', 'twitter:image', $image_url );
} );

add_filter( 'wp_robots', static function ( $robots ) use ( $studiora_seo_page ) {
	$id = $studiora_seo_page();
	if ( $id && '1' === (string) get_post_meta( $id, '_studiora_seo_noindex', true ) ) {
		unset( $robots['index'] );
		$robots['noindex'] = true;
	}
	return $robots;
} );

add_filter( 'wp_sitemaps_posts_query_args', static function ( $args, $post_type ) {
	if ( 'page' !== $post_type ) {
		return $args;
	}
	$indexable = array(
		'relation' => 'OR',
		array( 'key' => '_studiora_seo_noindex', 'compare' => 'NOT EXISTS' ),
		array( 'key' => '_studiora_seo_noindex', 'value' => '1', 'compare' => '!=' ),
	);
	$args['meta_query'] = empty( $args['meta_query'] )
		? array( $indexable )
		: array( 'relation' => 'AND', $args['meta_query'], $indexable );
	return $args;
}, 10, 2 );
