# Bundled font sources

A design font token can point at one optional locally licensed WOFF2 file
under design/assets. Its existing system font stack remains the fallback.
No external font services are called by the editor or either export.
The current picker binds a regular face; it does not expose separate
variable, weight or italic source settings.

The static target writes one local @font-face with swap behaviour. The
WordPress theme registers the same family and its local file via
theme.json, so editors can select it natively. Both carry the actual font
bytes. Missing font files are reported and fall back to the existing
stack. In-use font assets cannot be deleted. The user must have the
right to package the selected font in a client's site.
