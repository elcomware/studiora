# Full scripted Linux native M1 rehearsal passed

[Diagnostic draft #60](https://github.com/elcomware/studiora/pull/60), head `cb651021bfcd5ed3f8d52e5e5e255a564dc574da`, tree `e7feb3183989c92b6a5c4b43430c521e13c8b6ea`, sole product base `1861bc0635481841136381fb01c0799c3ee841df` with tree `2adea6dc6c3a203d3cc7a69994974383c06ce9da`. [Dedicated actual runner](https://github.com/elcomware/studiora/actions/runs/49936897473/job/153914628307) passed at 00:03 UTC Dec 17. Independently Git-fetched those trees; runner also asserted no changed production files, exact checkout and `vcs.modified=false`.

In one unseeded real native app session under Linux WebKitGTK:
1. GTK native folder chooser selected the exact empty project parent. Started the real Simple Business starter, edited Home in native controls, authored and published a new page and put it under About in the menu.
2. Real guest WordPress served the unchanged Home and published child reachable through its generated menu link. An additional native edit saved revision 5 and refreshed at the same loopback guest address without restarting. The updated Home and linked child were still served; Stop stopped that exact port.
3. Native UI created the actual static HTML, WordPress theme and portable content WXR ZIPs. Local integrity and links passed. Closed normally, reopened the same project in a fresh native app process, recovered the last heading and could select the published child, then closed normally again.
4. The same runner installed the actual theme and portable content archives on fresh stock WordPress using the checked official WordPress Importer 0.9.7. Both the latest edited Home and the native About submenu's published child rendered with no companion assumed.

Exact UI-produced archive SHA256s (labels match runner log, no archive uploaded):
- Static HTML: `8e37bdc1d7e83185137c2c29aecc24eec3f39fcb9d0318d5479cacd8afc4d5a7`
- WordPress content: `430a6595eaa90ab5f4f05d3d21d964711bf2dd286c8c71d8ed256b12d4d96836`
- WordPress theme: `261e9088ac41a45eda01146fa3f184f4469874a57cddc2e0fed1338f92698692`

Do not merge #60, publish any installer or call this a literal manual operator run. This is full **scripted** Linux native rehearsal on that product base. New product changes, the final manually witnessed native session, actual clean Windows/Linux install receipts and exact private package delivery are separate gates.
