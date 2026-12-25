<?php
/**
 * Draws and delivers forms whose questions the site's editors write. The page
 * keeps each question as a paragraph, so this file turns them into controls.
 */

defined( 'ABSPATH' ) || exit;

const STUDIORA_FORM_INPUTS = array(
	'text'   => 'type="text" maxlength="300"',
	'email'  => 'type="email" maxlength="254" autocomplete="email"',
	'phone'  => 'type="tel" maxlength="40" autocomplete="tel"',
	'number' => 'type="number" step="any"',
	'date'   => 'type="date"',
	'agree'  => 'type="checkbox" value="1"',
);

// The form being rendered: null outside of one.
function studiora_form_state( $change = null ) {
	static $state = null;
	static $count = 0;
	if ( 'open' === $change ) {
		$state = (object) array( 'number' => ++$count, 'fields' => array(), 'thanks' => '' );
	} elseif ( 'close' === $change ) {
		$state = null;
	}
	return $state;
}

function studiora_form_classes( $block ) {
	$classes = $block['attrs']['className'] ?? '';
	return is_string( $classes ) ? preg_split( '/\s+/', $classes, -1, PREG_SPLIT_NO_EMPTY ) : array();
}

function studiora_form_suffix( $classes, $prefix ) {
	foreach ( $classes as $class ) {
		if ( 0 === strpos( $class, $prefix ) ) {
			return substr( $class, strlen( $prefix ) );
		}
	}
	return '';
}

function studiora_form_plain( $html ) {
	return trim( html_entity_decode( wp_strip_all_tags( (string) $html, true ), ENT_QUOTES | ENT_HTML5, 'UTF-8' ) );
}

function studiora_form_words( $key ) {
	$all = array(
		'en' => array(
			'accepted' => 'Thank you. Your message was sent.',
			'fields'   => 'Some answers were missing or not in the right form. Please fill in the form again.',
			'wait'     => 'Please wait a moment before sending another message.',
			'retry'    => 'The message could not be sent. Refresh this page and try again.',
		),
		'fr' => array(
			'accepted' => 'Merci. Votre message a été envoyé.',
			'fields'   => 'Des réponses manquaient ou n’étaient pas valables. Remplissez à nouveau le formulaire.',
			'wait'     => 'Patientez un instant avant d’envoyer un autre message.',
			'retry'    => 'Le message n’a pas pu être envoyé. Actualisez cette page et réessayez.',
		),
		'es' => array(
			'accepted' => 'Gracias. Su mensaje se ha enviado.',
			'fields'   => 'Faltaban respuestas o no eran válidas. Rellene de nuevo el formulario.',
			'wait'     => 'Espere un momento antes de enviar otro mensaje.',
			'retry'    => 'No se pudo enviar el mensaje. Actualice la página e inténtelo de nuevo.',
		),
		'pt' => array(
			'accepted' => 'Obrigado. A sua mensagem foi enviada.',
			'fields'   => 'Faltavam respostas ou não eram válidas. Preencha novamente o formulário.',
			'wait'     => 'Aguarde um momento antes de enviar outra mensagem.',
			'retry'    => 'Não foi possível enviar a mensagem. Atualize a página e tente novamente.',
		),
		'ar' => array(
			'accepted' => 'شكرًا لك. تم إرسال رسالتك.',
			'fields'   => 'بعض الإجابات ناقصة أو غير صحيحة. يرجى ملء النموذج من جديد.',
			'wait'     => 'يرجى الانتظار قليلًا قبل إرسال رسالة أخرى.',
			'retry'    => 'تعذر إرسال الرسالة. حدّث الصفحة وحاول مرة أخرى.',
		),
	);
	$language = preg_match( '/\blang="([a-z]{2,3})\b/i', get_language_attributes(), $match ) ? strtolower( $match[1] ) : 'en';
	return ( $all[ $language ] ?? $all['en'] )[ $key ] ?? '';
}

// What the form asks travels with it, sealed so that a visitor cannot change
// it. Nothing has to be stored, and forms work in pages and templates alike.
function studiora_form_seal( $definition, $id ) {
	return hash_hmac( 'sha256', $id . '|' . $definition, wp_salt( 'nonce' ) );
}

function studiora_form_action( $id ) {
	return 'studiora_form_send_' . (int) $id;
}

add_filter( 'pre_render_block', static function ( $html, $block ) {
	if ( null === $html && 'core/group' === $block['blockName'] && in_array( 'studiora-form', studiora_form_classes( $block ), true )
		&& studiora_contact_settings()['enabled'] ) {
		studiora_form_state( 'open' );
	}
	return $html;
}, 10, 2 );

add_filter( 'render_block_core/paragraph', static function ( $html, $block ) {
	$form = studiora_form_state();
	if ( ! $form ) {
		return $html;
	}
	$classes = studiora_form_classes( $block );
	if ( in_array( 'studiora-form-note', $classes, true ) ) {
		return '';
	}
	if ( in_array( 'studiora-form-thanks', $classes, true ) ) {
		$form->thanks = studiora_form_plain( $html );
		return '';
	}
	if ( in_array( 'studiora-form-submit', $classes, true ) ) {
		return '<div class="wp-block-buttons"><div class="wp-block-button"><button type="submit" class="wp-block-button__link wp-element-button">'
			. esc_html( studiora_form_plain( $html ) ) . '</button></div></div>';
	}
	return $html;
}, 10, 2 );

add_filter( 'render_block_core/group', static function ( $html, $block ) {
	$form = studiora_form_state();
	if ( ! $form ) {
		return $html;
	}
	$classes = studiora_form_classes( $block );
	if ( in_array( 'studiora-field', $classes, true ) ) {
		return studiora_form_field( $form, $html, $block, $classes );
	}
	if ( in_array( 'studiora-choice', $classes, true ) ) {
		return studiora_form_choice( $form, $html, $block, $classes );
	}
	if ( in_array( 'studiora-form', $classes, true ) ) {
		studiora_form_state( 'close' );
		return studiora_form_draw( $form, $html, $block );
	}
	return $html;
}, 10, 2 );

// The block's own opening tag, with its classes and anchor, under another name.
function studiora_form_open_tag( $html, $name = '' ) {
	if ( ! preg_match( '/<([a-z]+)\b([^>]*)>/', $html, $match ) ) {
		return '<div>';
	}
	return '<' . ( $name ?: $match[1] ) . $match[2] . '>';
}

function studiora_form_field( $form, $html, $block, $classes ) {
	$label = '';
	$help = '';
	foreach ( $block['innerBlocks'] as $inner ) {
		$text = studiora_form_plain( $inner['innerHTML'] );
		if ( in_array( 'studiora-field-help', studiora_form_classes( $inner ), true ) ) {
			$help = $text;
		} elseif ( '' === $label ) {
			$label = $text;
		}
	}
	if ( '' === $label ) {
		return '';
	}
	$type = studiora_form_suffix( $classes, 'is-field-' );
	$type = 'long' === $type || isset( STUDIORA_FORM_INPUTS[ $type ] ) ? $type : 'text';
	$required = in_array( 'is-required', $classes, true );
	$at = count( $form->fields );
	$form->fields[] = array( 'label' => $label, 'type' => $type, 'required' => $required );
	$id = 'studiora-form-' . $form->number . '-' . $at;
	$attrs = sprintf( ' id="%s" name="answer[%d]"%s%s', $id, $at, $required ? ' required' : '', '' !== $help ? ' aria-describedby="' . $id . '-help"' : '' );
	$input = 'long' === $type ? '<textarea rows="5" maxlength="4000"' . $attrs . '></textarea>' : '<input ' . STUDIORA_FORM_INPUTS[ $type ] . $attrs . '>';
	$label = '<label class="studiora-field-label" for="' . $id . '">' . esc_html( $label ) . '</label>';
	return studiora_form_open_tag( $html ) . ( 'agree' === $type ? $input . $label : $label . $input )
		. ( '' !== $help ? '<p class="studiora-field-help" id="' . $id . '-help">' . esc_html( $help ) . '</p>' : '' ) . '</div>';
}

// The same markup as the theme's script gives a choice outside of a form.
function studiora_form_choice( $form, $html, $block, $classes ) {
	$question = '';
	$options = array();
	foreach ( $block['innerBlocks'] as $inner ) {
		if ( 'core/list' !== $inner['blockName'] ) {
			$question = '' === $question ? studiora_form_plain( $inner['innerHTML'] ) : $question;
			continue;
		}
		foreach ( $inner['innerBlocks'] as $item ) {
			$text = studiora_form_plain( $item['innerHTML'] );
			if ( '' !== $text ) {
				$options[] = array( $text, studiora_form_classes( $item ) );
			}
		}
	}
	if ( '' === $question || ! $options ) {
		return $html;
	}
	$at = count( $form->fields );
	$form->fields[] = array( 'label' => $question, 'type' => 'choice', 'required' => false, 'options' => array_column( $options, 0 ) );
	$tag = new WP_HTML_Tag_Processor( studiora_form_open_tag( $html, 'fieldset' ) );
	$tag->next_tag();
	$tag->set_attribute( 'data-choice', studiora_form_suffix( $classes, 'studiora-name-' ) );
	$out = $tag->get_updated_html() . '<legend class="studiora-choice-label">' . esc_html( $question ) . '</legend><div class="studiora-options">';
	foreach ( $options as list( $text, $marks ) ) {
		$value = studiora_form_suffix( $marks, 'studiora-value-' );
		$out .= sprintf( '<label class="%s"><input type="radio" name="answer[%d]" value="%s"%s><span>%s</span></label>',
			esc_attr( implode( ' ', array_merge( array( 'studiora-option' ), $marks ) ) ), $at, esc_attr( '' !== $value ? $value : $text ),
			in_array( 'is-chosen', $marks, true ) ? ' checked' : '', esc_html( $text ) );
		if ( '' !== $value ) {
			$form->fields[ $at ]['values'][ $value ] = $text;
		}
	}
	return $out . '</div></fieldset>';
}

function studiora_form_draw( $form, $html, $block ) {
	if ( ! $form->fields || ! preg_match( '~\A\s*(<([a-z]+)\b[^>]*>)(.*)</\2>\s*\z~s', $html, $match ) ) {
		return $html;
	}
	$tag = new WP_HTML_Tag_Processor( $match[1] );
	$tag->next_tag();
	$tag->add_class( 'is-ready' );
	$open = $tag->get_updated_html();
	$id = (int) get_queried_object_id();
	$result = (string) $form->number === studiora_contact_read( $_GET, 'studiora_form', 4 ) ? studiora_contact_read( $_GET, 'studiora_form_result', 12 ) : '';
	$words = studiora_form_words( $result );
	if ( 'accepted' === $result && '' !== $form->thanks ) {
		$words = $form->thanks;
	}
	$anchor = 'studiora-form-' . $form->number . '-result';
	$status = '' !== $words ? '<p role="status" tabindex="-1" id="' . $anchor . '">' . esc_html( $words ) . '</p>' : '';
	if ( 'accepted' === $result ) {
		return $open . $status . '</' . $match[2] . '>';
	}
	$name = $block['attrs']['metadata']['name'] ?? '';
	$definition = base64_encode( (string) wp_json_encode( array(
		'name' => is_string( $name ) ? $name : '', 'number' => $form->number, 'fields' => $form->fields,
	) ) );
	return $open . $status . '<form class="studiora-form-body" method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '">'
		. '<input type="hidden" name="action" value="studiora_form_send">'
		. '<input type="hidden" name="return_id" value="' . $id . '">'
		. '<input type="hidden" name="contact_token" value="' . esc_attr( wp_create_nonce( studiora_form_action( $id ) ) ) . '">'
		. '<input type="hidden" name="definition" value="' . esc_attr( $definition ) . '">'
		. '<input type="hidden" name="seal" value="' . esc_attr( studiora_form_seal( $definition, $id ) ) . '">'
		. '<p hidden aria-hidden="true"><label>Website<input type="text" name="company_website" value="" tabindex="-1" autocomplete="off"></label></p>'
		. $match[3] . '</form></' . $match[2] . '>';
}

function studiora_form_finish( $id, $number, $result ) {
	$url = $id && 'publish' === get_post_status( $id ) ? get_permalink( $id ) : '';
	$url = add_query_arg( array( 'studiora_form' => $number, 'studiora_form_result' => $result ), $url ?: home_url( '/' ) );
	nocache_headers();
	wp_safe_redirect( $url . '#studiora-form-' . $number . '-result', 303 );
	exit;
}

// The answer as it goes in the message, or null when it cannot be accepted.
function studiora_form_answer( $field, $answers, $at ) {
	$long = 'long' === $field['type'];
	$raw = $answers[ $at ] ?? '';
	if ( ! is_string( $raw ) || strlen( $raw ) > 40000 ) {
		return null;
	}
	$value = studiora_contact_read( $answers, $at, 40000 );
	$value = $long ? sanitize_textarea_field( $value ) : sanitize_text_field( $value );
	if ( '' === $value ) {
		return $field['required'] ? null : '–';
	}
	if ( ! preg_match( '/\A.{1,' . ( $long ? 4000 : 300 ) . '}\z/su', $value ) ) {
		return null;
	}
	switch ( $field['type'] ) {
		case 'email':
			return is_email( $value ) ? $value : null;
		case 'phone':
			return preg_match( '/\A[\p{Nd} +().\/x-]{3,40}\z/iu', $value ) ? $value : null;
		case 'number':
			return is_numeric( $value ) ? $value : null;
		case 'date':
			return preg_match( '/\A(\d{4})-(\d\d)-(\d\d)\z/', $value, $d ) && checkdate( (int) $d[2], (int) $d[3], (int) $d[1] ) ? $value : null;
		case 'agree':
			return '1' === $value ? '✓' : null;
		case 'choice':
			$value = $field['values'][ $value ] ?? $value;
			return in_array( $value, $field['options'], true ) ? $value : null;
	}
	return $value;
}

function studiora_form_submit() {
	if ( 'POST' !== ( $_SERVER['REQUEST_METHOD'] ?? '' ) ) {
		wp_die( esc_html__( 'This form expects a POST request.', 'studiora-contact' ), '', array( 'response' => 405 ) );
	}
	$id = studiora_contact_return_id( $_POST );
	$definition = studiora_contact_read( $_POST, 'definition', 100000 );
	$sealed = '' !== $definition && hash_equals( studiora_form_seal( $definition, $id ), studiora_contact_read( $_POST, 'seal', 64 ) );
	$form = $sealed ? json_decode( (string) base64_decode( $definition, true ), true ) : null;
	$number = is_array( $form ) ? (int) $form['number'] : 1;
	$settings = studiora_contact_settings();
	if ( ! is_array( $form ) || ! $settings['enabled'] || '' !== ( $_POST['company_website'] ?? '' )
		|| ! wp_verify_nonce( studiora_contact_read( $_POST, 'contact_token', 32 ), studiora_form_action( $id ) ) ) {
		studiora_form_finish( $id, $number, 'retry' );
	}
	$answers = isset( $_POST['answer'] ) && is_array( $_POST['answer'] ) ? $_POST['answer'] : array();
	$body = '';
	$headers = array();
	foreach ( $form['fields'] as $at => $field ) {
		$answer = studiora_form_answer( $field, $answers, $at );
		if ( null === $answer ) {
			studiora_form_finish( $id, $number, 'fields' );
		}
		if ( 'email' === $field['type'] && is_email( $answer ) && ! $headers ) {
			$headers[] = 'Reply-To: ' . $answer;
		}
		$asked = $field['label'] . ( preg_match( '/[?:؟]\z/u', $field['label'] ) ? '' : ':' );
		$body .= $asked . ( 'long' === $field['type'] ? "\n" . $answer . "\n\n" : ' ' . $answer . "\n" );
	}
	if ( ! studiora_contact_turn() ) {
		studiora_form_finish( $id, $number, 'wait' );
	}
	$subject = sanitize_text_field( $form['name'] );
	$sent = wp_mail( $settings['recipient'], '' !== $subject ? $subject : __( 'Website form', 'studiora-contact' ), $body, $headers );
	studiora_form_finish( $id, $number, $sent ? 'accepted' : 'retry' );
}

add_action( 'admin_post_studiora_form_send', 'studiora_form_submit' );
add_action( 'admin_post_nopriv_studiora_form_send', 'studiora_form_submit' );
