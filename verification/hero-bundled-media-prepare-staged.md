# Hero: prepare bundled media before project writes

18 December 2026. Staged only while #116 goes through exact hosted checks. No second product draft.

In the real Chromium Studio and Go asset store, intercepting the bundled cinematic clip with a single 404 previously left an unused 5,932-byte poster in an otherwise empty asset library. The section was not inserted. The red test uses a synthetic blank project and asserts no asset or section is added on the failed attempt. It then retries, saves the section, and requires both expected assets exactly once.

The patch separates media preparation from sequential project uploads. Both bundled files are loaded before any project write, and the existing single design commit, abort behavior and reuse of already imported media are retained. It does not delete any asset and does not claim transactional upload behavior for a project store write failure.

On the exact #115 ordered merge base the fixed suite passed 6/6. Replayed on the independently fetched exact #116 source `2cd0107dc7149aaf88c81c6f3aff2c97539c750d` and matched staged tree `2dea6e4560371803323ecf9520ef1e8c20cba8d3`. Fresh production/typecheck, all 398 Vitest tests, startup budget (179,981 JS gzip / 12,224 CSS) and the full focused Chromium Hero suite passed again (6/6; 19.6 seconds). The native desktop and hosted exact gates have not run for this two-file patch. No changes to an existing user project, no installer, and no alpha acceptance.

[Staged patch](hero-bundled-media-prepare-staged.patch.b64.txt): base64 decode; 4,770 raw bytes SHA256 `0bd9e9d0d6d6beb4e0d9a70e82aaacd19e0fe947945ad038924ce895be2e5070`. After #116 actually merges, independently fetch actual main, replay the patch into its own worktree, and compare the new tree before opening a draft.
