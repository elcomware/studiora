<?php
/**
 * Plugin Name:       Studiora Contact
 * Description:       Shows the contact forms of a website made with Studiora and sends each message to the address you choose. Set it up in Settings, Studiora Contact.
 * Version:           0.2.1
 * Requires at least: 6.6
 * Requires PHP:      7.4
 * Tested up to:      7.2
 * Author:            Studiora
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       studiora-contact
 * Update URI:        false
 */

defined( 'ABSPATH' ) || exit;

require __DIR__ . '/forms.php';

function studiora_contact_settings() {
	$settings = get_option( 'studiora_contact', array() );
	$settings = is_array( $settings ) ? $settings : array();
	$email = $settings['recipient'] ?? '';
	return array(
		'enabled'   => ! empty( $settings['enabled'] ) && is_string( $email ) && is_email( $email ),
		'recipient' => is_string( $email ) ? $email : '',
	);
}

function studiora_contact_sanitize( $input ) {
	$input = is_array( $input ) ? $input : array();
	$email = isset( $input['recipient'] ) && is_string( $input['recipient'] ) ? trim( $input['recipient'] ) : '';
	if ( '' !== $email && ( strlen( $email ) > 254 || ! is_email( $email ) ) ) {
		add_settings_error( 'studiora_contact', 'recipient', __( 'Enter a valid recipient email address.', 'studiora-contact' ) );
		return studiora_contact_settings();
	}
	if ( ! empty( $input['enabled'] ) && '' === $email ) {
		add_settings_error( 'studiora_contact', 'recipient', __( 'Set the recipient before enabling delivery.', 'studiora-contact' ) );
	}
	return array(
		'enabled'   => '' !== $email && ! empty( $input['enabled'] ),
		'recipient' => $email,
	);
}

function studiora_contact_admin() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$settings = studiora_contact_settings();
	?>
	<div class="wrap">
		<h1><?php esc_html_e( 'Studiora Contact', 'studiora-contact' ); ?></h1>
		<p><?php esc_html_e( 'Send contact form messages to a single inbox through your WordPress mail setup. Messages are not stored by this plugin.', 'studiora-contact' ); ?></p>
		<?php settings_errors( 'studiora_contact' ); ?>
		<form method="post" action="options.php">
			<?php settings_fields( 'studiora_contact' ); ?>
			<table class="form-table" role="presentation">
				<tr><th scope="row"><label for="studiora-recipient"><?php esc_html_e( 'Recipient email', 'studiora-contact' ); ?></label></th>
					<td><input class="regular-text" type="email" maxlength="254" id="studiora-recipient" name="studiora_contact[recipient]" value="<?php echo esc_attr( $settings['recipient'] ); ?>"></td></tr>
				<tr><th scope="row"><?php esc_html_e( 'Delivery', 'studiora-contact' ); ?></th>
					<td><label><input type="checkbox" name="studiora_contact[enabled]" value="1" <?php checked( $settings['enabled'] ); ?>>
						<?php esc_html_e( 'Enable contact form delivery', 'studiora-contact' ); ?></label></td></tr>
			</table>
			<?php submit_button(); ?>
		</form>
	</div>
	<?php
}

add_action( 'admin_init', static function () {
	register_setting( 'studiora_contact', 'studiora_contact', array( 'sanitize_callback' => 'studiora_contact_sanitize' ) );
} );
add_action( 'admin_menu', static function () {
	add_options_page( __( 'Studiora Contact', 'studiora-contact' ), __( 'Studiora Contact', 'studiora-contact' ), 'manage_options', 'studiora-contact', 'studiora_contact_admin' );
} );

// Bound all scalar reads. Unslash only after the type/size check, then
// validate the exact submitted values instead of silently repairing them.
function studiora_contact_read( $values, $key, $max ) {
	$value = $values[ $key ] ?? '';
	return is_string( $value ) && strlen( $value ) <= $max ? trim( wp_unslash( $value ) ) : '';
}

function studiora_contact_return_id( $values ) {
	$raw = studiora_contact_read( $values, 'return_id', 18 );
	return ctype_digit( $raw ) ? (int) $raw : 0;
}

function studiora_contact_action( $id ) {
	return 'studiora_contact_send_' . (int) $id;
}

function studiora_contact_finish( $id, $result ) {
	$url = $id && 'publish' === get_post_status( $id ) ? get_permalink( $id ) : '';
	$url = $url ?: home_url( '/' );
	nocache_headers();
	wp_safe_redirect( add_query_arg( 'studiora_contact_result', $result, $url ) . '#studiora-contact-result', 303 );
	exit;
}

// This is a short best-effort rate limit, not an authorization check.
// Never trust proxy headers or store the raw address.
function studiora_contact_turn() {
	$addr = $_SERVER['REMOTE_ADDR'] ?? '';
	$identity = filter_var( $addr, FILTER_VALIDATE_IP ) ? inet_pton( $addr ) : 'unknown';
	$key = 'studiora_contact_' . wp_hash( (string) $identity, 'nonce' );
	if ( false !== get_transient( $key ) ) {
		return false;
	}
	set_transient( $key, 1, 20 );
	return true;
}

function studiora_contact_submit() {
	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
		wp_die( esc_html__( 'This form expects a POST request.', 'studiora-contact' ), '', array( 'response' => 405 ) );
	}
	$id = studiora_contact_return_id( $_POST );
	$nonce = studiora_contact_read( $_POST, 'contact_token', 32 );
	$settings = studiora_contact_settings();
	$honeypot = $_POST['company_website'] ?? '';
	if ( ! $settings['enabled'] || ! wp_verify_nonce( $nonce, studiora_contact_action( $id ) ) || '' !== $honeypot ) {
		studiora_contact_finish( $id, 'retry' );
	}
	$name = sanitize_text_field( studiora_contact_read( $_POST, 'contact_name', 800 ) );
	$email = studiora_contact_read( $_POST, 'contact_email', 254 );
	$message = sanitize_textarea_field( studiora_contact_read( $_POST, 'contact_message', 16000 ) );
	if ( ! preg_match( '/\A.{1,100}\z/u', $name ) || ! is_email( $email ) || ! preg_match( '/\A.{1,2000}\z/su', $message ) ) {
		studiora_contact_finish( $id, 'fields' );
	}

	if ( ! studiora_contact_turn() ) {
		studiora_contact_finish( $id, 'wait' );
	}
	$body = $name . "\n" . $email . "\n\n" . $message;
	$sent = wp_mail( $settings['recipient'], __( 'Website contact form', 'studiora-contact' ), $body );
	studiora_contact_finish( $id, $sent ? 'accepted' : 'retry' );
}

add_action( 'admin_post_studiora_contact_send', 'studiora_contact_submit' );
add_action( 'admin_post_nopriv_studiora_contact_send', 'studiora_contact_submit' );

function studiora_contact_label( $tag, $key, $default ) {
	$label = $tag->get_attribute( $key );
	return is_string( $label ) && '' !== trim( $label ) ? trim( $label ) : $default;
}

function studiora_contact_render( $html ) {
	if ( false === strpos( $html, 'data-studiora-contact=' ) || ! studiora_contact_settings()['enabled'] ) {
		return $html;
	}
	// Core HTML can also hold manually edited markup. Replace only the
	// standalone fallback emitted by Studiora, never its siblings.
	if ( ! preg_match( '~\A\s*<div\b[^>]*>\s*<p>This form is not set up to receive messages yet\.</p>\s*</div>\s*\z~', $html ) ) {
		return $html;
	}
	$tag = new WP_HTML_Tag_Processor( $html );
	if ( ! $tag->next_tag( array( 'tag_name' => 'DIV', 'class_name' => 'studiora-contact' ) ) ||
		'1' !== $tag->get_attribute( 'data-studiora-contact' ) ) {
		return $html;
	}
	$id = (int) get_queried_object_id();
	$anchor = $tag->get_attribute( 'id' );
	$slug = $tag->get_attribute( 'data-privacy-slug' );
	$privacy = is_string( $slug ) && '' !== $slug ? get_page_by_path( $slug ) : null;
	$privacy_url = $privacy && 'publish' === $privacy->post_status ? get_permalink( $privacy ) : '';
	$status = studiora_contact_read( $_GET, 'studiora_contact_result', 12 );
	$messages = array(
		'accepted' => __( 'Your message was accepted by the site’s mail system.', 'studiora-contact' ),
		'fields'   => __( 'Check that your name, email address and message are complete.', 'studiora-contact' ),
		'wait'     => __( 'Please wait a moment before sending another message.', 'studiora-contact' ),
		'retry'    => __( 'The site could not send your message. Refresh this page and try again.', 'studiora-contact' ),
	);
	static $status_printed = false;
	ob_start();
	?>
	<div class="<?php echo esc_attr( (string) $tag->get_attribute( 'class' ) ); ?>"<?php if ( is_string( $anchor ) && '' !== $anchor ) { echo ' id="' . esc_attr( $anchor ) . '"'; } ?>>
		<?php if ( ! $status_printed && isset( $messages[ $status ] ) ) : $status_printed = true; ?>
			<p role="status" tabindex="-1" id="studiora-contact-result"><?php echo esc_html( $messages[ $status ] ); ?></p>
		<?php endif; ?>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<input type="hidden" name="action" value="studiora_contact_send">
			<input type="hidden" name="return_id" value="<?php echo esc_attr( (string) $id ); ?>">
			<input type="hidden" name="contact_token" value="<?php echo esc_attr( wp_create_nonce( studiora_contact_action( $id ) ) ); ?>">
			<p hidden aria-hidden="true"><label>Website<input type="text" name="company_website" value="" tabindex="-1" autocomplete="off"></label></p>
			<p><label><?php echo esc_html( studiora_contact_label( $tag, 'data-name-label', __( 'Name', 'studiora-contact' ) ) ); ?>
				<input type="text" name="contact_name" required maxlength="100" autocomplete="name"></label></p>
			<p><label><?php echo esc_html( studiora_contact_label( $tag, 'data-email-label', __( 'Email', 'studiora-contact' ) ) ); ?>
				<input type="email" name="contact_email" required maxlength="254" autocomplete="email"></label></p>
			<p><label><?php echo esc_html( studiora_contact_label( $tag, 'data-message-label', __( 'Message', 'studiora-contact' ) ) ); ?>
				<textarea name="contact_message" rows="5" required maxlength="2000"></textarea></label></p>
			<?php if ( $privacy_url ) : ?>
				<p><a href="<?php echo esc_url( $privacy_url ); ?>"><?php esc_html_e( 'Privacy policy', 'studiora-contact' ); ?></a></p>
			<?php endif; ?>
			<button class="wp-element-button" type="submit"><?php echo esc_html( studiora_contact_label( $tag, 'data-submit-label', __( 'Send', 'studiora-contact' ) ) ); ?></button>
		</form>
	</div>
	<?php
	return ob_get_clean();
}
add_filter( 'render_block_core/html', 'studiora_contact_render' );
add_action( 'wp_enqueue_scripts', static function () {
	if ( studiora_contact_settings()['enabled'] ) {
		wp_enqueue_style( 'studiora-contact', plugins_url( 'contact.css', __FILE__ ), array(), '0.2.0' );
	}
} );
