# Supplemental deterministic NSIS envelope probe

This is a compile-only experiment with the repository's actual installer script, not a Windows build or a product installer. Signed Debian trixie Linux NSIS `v3.11-1` compiled the exact `project.nsi` (Git blob 59cdee8958f91af6bfe5a85f71d12a1f6c9326e7), `wails_tools.nsh` (f8d181b2cd260d9fee6b223ca4dcb6002b4a17d9) and icon (67028ec18c09bc16187e262600ec9185dc25c2e1). Per-user scope, two independently named directories containing spaces. Both purported app and WebView2 payloads were explicitly labeled synthetic non-executable text bytes. Nothing executed, published or delivered.

| Cross-build control | Result |
|---|---|
| Identical embedded bytes, different mtimes, no SOURCE_DATE_EPOCH | Different whole installers: d5801bdee4e8278f5369d5afc75310da6bd6ab89f3dcbb176be8194c4c088d23 vs ef60c0bde0e0106d4c2d85ad533ba3d641f10d9c0d0fad29fd21f9bd090e2a2e. |
| Same SOURCE_DATE_EPOCH, different embedded file mtimes | Still different. The environment variable alone is insufficient here. |
| Identical file mtimes, no SOURCE_DATE_EPOCH | Whole files matched. |
| Identical fixed file mtimes and identical SOURCE_DATE_EPOCH | All bytes matched, both d5801bdee4e8278f5369d5afc75310da6bd6ab89f3dcbb176be8194c4c088d23; native file identification reports a Windows NSIS self-extracting archive. |

This supports explicitly fixing payload and bootstrapper file mtimes in the final staged package workflow, not just setting the environment variable. The separate PowerShell CRLF checkout experiment remains a distinct source-input proof. The final hosted compiler is pinned **Windows NSIS 3.12.0**, not this Linux 3.11 test. No real Windows build/install/launch, WebView2 handling, byte proof of final distributables, manual M1, or private transfer inferred.
