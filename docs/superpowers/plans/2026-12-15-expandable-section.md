# Expandable section

A native disclosure with an editable toggle label, optional open-by-default
setting and ordinary nested content blocks. Use Insert → Details → Add
Expandable section and the Inspector's standard Content fields. Use the
existing palette and localization, and don't add a parallel rich-text editor
or a JavaScript-controlled visitor widget.

- HTML and canvas source render a native details/summary pair and preserve
  the authored default; the editing canvas expands it so the author can
  select its children. Read-only previews let the summary toggle natively.
- WordPress/WooCommerce use native core/details and nested blocks. The
  showContent attribute and open markup must agree. Drupal still exports the
  theme, not page content. New fields must round-trip through autosave.
- Contract tests cover HTML and WordPress (including the collapsed and open
  variants); Chromium covers adding and editing nested content, same-document
  editing, source and the scriptless keyboard toggle on a static export.
- Verify native block parsing and the actual front end on the stock WordPress
  fixture. An editor save/reopen is separate evidence.
