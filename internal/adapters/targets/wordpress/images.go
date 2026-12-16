package wordpress

import (
	"fmt"
	"strings"

	"studiora/internal/domain/export"
)

// ImageExportWidths asks for intrinsic sizes only. WordPress owns attachment
// srcset generation and loading priority; the theme doesn't add a second set.
func (Target) ImageExportWidths() []int { return nil }

func themeImageSizesPHP(images map[string]export.Image) string {
	var table strings.Builder
	for _, name := range sortedKeys(images) {
		im := images[name]
		if themeAsset("assets/"+name) == "" || im.Width < 1 || im.Height < 1 {
			continue
		}
		fmt.Fprintf(&table, "\t\t\t%s => array( %d, %d ),\n", phpQuote(name), im.Width, im.Height)
	}
	if table.Len() == 0 {
		return ""
	}
	// Scope to known theme assets and modify render output only. Do not change
	// the saved core/image markup or touch Media Library/remote images.
	return `add_filter( 'render_block_core/image', function ( $block_html ) {
	if ( ! class_exists( 'WP_HTML_Tag_Processor' ) || is_admin() ) {
		return $block_html;
	}
	static $sizes = null;
	if ( null === $sizes ) {
		$sizes = array();
		$files = array(
` + table.String() + `		);
		foreach ( $files as $file => $size ) {
			$sizes[ get_theme_file_uri( 'assets/' . $file ) ] = $size;
		}
	}
	$tag = new WP_HTML_Tag_Processor( $block_html );
	if ( ! $tag->next_tag( 'IMG' ) ) {
		return $block_html;
	}
	$src = $tag->get_attribute( 'src' );
	if ( ! is_string( $src ) || ! isset( $sizes[ $src ] ) ) {
		return $block_html;
	}
	if ( null === $tag->get_attribute( 'width' ) && null === $tag->get_attribute( 'height' ) ) {
		$tag->set_attribute( 'width', (string) $sizes[ $src ][0] );
		$tag->set_attribute( 'height', (string) $sizes[ $src ][1] );
	}
	if ( null === $tag->get_attribute( 'decoding' ) ) {
		$tag->set_attribute( 'decoding', 'async' );
	}
	return $tag->get_updated_html();
}, 15 );
`
}
