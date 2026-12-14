# Export a visual theme for Drupal 11

In Studio, choose **File → Export → Drupal** for a site or theme project.
Studiora builds one installable theme archive. Exporting does not change the
project's home CMS or start a second local server.

The archive contains a Twig page shell, Drupal theme metadata, theme
regions, local media/fonts used by the stylesheet, and the visual tokens
from the design. Theme appearance will depend on the Drupal blocks and
content that actually occupy those regions. It does not convert WordPress
blocks, page content, menus, custom JavaScript, modules or a database.

Extract the archive into your Drupal project's custom themes location.
Enable the machine-name theme in **Appearance** and use **Block layout**
to assign existing site blocks to the header, primary menu, main content,
sidebar and footer. Make and republish content in Drupal itself. On a
newer Standard install without a Basic page type, install the core Page
content type recipe if the site needs one.
