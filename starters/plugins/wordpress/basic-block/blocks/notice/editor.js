/* Editor side of the notice block. Plain script, no build step: it uses the
   wp.* globals listed in editor.asset.php. */
( function ( blocks, element, blockEditor, components, i18n ) {
	var el = element.createElement;
	var __ = i18n.__;

	// A new notice starts with an empty paragraph; any block can go inside.
	var TEMPLATE = [ [ 'core/paragraph', {} ] ];

	blocks.registerBlockType( 'studiora-starter/notice', {
		edit: function ( props ) {
			var attributes = props.attributes;
			var blockProps = blockEditor.useBlockProps( { className: 'is-' + attributes.tone } );
			var content = blockEditor.useInnerBlocksProps(
				{ className: 'wp-block-studiora-starter-notice__content' },
				{ template: TEMPLATE }
			);
			return el(
				element.Fragment,
				null,
				el(
					blockEditor.InspectorControls,
					null,
					el(
						components.PanelBody,
						{ title: __( 'Notice', 'studiora-starter' ) },
						el( components.SelectControl, {
							label: __( 'Tone', 'studiora-starter' ),
							value: attributes.tone,
							options: [
								{ label: __( 'Information', 'studiora-starter' ), value: 'info' },
								{ label: __( 'Good news', 'studiora-starter' ), value: 'success' },
								{ label: __( 'Warning', 'studiora-starter' ), value: 'warning' },
							],
							onChange: function ( tone ) {
								props.setAttributes( { tone: tone } );
							},
							__next40pxDefaultSize: true,
							__nextHasNoMarginBottom: true,
						} )
					)
				),
				el(
					'div',
					blockProps,
					el( blockEditor.RichText, {
						tagName: 'p',
						className: 'wp-block-studiora-starter-notice__heading',
						value: attributes.heading,
						allowedFormats: [],
						placeholder: __( 'Heading', 'studiora-starter' ),
						onChange: function ( heading ) {
							props.setAttributes( { heading: heading } );
						},
					} ),
					el( 'div', content )
				)
			);
		},
		// render.php prints the notice. Only the blocks inside it are saved.
		save: function () {
			return el( blockEditor.InnerBlocks.Content );
		},
	} );
} )( wp.blocks, wp.element, wp.blockEditor, wp.components, wp.i18n );
