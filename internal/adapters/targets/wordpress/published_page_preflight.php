<?php
/* Optional WP-CLI report. No list is created or updated. */
if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
	return;
}
if ( ! current_user_can( 'manage_options' ) ) {
	WP_CLI::error( 'Choose a WordPress administrator with --user.' );
}
if ( ! isset( $args ) || count( $args ) !== 2 ) {
	WP_CLI::error( 'Supply published-page-preflight.json and page-languages.json from the same content pack.' );
}

$read = static function ( $name, $maximum ) {
	$file = is_string( $name ) ? realpath( $name ) : false;
	if ( ! $file || ! is_file( $file ) || ! is_readable( $file ) ) {
		WP_CLI::error( 'A report input is not a readable local file.' );
	}
	$raw = file_get_contents( $file, false, null, 0, $maximum + 1 );
	if ( ! is_string( $raw ) || strlen( $raw ) > $maximum ) {
		WP_CLI::error( 'A report input exceeds its size limit.' );
	}
	$data = json_decode( $raw, true, 12 );
	if ( ! is_array( $data ) || ( $data['version'] ?? null ) !== 1 ) {
		WP_CLI::error( 'Unrecognized report input version or format.' );
	}
	return $data;
};
$identity = static fn ( $id ) => is_string( $id ) && preg_match( '/\A[a-f0-9]{64}\z/', $id ) === 1;
$lang = static fn ( $value ) => is_string( $value ) && strlen( $value ) <= 50 && preg_match( '/\A[a-z][a-z0-9]*(?:-[a-z0-9]+)*\z/', $value ) === 1;
$manifest = $read( $args[0], 1048576 );
$locale_plan = $read( $args[1], 4194304 );
$collections = $manifest['collections'] ?? null;
$locales = $locale_plan['pages'] ?? null;
if ( ! is_array( $collections ) || ! array_is_list( $collections ) || ! count( $collections ) || count( $collections ) > 256
	|| ! is_array( $locales ) || ! array_is_list( $locales ) || count( $locales ) > 5000 ) {
	WP_CLI::error( 'Invalid collection or locale-plan limits.' );
}
$members = [];
foreach ( $locales as $record ) {
	$id = $record['identity'] ?? null;
	$language = $record['language'] ?? null;
	if ( ! is_array( $record ) || ! $identity( $id ) || ! $lang( $language ) || isset( $members[ $id ] ) ) {
		WP_CLI::error( 'Invalid or duplicate identity in the locale plan.' );
	}
	$members[ $id ] = $language;
}
$positions = [];
foreach ( $collections as $list ) {
	$owner = $list['owner'] ?? null;
	$language = $list['language'] ?? null;
	$position = $list['position'] ?? null;
	$items = $list['items'] ?? null;
	if ( ! is_array( $list ) || ! $identity( $owner ) || ! $lang( $language )
		|| ( $members[ $owner ] ?? null ) !== $language || ! is_int( $position ) || $position < 1
		|| isset( $positions[ $owner ][ $position ] ) || ! is_array( $items ) || ! array_is_list( $items ) || count( $items ) > 24 ) {
		WP_CLI::error( 'A collection owner, position, language, or item limit does not match the locale plan.' );
	}
	$positions[ $owner ][ $position ] = true;
	$seen = [ $owner => true ];
	foreach ( $items as $item ) {
		$id = $item['identity'] ?? null;
		if ( ! is_array( $item ) || ! $identity( $id ) || isset( $seen[ $id ] )
			|| ( $members[ $id ] ?? null ) !== $language || ! is_string( $item['title'] ?? null ) ) {
			WP_CLI::error( 'A collection destination is invalid, repeated, or outside the chosen locale.' );
		}
		$seen[ $id ] = true;
	}
}
if ( ! function_exists( 'pll_get_post_language' ) || ! function_exists( 'pll_languages_list' ) ) {
	WP_CLI::error( 'Configure Polylang and assign the imported pages before checking their published links.' );
}
$installed_languages = pll_languages_list( [ 'fields' => 'slug' ] );
$origin = wp_parse_url( home_url( '/' ) );
$cache = [];
$resolve = static function ( $id, $language ) use ( &$cache, $origin, $installed_languages ) {
	global $wpdb;
	if ( isset( $cache[ $id ] ) ) {
		return $cache[ $id ];
	}
	if ( ! in_array( $language, $installed_languages, true ) ) {
		return $cache[ $id ] = [ 'status' => 'language-not-configured' ];
	}
	$matches = $wpdb->get_results( $wpdb->prepare(
		"SELECT p.ID,p.post_type,p.post_status,p.post_password,p.guid,m.meta_key,m.meta_value
		 FROM {$wpdb->postmeta} m JOIN {$wpdb->posts} p ON p.ID=m.post_id
		 WHERE m.meta_key=%s AND m.meta_value=%s ORDER BY m.meta_id ASC LIMIT 2",
		'_studiora_locale_identity', $id
	) );
	if ( $wpdb->last_error !== '' || ! is_array( $matches ) ) {
		return $cache[ $id ] = [ 'status' => 'lookup-error' ];
	}
	if ( count( $matches ) !== 1 ) {
		return $cache[ $id ] = [ 'status' => count( $matches ) ? 'ambiguous' : 'missing' ];
	}
	$rec = $matches[0];
	if ( $rec->meta_key !== '_studiora_locale_identity' || $rec->meta_value !== $id || $rec->guid !== 'https://studiora.invalid/records/localized-page/' . $id ) {
		return $cache[ $id ] = [ 'status' => 'identity-mismatch' ];
	}
	if ( $rec->post_type !== 'page' || $rec->post_status !== 'publish' || $rec->post_password !== '' ) {
		return $cache[ $id ] = [ 'status' => 'not-public-page' ];
	}
	$wp_id = (int) $rec->ID;
	if ( pll_get_post_language( $wp_id, 'slug' ) !== $language ) {
		return $cache[ $id ] = [ 'status' => 'language-mismatch' ];
	}
	$link = get_permalink( $wp_id );
	$parts = $link ? wp_parse_url( $link ) : false;
	if ( ! $origin || ! $parts || ! in_array( $parts['scheme'] ?? '', [ 'http', 'https' ], true )
		|| $parts['scheme'] !== ( $origin['scheme'] ?? '' ) || strcasecmp( $parts['host'] ?? '', $origin['host'] ?? '' ) !== 0
		|| ( $parts['port'] ?? null ) !== ( $origin['port'] ?? null ) || isset( $parts['user'] ) || isset( $parts['pass'] ) ) {
		return $cache[ $id ] = [ 'status' => 'unsupported-permalink' ];
	}
	return $cache[ $id ] = [ 'status' => 'matched', 'wordpressPage' => $wp_id, 'permalink' => $link ];
};
$result = [ 'version' => 1, 'mode' => 'read-only', 'collections' => [] ];
foreach ( $collections as $list ) {
	$report = [ 'position' => $list['position'], 'language' => $list['language'], 'owner' => $resolve( $list['owner'], $list['language'] ), 'items' => [] ];
	foreach ( $list['items'] as $item ) {
		$row = $report['owner']['status'] === 'matched'
			? $resolve( $item['identity'], $list['language'] ) : [ 'status' => 'owner-not-matched' ];
		$report['items'][] = [ 'authoredTitle' => $item['title'] ] + $row;
	}
	$result['collections'][] = $report;
}
$encoded = wp_json_encode( $result, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES );
if ( ! is_string( $encoded ) ) {
	WP_CLI::error( 'Cannot encode the read-only report.' );
}
WP_CLI::line( $encoded );
