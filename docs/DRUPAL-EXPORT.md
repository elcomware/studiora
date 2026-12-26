# Export a website or theme for Drupal

In Studio, choose **File → Export → Drupal**. It works for a website or theme
project whatever its home CMS is, and changes nothing in the project.

A **website** gives two archives; a **theme** project only the first:

- `<name>-drupal-theme-<version>.zip`: the look. Page layouts as Twig
  templates, one region for each header, footer or other shared part, the
  styles, scripts, fonts and pictures.
- `<name>-drupal-content-<date>.zip`: a module that brings the pages, menus
  and files into Drupal as Drupal's own content.

## Live preview

Choose **Drupal** under *Preview and default export* in New project. **Live
preview** then runs the project in a real Drupal 11.5 on your computer. It
needs Node.js 24.18 or newer, or Docker. The first start downloads Drupal (24
MB) and takes about half a minute; later ones take a few seconds.

- Saved changes show when you load a page again.
- The site opens as visitors see it. **Drupal dashboard**, beside the preview
  buttons, opens its administration, already signed in.
- The design wins: changes made in the preview's Drupal to pages, menus and
  shared areas last until the next saved change in Studiora.
- The preview sends no mail. See [ADR 0021](adr/0021-drupal-live-preview.md).

## Install

1. Extract the theme into Drupal's `themes` folder and the other one into its
   `modules` folder.
2. Open **Extend**, tick the website's module and install it. It switches the
   theme on, brings the content in and, on a Drupal without content, sets the
   front page.

It needs no other modules. It runs on every Drupal that still gets updates:
11.4, 11.5 and 12.0.

## What Drupal says about it

**Appearance** shows the theme with a picture, its version, a description and
its author. The picture is the one from Website settings, or one Studiora draws
from the home page. Author and version come from Website settings too.

**Extend** shows the module with its version, description and author. Its
**Help** link leads to the pages, shared parts and menus. Drupal shows no
picture for a module, and has no field for an author, so the name ends the
description and is also in `composer.json`.

## What it becomes

| In Studiora | In Drupal |
|---|---|
| Page | A *Basic page* with one text item per section, under **Content** |
| Page settings | Fields of the page: layout, what it belongs to, search title and description, picture for shared links, keep out of search engines |
| Header, footer and other shared parts | Blocks, under **Content → Blocks** |
| Menu | A menu, under **Structure → Menus** |
| Translated page | A Drupal translation of the page |
| Pictures and downloads | Files in Drupal's public files |
| Contact form | Drupal's Contact form, sent to the site's email address |

Text is edited in Drupal's own editor, which shows the section in the
website's look. A section with a slideshow, form, choice, map or outside video
opens as code instead, because the editor would change its markup.

The website belongs to Drupal after that. The module can be uninstalled and
everything stays.

## Bring in a newer export

Replace both folders, then choose **Configuration → System → (the website's
name) → Update the website**. Pages, menus and shared parts that were changed
in Drupal stay as they are and are named, unless you tick the box to replace
them.

## Not included

- Articles: layouts for lists of articles and single articles are left out.
- Shop, product, cart and checkout layouts.
- A form of your own questions opens the visitor's email app, as on a static
  site. It does not send through Drupal.
- Menus and shared parts have one version for all languages.
- Drupal 12 no longer brings the Contact module. Until it is added from
  drupal.org, a contact form shows a note instead.
- Editing in Drupal does not flow back into Studiora.

## For developers

`internal/adapters/targets/drupal` asks the static renderer to take the site
apart (`html.TakeApart`), so both exports share their markup and styles. Where
Drupal knows better, the markup holds a word such as `[studiora-menu|…]`, which
the theme's `includes/Fill.php` fills. `content/src/Importer.php` writes the
content. See [ADR 0020](adr/0020-drupal-content-module.md).

`go test -tags fresh_drupal ./tests/drupal` checks an export on a disposable
Drupal; `.github/workflows/fresh-drupal.yml` shows how to make one.
