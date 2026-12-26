# 0020: A module brings a website's content into Drupal

**Context.** A Drupal theme can't carry pages. Drupal has no import format in
core that keeps menus, files, translations and later edits: default content in
recipes is read once and has no update. The content should stay editable with
what a stock Drupal has.

**Decision.** A website exports a theme and a content module
([0005](0005-theme-and-content-export-separate.md)). The module's PHP is the
same for every site; its data is `content/site.json`. Installing it creates
ordinary Drupal content. It keeps a fingerprint of what it wrote, so a later
import leaves alone what people changed.

A page is a Basic page with one text item per top-level section, in the markup
of the static export. Paragraphs, Layout Builder and Canvas were left out: the
first is not in core, and the others would need every element of the design as
a component of its own. The text editor keeps the markup of ordinary sections;
sections it would change are edited as code.

What Drupal knows (menus, names, page title, breadcrumbs, languages, forms) is
marked in the markup and filled by the theme when a page is shown.

**Consequences.**
- One renderer: a change to an element reaches both exports.
- The theme works without the module, and the site without the module after
  the import.
- Text formats of the sections allow all HTML. Only people who may already
  write any HTML get them.
- Articles and shops need their own work.
