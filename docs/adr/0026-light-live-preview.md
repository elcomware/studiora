# 0026: Studiora prepares WordPress itself, once, and previews run light

**Context.** A live preview failed after three minutes without a word: the
Playground CLI had asked wordpress.org for WordPress and nothing arrived. The
CLI waits five minutes for an answer and says nothing meanwhile. It also
unpacked the whole archive into a temporary folder at each start, ran three to
six PHP workers of about 200 MB each, and was started through npx, which asks
npm's server each time and stays in memory. After a crash of Studiora the
preview went on running, unseen, with its database open.

**Decision.** The preview's engine stays (ADR 0003). What surrounds it changes:

- For a fixed WordPress version, Studiora downloads the archive. After 30
  seconds without data it tries again, four times in all, and goes on from what
  has arrived, also at the next start. An archive kept by an earlier start is
  used without a download.
- WordPress is unpacked once per computer. Its files are read-only and mounted
  one by one into each site, so `wp-config.php` and the like stay the site's
  own. A new project gets the stock themes and plugins in its `wp-content`.
  The companion plugin turns off updates of WordPress itself: the project names
  the version.
- Two workers. One is too few, because WordPress also asks itself for pages.
  In our measurements a third made no page load faster. Redis and Memcached,
  which a preview has no server for, are left out. Drupal keeps one worker
  (ADR 0025).
- Once npx has installed the CLI, Node.js runs it directly.
- Studiora holds the CLI's standard input open. When Studiora ends, however it
  ends, the system closes it and the CLI exits. This does not cover Docker,
  where the next start of the same project removes the old container, nor the
  very first start, which still goes through npx.

**Consequences.** Memory no longer grows with the number of processor cores.
The shared copy takes about 145 MB per WordPress version and is not cleaned up
yet. A preview left open still keeps its memory until Studio is left: stopping
an idle one would need something that wakes it up again.
