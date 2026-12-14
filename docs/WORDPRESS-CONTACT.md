# Contact forms on WordPress

1. In Studiora, use **Elements → Contact → Contact form**. The inspector
   lets you change field labels, button text and the optional privacy-page
   link. The canvas shows the form but never sends messages.
2. Export to WordPress. Install the theme and import the content as usual.
   Install the additional plugin ZIP in **Plugins → Add Plugin → Upload
   Plugin**, then activate **Studiora Contact**. This is not the Studiora
   desktop preview companion.
3. Go to **Settings → Studiora Contact**. Enter the receiving email,
   turn on delivery and save. Test from a signed-out browser and check
   the recipient inbox before launch.

Messages use WordPress's own mail configuration, which must already work.
Acceptance means the local mail system accepted the request, not that
the message reached the inbox. The plugin does not keep an inbox or
message archive. It uses a honeypot and a brief per-address limit,
not a third-party CAPTCHA. It stores a short-lived keyed identifier for
that limit, not the raw address. Mail providers and other installed
plugins may have their own logs and retention.

Exclude contact pages from long-lived full-page caching so WordPress
form tokens do not expire in the cached response. Turning off delivery
or deactivating the plugin keeps all content and stops new submissions.
A static HTML export and the local Studio live preview show a delivery
notice and do not accept submissions.
