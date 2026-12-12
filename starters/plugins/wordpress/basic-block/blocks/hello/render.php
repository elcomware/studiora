<?php
/**
 * Server-side output of the hello block.
 *
 * @var array $attributes Block attributes.
 * @package studiora-starter
 */

defined( 'ABSPATH' ) || exit;

$studiora_message = '' !== $attributes['message'] ? $attributes['message'] : __( 'Hello from your new block.', 'studiora-starter' );
?>
<p <?php echo get_block_wrapper_attributes(); // phpcs:ignore WordPress.Security.EscapeOutput ?>><?php echo esc_html( $studiora_message ); ?></p>
