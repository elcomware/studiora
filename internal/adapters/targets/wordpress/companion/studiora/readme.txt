=== Studiora Companion ===
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 0.3.0
License: GPLv2 or later

Connects a local WordPress preview site to the Studiora desktop app.

== Description ==

Studiora mounts this plugin into the local WordPress it runs for a project's
live preview. It adds a status endpoint (studiora/v1/status) for the app and,
on the preview site only, keeps the site's pages in step with the design
(wp-content/studiora-content/pages.json).

Themes and plugins exported by Studiora never need it: they install on a
fresh WordPress on their own.
