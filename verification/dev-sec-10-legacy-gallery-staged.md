# DEV-SEC-10 • Legacy Gallery replacement, staged only

18 December 2026. This is the first bounded non-Hero same-category replacement proof, not a completed story or a source PR. A legacy Gallery using the known generated columns can opt into an existing Gallery layout. Known photo and caption roles carry over. The existing heading, direct links, alt, anchors and asset paths remain; bare authored captions map to the image caption only when lossless. Mixed/styled wrappers, edited hidden samples, conflicting captions, duplicate or external photos, malformed slots and empty samples do not convert. The user can still change an ordinary frame. No hidden media copy, private tray claim, new schema or target parity. Static HTML uses its existing Gallery; WordPress preserves editable native image blocks; Drupal still does not import page content.

## Verified locally, not on a released installer

- Exact base `3c29b431741c9a6492ced0a3c80b2380ec8c3227`; independently reapplied tree `e4d8b966adb00c16cad098079d556f30a0c097ff`. [Five-file archived source patch](dev-sec-10-legacy-gallery-staged.patch.gz.b64.txt) blob `eff2aceec70c1f58122bab7365a06d9e8765f818`, 28,793 decoded bytes, SHA-256 `ab6cad6663de3aee8f7831eda1a1a622803a045715449408d60e6e3f0a6e5e2a`. Decode with `base64 -d | gzip -dc`; use `git apply --index` only after verifying base and tree. Independently reapplied on #114's true tree (pending) and matched combined tree `6cc9ba74cb81dc4aa4f98c6c21b3be2a914afc81`; this is transport, not separate release evidence. Recheck exact new main before any source PR.
- Legacy matcher red first because no feature; green all six plus 23 section-model cases. Real browser red initially missing the conversion checkbox. New test passed in real Chromium and actual WPE WebKit 2405 using the Go bridge and disposable saved project; English preview with no write, Cancel unchanged, French keyboard Apply, one Undo/Redo, true reopen, both photos/link/anchor/captions. Existing Gallery and Section Library Chrome checks passed with the new case, 4/4.
- Full 398 Vitest, full Go server tests, typecheck, frozen production bundle (179,993 of 180,000 initial gzip JS; 12,224 CSS) and isolated unmodified strict Chrome profiles passed (typing visible/render/main-thread 22.4/28.6/0 ms; 1000-page heading 524 ms). Seven bytes of build headroom; do not add eager messages or relax budget. New copy stays in existing lazy dialog, no new stylesheet.
- Separate actual Go target compilation of old and converted authored sample showed two photos and captions plus existing heading/link in each output exactly once (visible captions counted separately from accessible names). Converted Static HTML has native filmstrip hooks. WordPress WXR has two ordinary native image blocks with captions and retains anchor/link; there is no claim of native WordPress filmstrip behavior or install parity across targets.
- #114 stays the sole ordinary source draft. No Gallery branch, release, Windows/Linux installer or manual M1 claim. Use this proof to prioritize the scoped local improvement after #114; broader slot matching and tray remain open.

# Legacy Gallery upgrade: one existing Section Library task

Reference: SectionLibraryTool Hero Body explicit checkbox, section-library-note
hint, galleryLayout select, preview iframe and ToolDraftActions Apply/Cancel.
No new window, no global preferences, no CSS or icon family, no startup i18n
additions. Draft control is local to this lazy dialog. Use typed useText locale
with short EN/FR copy beside the checkbox. Render the reason if conversion is
refused; keep normal arrangement changes available. Never enable/discover
conversion for an already managed Gallery or another category.

Preserve header/lead, direct custom siblings (including links) and complete
image source/alt/caption/anchor. Only known legacy wrappers can be replaced;
unknown/ambiguous/styled wrappers, duplicate local assets and caption conflicts
remain unchanged. Preview opt-in always starts unchecked, selecting nothing or
Cancel makes no write, and Apply recomputes from the exact node guard already
used for section arrangement. Convert once, one undo/redo, reopen, no duplicates.
Standalone tests seed fictional media and legacy nodes in a real disposable
project, travel through true UI and compare actual project revision before Apply.
Include narrow French keyboard and browser rendered checked mode. Static HTML
uses its existing gallery, WordPress uses ordinary editable images; no claim
that Drupal imports content or that all slot types have private holding support.


## Actual installed WordPress fallback

Disposable stock WordPress 7.2/PHP 8.4.28, pinned Importer 0.9.7 and real WP-CLI imported the exact upgraded authored tree's WXR with its two managed PNGs. Real anonymous route returned 200 with expected heading, photos, caption and link. Actual native WordPress browser editor read two valid `core/image` blocks with installed local URLs, updated one caption through its own save command and reopened. The second caption, both alt values, local anchor and existing link persisted. This confirms native image editing, not a WordPress filmstrip, a live website, Woo parity or final packaging. Initial disposable VM disk failure was before the import and recovered by discarding only this experiment's finished download caches, not by altering the app or fixture.

```json
{
  "wp": "7.2",
  "php": "8.4.28",
  "chrome": "158.0.8127.0",
  "guestStatus": 200,
  "before": [
    {
      "valid": true,
      "alt": "Workshop picture",
      "caption": "First &lt;authored&gt; caption",
      "url": "http://127.0.0.1:9630/wp-content/uploads/2000/01/photo-first.png",
      "anchor": "gallery-photo-first"
    },
    {
      "valid": true,
      "alt": "Outdoor picture",
      "caption": "Second &amp; conserved plain caption",
      "url": "http://127.0.0.1:9630/wp-content/uploads/2000/01/photo-second.png",
      "anchor": "gallery-photo-second"
    }
  ],
  "after": [
    {
      "valid": true,
      "alt": "Workshop picture",
      "caption": "Caption changed in the stock WordPress editor",
      "url": "http://127.0.0.1:9630/wp-content/uploads/2000/01/photo-first.png",
      "anchor": "gallery-photo-first"
    },
    {
      "valid": true,
      "alt": "Outdoor picture",
      "caption": "Second &amp; conserved plain caption",
      "url": "http://127.0.0.1:9630/wp-content/uploads/2000/01/photo-second.png",
      "anchor": "gallery-photo-second"
    }
  ],
  "authoredAnchorAndLinkPersisted": true
}
```
