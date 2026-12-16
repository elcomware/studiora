<?php
/**
 * Runtime-only FAQ behavior for native core/group and core/details.
 * The editor and the import file retain the original native blocks.
 */
$studiora_faq_classes = static function ( $block ) {
	$classes = $block['attrs']['className'] ?? '';
	return is_string( $classes ) ? preg_split( '/\s+/', $classes, -1, PREG_SPLIT_NO_EMPTY ) : array();
};
add_filter( 'render_block_data', static function ( $block, $original, $parent ) use ( $studiora_faq_classes ) {
	$type = $block['blockName'] ?? '';
	$container = $parent instanceof WP_Block ? $parent->parsed_block : array();
	unset( $block['_studiora_faq_root'], $block['_studiora_faq_items'], $block['_studiora_faq_answer'] );
	if ( 'core/group' === $type ) {
		$classes = $studiora_faq_classes( $block );
		if ( in_array( 'section-category-faq', $classes, true ) ) {
			foreach ( array( 'single', 'multiple' ) as $mode ) {
				if ( in_array( 'studiora-faq-' . $mode, $classes, true ) ) {
					$block['_studiora_faq_root'] = array( $mode, wp_unique_id( 'studiora-faq-' ) );
					return $block;
				}
			}
		}
		if ( isset( $container['_studiora_faq_root'] ) && in_array( 'section-slot-body', $classes, true ) ) {
			$block['_studiora_faq_items'] = $container['_studiora_faq_root'];
		}
	} elseif ( 'core/details' === $type ) {
		$scope = $container['_studiora_faq_root'] ?? $container['_studiora_faq_items'] ?? null;
		if ( null !== $scope ) {
			$block['_studiora_faq_answer'] = $scope;
		}
	}
	return $block;
}, 10, 3 );

$studiora_faq_public_page = static function ( $in_content = false ) {
	if ( ! is_singular( 'page' ) || is_preview() || is_feed() ) {
		return false;
	}
	$id = get_queried_object_id();
	return $id && ( ! $in_content || (int) get_the_ID() === (int) $id ) && get_post_status( $id ) === 'publish' &&
		! post_password_required( $id ) && '1' !== (string) get_post_meta( $id, '_studiora_seo_noindex', true );
};
$studiora_faq_text = static function ( $markup ) {
	return trim( html_entity_decode( wp_strip_all_tags( $markup ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ) );
};
$studiora_faq_answer = static function ( $blocks ) use ( $studiora_faq_text, &$studiora_faq_answer ) {
	$words = array();
	foreach ( $blocks as $block ) {
		switch ( $block['blockName'] ?? '' ) {
			case 'core/paragraph':
			case 'core/heading':
				$part = $studiora_faq_text( $block['innerHTML'] ?? '' );
				break;
			case 'core/list':
			case 'core/quote':
				$part = $studiora_faq_answer( $block['innerBlocks'] ?? array() );
				break;
			case 'core/list-item':
				$part = $studiora_faq_text( $block['innerHTML'] ?? '' );
				$nested = $studiora_faq_answer( $block['innerBlocks'] ?? array() );
				if ( null === $nested ) {
					return null;
				}
				$part = trim( $part . "\n" . $nested );
				break;
			default:
				// Do not present a partial answer for unsupported content.
				return null;
		}
		if ( null === $part ) {
			return null;
		}
		if ( '' !== $part ) {
			$words[] = $part;
		}
	}
	return implode( "\n", $words );
};

$studiora_faq_entities = array();
add_filter( 'render_block_core/details', static function ( $content, $block ) use ( &$studiora_faq_entities, $studiora_faq_public_page, $studiora_faq_text, $studiora_faq_answer ) {
	static $opened = array();
	if ( ! isset( $block['_studiora_faq_answer'] ) || ! class_exists( 'WP_HTML_Tag_Processor' ) ) {
		return $content;
	}
	list( $mode, $group ) = $block['_studiora_faq_answer'];
	$html = new WP_HTML_Tag_Processor( $content );
	if ( ! $html->next_tag( 'DETAILS' ) ) {
		return $content;
	}
	if ( 'single' === $mode ) {
		$html->set_attribute( 'name', $group );
		if ( null !== $html->get_attribute( 'open' ) ) {
			if ( isset( $opened[ $group ] ) ) {
				$html->remove_attribute( 'open' );
			}
			$opened[ $group ] = true;
		}
	} else {
		$html->remove_attribute( 'name' );
	}
	// The core Details serializer owns this simple leading summary. Its
	// innerBlocks remain the live authored answer, not an export-time copy.
	if ( $studiora_faq_public_page( true ) && preg_match( '~<summary(?:\s[^>]*)?>(.*?)</summary\s*>~is', $block['innerHTML'] ?? '', $summary ) ) {
		$q = $studiora_faq_text( $summary[1] );
		$a = $studiora_faq_answer( $block['innerBlocks'] ?? array() );
		if ( '' !== $q && is_string( $a ) && '' !== $a ) {
			$studiora_faq_entities[] = array(
				'@type' => 'Question', 'name' => $q,
				'acceptedAnswer' => array( '@type' => 'Answer', 'text' => $a ),
			);
		}
	}
	return $html->get_updated_html();
}, 10, 2 );

add_action( 'wp_footer', static function () use ( &$studiora_faq_entities, $studiora_faq_public_page ) {
	if ( ! $studiora_faq_public_page() || ! $studiora_faq_entities ) {
		return;
	}
	$data = wp_json_encode( array(
		'@context' => 'https://schema.org', '@type' => 'FAQPage',
		'mainEntity' => $studiora_faq_entities,
	), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT );
	if ( false !== $data ) {
		echo '<script type="application/ld+json">', $data, '</script>', "\n";
	}
} );
