# 0019: The app is licensed under the AGPL, version 3

**Context.** The repository was public without a licence file, so nobody had
permission to use or change the code. The Linux packages said "MIT", although
no MIT text was ever published.

**Decision.** The app is `AGPL-3.0-only`. Anyone may use, study, change and
share it, and whoever shares a changed version, or offers it over a network,
shares its source too. The README adds a permission for exports: what people
make with Studiora is theirs. Exported files with their own licence notice
keep it.

**Consequences.** The Linux packages name the licence and install its text.
New dependencies must be compatible with the AGPL. Contributions from others
need an agreement on their rights before they are merged.
