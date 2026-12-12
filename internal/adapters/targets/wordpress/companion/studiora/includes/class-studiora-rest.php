<?php
/**
 * studiora/v1 REST routes.
 *
 * The design document in the project folder is the source of truth; the
 * local WordPress is a preview of the compiled theme. These routes cover
 * only what core does not: a health check the desktop app uses.
 *
 * @package Studiora
 */

defined( 'ABSPATH' ) || exit;

/**
 * Registers Studiora REST routes.
 */
class Studiora_Rest {

	const NS = 'studiora/v1';

	/**
	 * Attach WordPress hooks.
	 */
	public function register() {
		add_action( 'rest_api_init', array( $this, 'routes' ) );
	}

	/**
	 * Only people who may change the theme may read the status.
	 *
	 * @return bool
	 */
	public function can_edit() {
		return current_user_can( 'edit_theme_options' );
	}

	/**
	 * Route definitions.
	 */
	public function routes() {
		register_rest_route(
			self::NS,
			'/status',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'status' ),
				'permission_callback' => array( $this, 'can_edit' ),
			)
		);
	}

	/**
	 * Health check used by the desktop app.
	 *
	 * @return WP_REST_Response
	 */
	public function status() {
		return rest_ensure_response(
			array(
				'contract' => STUDIORA_CONTRACT,
				'version'  => STUDIORA_VERSION,
				'wp'       => get_bloginfo( 'version' ),
				'php'      => PHP_VERSION,
				'theme'    => get_stylesheet(),
			)
		);
	}
}
