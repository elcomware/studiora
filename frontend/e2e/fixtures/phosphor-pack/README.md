# Phosphor Icons Core fixture

The two Regular SVGs and the complete MIT license are unmodified files
from [Phosphor Icons Core](https://github.com/phosphor-icons/core), version
[2.1.1](https://registry.npmjs.org/@phosphor-icons/core/-/core-2.1.1.tgz).
The upstream archive SHA-256 is
`313332be6190b724da24107addd781799b48bf76b13963f24501112ffe1baadd`.
The archive paths are `package/assets/regular/{anchor,compass}.svg`
and `package/LICENSE`. These fixtures are test-only, not a dependency
or part of the built-in icon catalogue.

Studiora currently accepts a batch of compatible local SVG files in
**Icon library → Import SVGs**, not a ZIP, package URL, or automatic update.
For this proof the import filenames include the family and variant, so the
icons are searchable together under **Imported**. The test embeds the upstream
copyright and license as a standalone XML comment in each SVG before upload.
When preparing third-party artwork outside this test, retain the applicable
notices; Studiora does not retrieve or add licenses for you.

The browser test only allows the local Studio origin. It exercises import,
search, selection and reopen; the Go harness checks that both the Static HTML
and WordPress theme ZIPs retain both icons with their original artwork and
complete embedded notice byte for byte. This does not exercise a WordPress
installation or a third-party pack manager.
