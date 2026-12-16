# Linux DEB deterministic envelope, 2026-12-16

**Scope: synthetic payload only. This is not a Studiora installation, a deliverable, or an alpha gate.**

At source `197ddeb87b31a723fd2b45534a5d0cb352257a58` (tree `4f8d6edbd1cef85b45693640a708f221f25862db`), tested the existing Linux nFPM recipe using Wails CLI 3.0.0 (which pins nFPM 2.44.1). Debian 13 scratch, two independently created directories with exact real repo artwork and recipe, separately generated launchers, and the same 53-byte inert shell fixture standing in for the actual native executable. All source mtimes intentionally differed between directories. Invocations were separated by two seconds.

| Mode | Scratch A SHA256 | Scratch B SHA256 |
| --- | --- | --- |
| default timestamps | `f749f64c41ef2e382d8772214cac73f963a74e016e3a20489e3553a6da9278b6` | `e10d2dad9791607bd011116ca28ab406bba88b990f9d072d3abb136eaa0d30d0` |
| commit epoch | `6a4e7170f23695deed0abe02c56129199b891a560d96b7e3325c1f2371e2aa8c` | `6a4e7170f23695deed0abe02c56129199b891a560d96b7e3325c1f2371e2aa8c` |

Whole-file `cmp` passed only with normalization. This used `SOURCE_DATE_EPOCH=1797459326 TZ=UTC LC_ALL=C.UTF-8 GOARCH=amd64 wails3 tool package -name studiora -format deb -config ./build/linux/nfpm/nfpm.yaml -out <scratch>`. Metadata read back as studiora, amd64, 0.1.1-1, with libgtk-4-1 and libwebkitgtk-6.0-4; package had real launcher identity/icon paths. No package installed or transferred. This removes differing wrapper mtimes as a cause *if input bytes, modes, tool versions and epoch match*. It says nothing about whether two Ubuntu native builds have identical executable bytes, actual package/app launch, WebView2, or private delivery. Apply the previously staged workflow patch only on an approved final source candidate and require the existing real installation receipts. Both source and destination package and installed payload hashes must match before delivery; if not, investigate rather than substituting a merely similar package.
