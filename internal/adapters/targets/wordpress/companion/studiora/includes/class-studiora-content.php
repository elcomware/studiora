<?php
/**
 * Live content sync: puts a website's pages into the local preview site.
 *
 * Studio compiles a site's pages into wp-content/studiora-content/pages.json
 * (format: docs/contracts/wordpress-content.md). On the local preview site only
 * (STUDIORA_DESKTOP), this class makes WordPress match that file whenever it
 * changes: one page per design page, found by its design id, the front page
 * set, and pages removed from the design deleted. It never touches
 * pages Studiora did not create.
 *
 * This is preview plumbing, not content export: exported themes never carry
 * pages, and content export is its own feature.
 *
 * @package Studiora
 */

defined( 'ABSPATH' ) || exit;

/**
 * Syncs pages.json into WordPress pages.
 */
class Studiora_Content {

	const FORMAT    = 1;
	const META      = '_studiora_page';
	const HASH      = 'studiora_content_hash';
	const LOCK      = 'studiora_content_lock';
	const TITLE     = 'studiora_site_title';
	const DIR       = 'studiora-content';
	const FILE      = 'pages.json';
	const STATUSES  = array( 'publish', 'draft' );

	/**
	 * Attach WordPress hooks, on the local preview site only.
	 */
	public function register() {
		if ( ! defined( 'STUDIORA_DESKTOP' ) || ! STUDIORA_DESKTOP ) {
			return;
		}
		add_action( 'init', array( $this, 'sync' ), 20 );
	}

	/**
	 * Path of the compiled pages file.
	 *
	 * @return string
	 */
	public static function file() {
		return WP_CONTENT_DIR . '/' . self::DIR . '/' . self::FILE;
	}

	/**
	 * Make WordPress match pages.json if it changed since the last sync.
	 *
	 * @return bool Whether a sync ran.
	 */
	public function sync() {
		$file = self::file();
		if ( ! is_readable( $file ) ) {
			return false;
		}
		$hash = md5_file( $file );
		if ( ! $hash || get_option( self::HASH ) === $hash ) {
			return false;
		}
		$data = json_decode( (string) file_get_contents( $file ), true );
		if ( ! is_array( $data ) || self::FORMAT !== (int) ( $data['version'] ?? 0 ) || ! is_array( $data['pages'] ?? null ) ) {
			return false;
		}
		// One sync at a time: the canvas and the browser can ask together.
		if ( ! add_option( self::LOCK, time(), '', false ) ) {
			if ( time() - (int) get_option( self::LOCK ) < 60 ) {
				return false;
			}
			update_option( self::LOCK, time(), false );
		}

		// The content is block markup compiled by Studiora, not user input
		// from this site; kses would strip block attributes.
		kses_remove_filters();
		try {
			$this->apply( $data['pages'] );
			$this->title( $data['title'] ?? '' );
			( new Studiora_Media() )->apply( is_array( $data['media'] ?? null ) ? $data['media'] : array() );
			update_option( self::HASH, $hash, false );
		} finally {
			kses_init();
			delete_option( self::LOCK );
		}
		return true;
	}

	/**
	 * Give the preview site the design's title. A title typed in WordPress
	 * stays until the design's own title changes.
	 *
	 * @param mixed $title Site title from pages.json.
	 */
	private function title( $title ) {
		if ( ! is_string( $title ) || '' === trim( $title ) || get_option( self::TITLE ) === $title ) {
			return;
		}
		update_option( 'blogname', $title );
		update_option( self::TITLE, $title, false );
	}

	/**
	 * Upsert the pages, trash the ones that left the design, set the front page.
	 *
	 * @param array $pages Pages from pages.json.
	 */
	private function apply( array $pages ) {
		$existing = array();
		foreach ( get_posts(
			array(
				'post_type'   => 'page',
				'post_status' => array( 'publish', 'draft', 'pending', 'private', 'future' ),
				'numberposts' => -1,
				'meta_key'    => self::META, // phpcs:ignore WordPress.DB.SlowDBQuery
				'fields'      => 'ids',
			)
		) as $post_id ) {
			$existing[ (string) get_post_meta( $post_id, self::META, true ) ] = $post_id;
		}

		$keep  = array();
		$front = 0;
		$was   = (int) get_option( 'page_on_front' );
		$ours  = in_array( $was, $existing, true );
		foreach ( array_values( $pages ) as $order => $page ) {
			if ( ! is_array( $page ) || ! is_string( $page['id'] ?? null ) || '' === $page['id'] ) {
				continue;
			}
			$id     = $page['id'];
			$status = in_array( $page['status'] ?? '', self::STATUSES, true ) ? $page['status'] : 'draft';
			$post   = array(
				'post_type'    => 'page',
				'post_title'   => (string) ( $page['title'] ?? '' ),
				'post_name'    => sanitize_title( (string) ( $page['slug'] ?? '' ) ),
				'post_status'  => $status,
				'post_content' => (string) ( $page['content'] ?? '' ),
				'menu_order'   => $order,
			);
			if ( isset( $existing[ $id ] ) ) {
				$post['ID'] = $existing[ $id ];
				$post_id    = wp_update_post( wp_slash( $post ), true );
			} else {
				$post['meta_input'] = array( self::META => $id );
				$post_id            = wp_insert_post( wp_slash( $post ), true );
			}
			if ( is_wp_error( $post_id ) || ! $post_id ) {
				continue;
			}
			$keep[ $id ] = true;

			$template = (string) ( $page['template'] ?? '' );
			if ( '' !== $template ) {
				update_post_meta( $post_id, '_wp_page_template', sanitize_key( $template ) );
			} else {
				delete_post_meta( $post_id, '_wp_page_template' );
			}
			$seo = is_array( $page['seo'] ?? null ) ? $page['seo'] : array();
			$seo_fields = array(
				'title' => $seo['title'] ?? '',
				'description' => $seo['description'] ?? '',
				'image' => $seo['shareImage'] ?? '',
				'noindex' => empty( $seo['noIndex'] ) ? '' : '1',
			);
			foreach ( $seo_fields as $key => $value ) {
				$meta = '_studiora_seo_' . $key;
				if ( is_string( $value ) && '' !== trim( $value ) ) {
					update_post_meta( $post_id, $meta, wp_slash( trim( $value ) ) );
				} else {
					delete_post_meta( $post_id, $meta );
				}
			}
			$language = is_array( $page['language'] ?? null ) ? $page['language'] : array();
			$language_fields = array(
				'language'      => $language['tag'] ?? '',
				'language_name' => $language['name'] ?? '',
				'direction'     => $language['direction'] ?? '',
				'group'         => $language['group'] ?? '',
				'home'          => empty( $language['home'] ) ? '' : '1',
			);
			foreach ( $language_fields as $key => $value ) {
				if ( is_string( $value ) && '' !== $value ) {
					update_post_meta( $post_id, '_studiora_page_' . $key, wp_slash( $value ) );
				} else {
					delete_post_meta( $post_id, '_studiora_page_' . $key );
				}
			}
			if ( ! empty( $page['front'] ) && 'publish' === $status ) {
				$front = $post_id;
			}
		}

		// Deleted, not trashed: these are copies of the design, which stays
		// the source of truth, and a trashed page's slug keeps redirecting.
		foreach ( $existing as $id => $post_id ) {
			if ( ! isset( $keep[ $id ] ) ) {
				wp_delete_post( $post_id, true );
			}
		}

		if ( $front ) {
			update_option( 'show_on_front', 'page' );
			update_option( 'page_on_front', $front );
		} elseif ( $ours ) {
			// The front page was one of ours and no page is home any more.
			update_option( 'show_on_front', 'posts' );
			update_option( 'page_on_front', 0 );
		}
	}
}
