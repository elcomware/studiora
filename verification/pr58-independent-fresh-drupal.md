# PR #58 fresh Drupal theme verification

The stylesheet and Chromium spec are outside the existing Fresh Drupal Actions path filters. No filter changed. This is separate, real local proof, **not** a claim that hosted Drupal ran for #58.

| Exact Git source | Exact rendered source tree | TestThemeOnInstalledDrupal |
| --- | --- | --- |
| Branch `d039fd694245acbe8dd2bbb430ea457980d58d5f` | `e4dc60da25e04aa29e430fb43e82bef296dda155` | PASS 3.08 s |
| PR merge ref `7d28dfb1d2b21029bcca97c055bb72b0132f6da3` | `e4dc60da25e04aa29e430fb43e82bef296dda155` | PASS 3.95 s |

Provisioned two separate newly installed Drupal 11.5.0/Drush 13.8.1 loopback sites with their own SQLite databases and Basic page recipe, using signed Debian scratch PHP packages and pinned Composer 2.9.8. Each real visitor received the independently built active theme, native page, menu and design CSS. The repository's unchanged fresh test confirmed Drupal's theme-only omission of authored page content. No parity for the overlapping page block is claimed.

Use this proof only while the guarded exact head and merge tree above remain unchanged. It does not replace hosted browser, stock WordPress/Woo, native desktop, release, actual installer or manual M1 checks.
