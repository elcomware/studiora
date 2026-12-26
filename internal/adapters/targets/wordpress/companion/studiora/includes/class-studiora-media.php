<?php
/**
 * The website's own files in the preview's Media Library.
 *
 * Pages in the preview read their pictures from the theme, so WordPress knew
 * nothing of them. pages.json lists those files, and this class keeps one
 * media item for each: a copy in the uploads folder, so that cropping or
 * deleting it in WordPress never touches the theme. Media a person added in
 * WordPress is left alone.
 *
 * @package Studiora
 */

defined( 'ABSPATH' ) || exit;

/**
 * Syncs the files listed in pages.json into the Media Library.
 */
class Studiora_Media {

	const META  = '_studiora_media';
	const STAMP = '_studiora_media_stamp';
	const SIZES = '_studiora_media_needs_sizes';

	/**
	 * Seconds one request may spend on making small pictures.
	 */
	const BUDGET = 4;

	/**
	 * When this request stops making small pictures.
	 *
	 * @var float
	 */
	private $until = 0;

	/**
	 * Attach WordPress hooks, on the local preview site only.
	 */
	public function register() {
		if ( ! defined( 'STUDIORA_DESKTOP' ) || ! STUDIORA_DESKTOP ) {
			return;
		}
		add_filter( 'wp_prepare_attachment_for_js', array( $this, 'prepare' ), 5, 2 );
	}

	/**
	 * Make the Media Library match the listed files.
	 *
	 * @param array $files The "media" list of pages.json.
	 */
	public function apply( array $files ) {
		$existing = array();
		foreach ( get_posts(
			array(
				'post_type'   => 'attachment',
				'post_status' => 'any',
				'numberposts' => -1,
				'meta_key'    => self::META, // phpcs:ignore WordPress.DB.SlowDBQuery
				'fields'      => 'ids',
			)
		) as $id ) {
			$existing[ (string) get_post_meta( $id, self::META, true ) ] = $id;
		}

		$now  = time();
		$keep = array();
		foreach ( array_values( $files ) as $order => $file ) {
			$name  = is_array( $file ) && is_string( $file['file'] ?? null ) ? $file['file'] : '';
			$path  = WP_CONTENT_DIR . '/' . $name;
			$stamp = (string) ( $file['stamp'] ?? '' );
			if ( '' === $name || 0 !== validate_file( $name ) || ! is_readable( $path ) ) {
				continue;
			}
			$keep[ $name ] = true;
			$id            = $existing[ $name ] ?? 0;
			if ( $id && get_post_meta( $id, self::STAMP, true ) === $stamp ) {
				continue;
			}
			if ( $id ) {
				// Another picture under the same name.
				wp_delete_attachment( $id, true );
			}
			// The library shows the newest first: keep the order of the pages.
			$this->add( $path, $name, $stamp, $file, $now - $order );
		}
		foreach ( $existing as $name => $id ) {
			if ( ! isset( $keep[ $name ] ) ) {
				wp_delete_attachment( $id, true );
			}
		}
	}

	/**
	 * Add one file to the Media Library.
	 *
	 * @param string $path  Where the file is.
	 * @param string $name  Its name in pages.json.
	 * @param string $stamp What changes when the file does.
	 * @param array  $file  Its entry in pages.json.
	 * @param int    $time  When it counts as uploaded.
	 */
	private function add( $path, $name, $stamp, array $file, $time ) {
		$type = wp_check_filetype( $path );
		$dir  = wp_upload_dir();
		if ( ! $type['type'] || ! empty( $dir['error'] ) ) {
			return;
		}
		$copy = $dir['path'] . '/' . wp_unique_filename( $dir['path'], basename( $path ) );
		if ( ! copy( $path, $copy ) ) {
			return;
		}
		$id = wp_insert_attachment(
			wp_slash(
				array(
					'post_title'     => (string) ( $file['title'] ?? '' ),
					'post_mime_type' => $type['type'],
					'post_status'    => 'inherit',
					'post_date'      => wp_date( 'Y-m-d H:i:s', $time ),
					'post_date_gmt'  => gmdate( 'Y-m-d H:i:s', $time ),
				)
			),
			$copy
		);
		if ( ! $id ) {
			wp_delete_file( $copy );
			return;
		}
		update_post_meta( $id, self::META, wp_slash( $name ) );
		update_post_meta( $id, self::STAMP, wp_slash( $stamp ) );
		if ( is_string( $file['alt'] ?? null ) && '' !== $file['alt'] ) {
			update_post_meta( $id, '_wp_attachment_image_alt', wp_slash( $file['alt'] ) );
		}

		// Only what costs nothing now. Making the small versions of every
		// picture would hold up the website's first page.
		$meta = array( 'filesize' => (int) filesize( $copy ) );
		$size = 0 === strpos( $type['type'], 'image/' ) ? wp_getimagesize( $copy ) : false;
		if ( $size ) {
			$meta += array(
				'width'  => (int) $size[0],
				'height' => (int) $size[1],
				'file'   => _wp_relative_upload_path( $copy ),
				'sizes'  => array(),
			);
			update_post_meta( $id, self::SIZES, '1' );
		}
		wp_update_attachment_metadata( $id, $meta );
	}

	/**
	 * Make the small versions of a picture when the library first shows it. A
	 * request that has spent its time shows the rest in full size, and the
	 * next one goes on.
	 *
	 * @param array   $response   The item as the library shows it.
	 * @param WP_Post $attachment The attachment.
	 * @return array
	 */
	public function prepare( $response, $attachment ) {
		if ( ! get_post_meta( $attachment->ID, self::SIZES, true ) ) {
			return $response;
		}
		if ( ! $this->until ) {
			$this->until = microtime( true ) + self::BUDGET;
		} elseif ( microtime( true ) > $this->until ) {
			return $response;
		}
		// First, so that a picture PHP cannot open is tried only once.
		delete_post_meta( $attachment->ID, self::SIZES );
		require_once ABSPATH . 'wp-admin/includes/image.php';
		wp_update_image_subsizes( $attachment->ID );
		$again = wp_prepare_attachment_for_js( $attachment->ID );
		return $again ? $again : $response;
	}
}
