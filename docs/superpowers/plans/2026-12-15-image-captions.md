# Figure with caption

Treat an image with a nonblank caption as a figure, not as a second element
type. The optional Caption field sits next to Alternative text in Content,
uses the same inspector field and autosave path, and uses existing French
localization. Existing images need no migration. Captions are plain text,
visible to visitors and distinct from alternative text.

1. Extend the image vocabulary with the optional caption. In HTML wrap it in
   one selectable figure, with a plain-text figcaption; leave existing image
   markup unchanged when the caption is empty. Keep the media width on the
   image. The figure owns the style class, anchor and authoring marker, so
   layout and visibility apply to both image and caption.
2. In WordPress keep the native Image block and use its expected
   wp-element-caption figcaption in the same block, including its portable
   WXR export. WooCommerce inherits the WordPress export. Drupal continues
   to disclose only the existing theme export, not content installation.
3. Verify old and new markup, escaping, selection, distinct alt text, save/reopen,
   clear-caption/undo, page source and native WordPress import. Caption
   text can wrap without adding a second layout control.
