<?php
/**
 * Plugin Name:       Studiora Companion
 * Description:       Connects a local WordPress to the Studiora desktop app. Used only on Studiora's local preview sites; themes and plugins made with Studiora do not need it.
 * Version:           0.4.0
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Author:            Studiora
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       studiora
 *
 * @package Studiora
 */

defined( 'ABSPATH' ) || exit;

define( 'STUDIORA_VERSION', '0.4.0' );
define( 'STUDIORA_DIR', plugin_dir_path( __FILE__ ) );

/*
 * Contract version of the studiora/v1 REST API. The desktop app checks it;
 * bump it on any breaking change and record the change in docs/contracts/.
 */
define( 'STUDIORA_CONTRACT', 2 );

require_once STUDIORA_DIR . 'includes/class-studiora-rest.php';
require_once STUDIORA_DIR . 'includes/class-studiora-content.php';
require_once STUDIORA_DIR . 'includes/class-studiora-media.php';

// Show the site as its visitors will see it. WordPress's toolbar would push
// the page down; Studio has its own button for the dashboard.
add_filter( 'show_admin_bar', '__return_false' );

add_action(
	'plugins_loaded',
	static function () {
		( new Studiora_Rest() )->register();
		( new Studiora_Content() )->register();
		( new Studiora_Media() )->register();
	}
);

/*
 * Every preview on this computer runs the same copy of WordPress, in the
 * version the project names, so WordPress must not replace its own files.
 * Themes and plugins belong to the project and update as usual.
 */
add_filter( 'auto_update_core', '__return_false' );
add_filter(
	'map_meta_cap',
	static function ( $caps, $cap ) {
		return 'update_core' === $cap ? array( 'do_not_allow' ) : $caps;
	},
	10,
	2
);
