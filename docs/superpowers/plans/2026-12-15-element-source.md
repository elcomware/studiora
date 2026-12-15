# Element source and site code

The Inspector's Source button opens a read-only snapshot of the selected element from the current HTML canvas renderer. Show the generated element markup, the canvas stylesheet, and the project's custom CSS separately. The stylesheet is page-wide, not a list of computed styles or a promise of identical CMS output. If no current rendering exists for the selected path, show that state rather than supplying stale source. Never insert code into the editor document as active markup.

General → Code remains the site-wide authoring location for Custom CSS and Custom JavaScript. Link to those existing fields from the source dialog, retain the design model and its save validation, and state where scripts do and do not run. Do not clone the fields or introduce a second way of saving them. Existing Drupal exports do not include this custom code.

## Checks
1. Go-backed Playwright: open an element’s source after changing its width; verify the HTML tag, generated CSS, and removal of internal selection markers. Closing must restore focus and keep the iframe and selection.
2. Reach site CSS and JavaScript from source. Confirm persisted CSS affects the canvas and that JavaScript remains inert there across reload.
3. Check existing static HTML and WordPress/WooCommerce asset tests and Drupal omission. Keep the existing canvas sandbox unchanged, and preserve keyboard and French UI behavior.
4. Continue semantic insertion (Figure and Expandable section) independently. Before adding an editable Custom HTML block, define validation, inert previews, round-trip behavior and the exporter support matrix. Do not treat editing generated HTML as a way to change the structured document.
