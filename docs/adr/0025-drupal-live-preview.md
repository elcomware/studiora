# 0025: Drupal's live preview runs in the WordPress preview's engine

**Context.** A project whose home CMS is Drupal needs a real Drupal without
asking for PHP, a database or a web server. Studiora already runs WordPress
that way (ADR 0003): PHP in WebAssembly with SQLite, on Node.js or in Docker.

**Decision.** `playground.Runtime` takes a `Kit`, which says what is special
about a CMS: what to download, mount and run. Without a kit it runs WordPress
as before. The Drupal kit is `targets/drupal/preview`.

- The archive drupal.org publishes is downloaded once, checked against a
  SHA-256 in the code and shared by all projects. Its own tests are left out.
- Two things in Drupal's code do not work in this PHP: fibers stop it, and it
  calls itself a command line tool, for which Drupal has no sessions. While
  unpacking, these uses are pointed at small stand-ins. This copy is only ever
  used for the preview; exports are tested on an untouched Drupal.
- One worker answers all requests, and SQLite runs without file locks. With
  several workers its file was damaged within a few page views, and on Windows
  the engine's file locks hung a preview that was started a second time. Until
  Drupal is prepared, requests get a "starting" answer, so nothing else ever
  uses the database at the same time.
- A private module takes in each new build with the exported importer, so the
  preview also exercises the export. The design wins over changes made in the
  preview. The site opens as visitors see it, and `/admin` opens signed in.
- Drupal cannot change the language a page was first written in. When the
  main language changes, the preview starts again from the empty Drupal it
  kept. Things added by hand in the preview are lost then.

**Consequences.** A new Drupal version needs its checksum in `core.go` and a
run of `tests/live`. Each project's preview keeps about 10 MB; the shared copy
takes about 115 MB. The preview collects mail instead of sending it.
