=== Studiora Starter ===
Tags: block, notice
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 0.1.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A plugin made with Studiora. It adds one block, a notice with a heading and any content inside it.

== Description ==

Each folder in blocks/ with a block.json is registered as a block. There is no build step: edit a file and reload.

* blocks/notice/block.json: the block's name, settings and files.
* blocks/notice/editor.js: how it looks and is edited in the block editor.
* blocks/notice/render.php: what visitors get.
* blocks/notice/style.css: its look, in the editor and on the site.

To add a block, copy blocks/notice, then change the folder name, the "name" and "title" in block.json, the block name in editor.js and the class names in render.php and style.css.

== Changelog ==

= 0.1.0 =
* First version.
