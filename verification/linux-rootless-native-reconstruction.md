# Native Linux reproduction, bounded actual build proof

## Two clean workspaces, matching locally
Source #57 branch `d5974ae715adfdda4384dee3e34d3af3fcd8e1a3`, tree `9dff41f1ab96a0fc277efaee0aefc022427abc49`. Actual Ubuntu 24.04.5 amd64 root filesystem from the [signed Ubuntu Base image](https://cdimage.ubuntu.com/ubuntu-base/releases/24.04/release/) in an isolated unprivileged namespace, no change to the host. GCC 13.3.0 (13.3.0-6ubuntu2~24.04.2), binutils 2.42, glibc 2.39-0ubuntu8.13, GTK 4.14.5, WebKitGTK 2.52.6-0ubuntu0.24.04.2, GLib 2.80.0, Go 1.26.12, Bun 1.4.5, Wails CLI 3.0.0 and nFPM 2.44.1. Actual linked C probe resolved GTK and WebKitGTK; namespace cannot fully configure service accounts, so do not claim a normal Ubuntu install or launch.

Full actual CGO-enabled native compilation and real DEB packaging, two independent clean source paths and Go build caches, same `SOURCE_DATE_EPOCH=1797461385`, trimmed release flags and pinned dependencies. Both had `vcs.modified=false` and matched:
- Native executable: `7ce1a5e484d7ef30bb8b9a60a19d239e12d9cb5b4270fcc4fa1777e76050380e`.
- Whole unsigned DEB: `3d001573f7b63e9f0d16255babf5acb85cf59559a0db2ed2892bab87ffdd876e`.
- Both verified identical via whole-file `cmp`; metadata studiora, amd64, 0.1.1-1, libgtk-4-1 and libwebkitgtk-6.0-4.
- This local pair ran frontend shebangs through Bun's Node emulation. It proves repeatability for those inputs, not hosted equivalence.

## Historical actual installed runner comparison
For historical exact source `06aac9d759855c15452ff1c97c53154bb0e7f99c`, the [real historical runner](https://github.com/elcomware/studiora/actions/runs/49829678382/job/153533968464) installed binary SHA256 is `60e2133b2491d004827b0fbcb6fedcc01eee2b60b18f7ccfce6e16aebfa56018`. The local emulated-Node build gave `52e6b8ad8bcc53ffa743fe974568928057864a9d255fa59310c431262be905a6`. It also had different compiled JS asset names; matching runner working path and CI flags did not change them.

Adding the runner image's documented actual Node 22.23.5 ahead of Bun (retaining Bun 1.4.5 and the frozen lockfile) matched the hosted build's observed `index-q45INd9q.js` and `SectionLibraryTool-B3A4aQmJ.js` filenames. This narrows a genuine frontend input discrepancy; filename agreement is not full frontend receipt agreement. The native executable still differed: `a9cd0dbd929588ea9ceee676f7f9ce88c935850b7c5b3bd856ceb76975beee71`. Do not assume the remaining difference is exclusively the C toolchain. No historical hosted desktop fixture was modified or rerun.

## Repeat with actual Node pinned
Repeated the two #57 builds with actual Node 22.23.5, the pinned Bun/Go/Wails toolchain, separate source and build caches and the same commit epoch. Both actual native executable files matched `4dd02c2904180b4b72a3e703aec159012441d94c2d4153b5908f56e068d2cd81`; both actual unsigned DEBs matched `96213fc97ca61fa8c39996f0e17457abaab924953c9da8f729a27f6275ba293f`, confirmed byte-for-byte by `cmp`. Still a locally reproducible trial, not a matching final hosted install or private package delivery.

## Staged package workflow, not applied
`verification/private-deterministic-packaging-with-node-staged.patch.txt` at `fbb933c120db5e7bf8700268603f41b5a7d60c7f` supersedes the older raw packaging patch, includes pinned actual Linux Node and a sorted embedded-file-manifest digest, and retains the older staged Windows timestamp/repeat-setup changes. Exact patch blob `8188b39b43fdda41716f672f5cc5b1a02779a091`. YAML and Linux Bash syntax checked and digest command exercised. Windows PowerShell and both actual installed workflows still need evaluation on exact final source. No artifact upload added and no executable or package published. Private delivery still needs fully matching package bytes and genuine install/reopen receipts.
