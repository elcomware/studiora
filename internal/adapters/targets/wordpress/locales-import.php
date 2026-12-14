<?php
/**
 * Run with WP-CLI, after the ordinary WXR import and Polylang setup.
 * wp --user=ADMIN eval-file assign-page-languages.php page-languages.json
 * Append "apply" after reviewing the read-only plan to assign languages.
 */

if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
	return;
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Choose an administrator with --user before running the language handoff.' );
}
if ( ! isset( $args[0] ) || count( $args ) > 2 || ( isset( $args[1] ) && $args[1] !== 'apply' ) ) {
	WP_CLI::error( 'Provide the JSON file and optionally the word apply.' );
}
foreach ( array( 'pll_languages_list', 'pll_get_post_language', 'pll_set_post_language', 'pll_get_post_translations', 'pll_save_post_translations' ) as $function ) {
	if ( ! function_exists( $function ) ) {
		WP_CLI::error( 'Activate Polylang and add the exported languages first. No pages changed.' );
	}
}
$file = $args[0];
if ( ! is_file( $file ) || ! is_readable( $file ) || filesize( $file ) > 4 * 1024 * 1024 ) {
	WP_CLI::error( 'Choose a readable local page-languages.json file (up to 4 MB).' );
}
$plan = json_decode( (string) file_get_contents( $file ), true, 16 );
if ( ! is_array( $plan ) || ( $plan['version'] ?? null ) !== 1 || ! is_array( $plan['pages'] ?? null ) ) {
	WP_CLI::error( 'Invalid Studiora language manifest. No pages changed.' );
}

$configured = array_fill_keys( pll_languages_list( array( 'fields' => 'slug', 'hide_empty' => 0 ) ), true );
$seen = array();
$items = array();
$groups = array();
foreach ( $plan['pages'] as $record ) {
	if ( ! is_array( $record ) ) {
		WP_CLI::error( 'Invalid page in language manifest. No pages changed.' );
	}
	$identity = $record['identity'] ?? '';
	$root = $record['group'] ?? '';
	$slug = $record['language'] ?? '';
	if ( ! is_string( $identity ) || ! preg_match( '/\A[a-f0-9]{64}\z/', $identity )
		|| ! is_string( $root ) || ! preg_match( '/\A[a-f0-9]{64}\z/', $root )
		|| isset( $seen[ $identity ] ) || ! is_string( $slug ) || ! preg_match( '/\A[a-z][a-z0-9-]*\z/', $slug ) ) {
		WP_CLI::error( 'Invalid or duplicate page identity in language manifest. No pages changed.' );
	}
	$seen[ $identity ] = true;
	if ( ! isset( $configured[ $slug ] ) ) {
		WP_CLI::error( 'Configure the exact Polylang language URL code ' . $slug . ' before running this plan. No pages changed.' );
	}
	$matches = get_posts( array(
		'post_type'        => 'page',
		'post_status'      => array( 'publish', 'draft', 'pending', 'private', 'future' ),
		'numberposts'      => 2,
		'meta_key'         => '_studiora_locale_identity',
		'meta_value'       => $identity,
		'suppress_filters' => true,
		'lang'             => '',
	) );
	if ( count( $matches ) !== 1 || $matches[0]->guid !== 'https://studiora.invalid/records/localized-page/' . $identity ) {
		WP_CLI::error( 'An exported page is missing, duplicated or was matched to a pre-existing page during import. No pages changed.' );
	}
	$id = (int) $matches[0]->ID;
	$current = pll_get_post_language( $id );
	if ( $current && $current !== $slug ) {
		WP_CLI::error( 'Page ' . $id . ' already has a different language. Review it in WordPress. No pages changed.' );
	}
	if ( isset( $groups[ $root ][ $slug ] ) ) {
		WP_CLI::error( 'A translation group has two pages for ' . $slug . '. No pages changed.' );
	}
	$groups[ $root ][ $slug ] = $id;
	$items[ $id ] = array( 'language' => $slug, 'group' => $root, 'current' => $current );
}

foreach ( $items as $id => $record ) {
	foreach ( pll_get_post_translations( $id ) as $slug => $linked_id ) {
		if ( ( $groups[ $record['group'] ][ $slug ] ?? 0 ) !== (int) $linked_id ) {
			WP_CLI::error( 'Page ' . $id . ' is linked to a page outside its imported group. No pages changed.' );
		}
	}
	WP_CLI::log( 'Page ' . $id . ' → ' . $record['language'] . ' (' . get_post_status( $id ) . ')' );
}
if ( ( $args[1] ?? '' ) !== 'apply' ) {
	WP_CLI::success( 'Preview only: ' . count( $items ) . ' pages. No pages changed.' );
	return;
}
foreach ( $items as $id => $record ) {
	if ( ! $record['current'] ) {
		pll_set_post_language( $id, $record['language'] );
	}
}
foreach ( $groups as $pages ) {
	if ( count( $pages ) > 1 ) {
		pll_save_post_translations( $pages );
	}
}
foreach ( $items as $id => $record ) {
	if ( pll_get_post_language( $id ) !== $record['language'] ) {
		WP_CLI::error( 'Language assignment did not persist for page ' . $id . '. Review the imported pages before retrying.' );
	}
	$expected = $groups[ $record['group'] ];
	if ( count( $expected ) > 1 && array_diff_assoc( $expected, pll_get_post_translations( $id ) ) !== array() ) {
		WP_CLI::error( 'Translation links did not persist for page ' . $id . '. Review the imported pages before retrying.' );
	}
}
WP_CLI::success( 'Verified languages and translation links for ' . count( $items ) . ' imported pages.' );
