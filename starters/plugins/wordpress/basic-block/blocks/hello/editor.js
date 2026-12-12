/* Editor side of the hello block. Plain script, no build step: it uses the
   wp.* globals listed in editor.asset.php. */
( function ( blocks, element, blockEditor, components, ServerSideRender, i18n ) {
	var el = element.createElement;
	blocks.registerBlockType( 'studiora-starter/hello', {
		edit: function ( props ) {
			return el(
				'div',
				blockEditor.useBlockProps(),
				el(
					blockEditor.InspectorControls,
					null,
					el(
						components.PanelBody,
						{ title: i18n.__( 'Message', 'studiora-starter' ) },
						el( components.TextControl, {
							label: i18n.__( 'Text', 'studiora-starter' ),
							value: props.attributes.message,
							onChange: function ( v ) {
								props.setAttributes( { message: v } );
							},
						} )
					)
				),
				el( ServerSideRender, { block: 'studiora-starter/hello', attributes: props.attributes } )
			);
		},
	} );
} )( wp.blocks, wp.element, wp.blockEditor, wp.components, wp.serverSideRender, wp.i18n );
