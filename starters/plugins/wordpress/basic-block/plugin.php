<?php
/**
 * Plugin Name:       Studiora Starter
 * Description:       A starter plugin with one block, made with Studiora.
 * Version:           0.1.0
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Tested up to:      7.2
 * Author:            Studiora
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       studiora-starter
 * Update URI:        false
 *
 * @package studiora-starter
 */

defined( 'ABSPATH' ) || exit;

// Closures only: no global function names, so two plugins made from this
// starter never collide.
add_action(
	'init',
	static function () {
		// Every folder in blocks/ that has a block.json becomes a block.
		foreach ( glob( __DIR__ . '/blocks/*/block.json' ) as $block_json ) {
			register_block_type( dirname( $block_json ) );
		}
	}
);
