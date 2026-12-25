<?php
/**
 * What visitors get for the notice block.
 *
 * @var array  $attributes Block attributes.
 * @var string $content    The blocks inside the notice, already rendered.
 * @package studiora-starter
 */

defined( 'ABSPATH' ) || exit;

$studiora_tone    = in_array( $attributes['tone'], array( 'info', 'success', 'warning' ), true ) ? $attributes['tone'] : 'info';
$studiora_message = wp_strip_all_tags( $attributes['message'] );
?>
<div <?php echo get_block_wrapper_attributes( array( 'class' => 'is-' . $studiora_tone ) ); // phpcs:ignore WordPress.Security.EscapeOutput ?>>
	<?php if ( '' !== $studiora_message ) : ?>
		<p class="wp-block-studiora-starter-notice__heading"><?php echo esc_html( html_entity_decode( $studiora_message, ENT_QUOTES, 'UTF-8' ) ); ?></p>
	<?php endif; ?>
	<div class="wp-block-studiora-starter-notice__content"><?php echo $content; // phpcs:ignore WordPress.Security.EscapeOutput ?></div>
</div>
