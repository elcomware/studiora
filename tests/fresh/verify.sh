#!/usr/bin/env bash
# verify.sh KIND ZIP COMPANION_DIR [EXPECT...]  KIND = theme | plugin
#
# Installs an exported Studiora theme or plugin on a fresh stock WordPress
# (MySQL, Apache, no Playground, no companion plugin) and checks it works and
# renders without PHP errors; each EXPECT must appear on the front page. Then activates the companion plugin and checks its REST contract.
# Exit 0 means every check passed. Requires Docker.
set -euo pipefail

kind=$1; zip=$(realpath "$2"); plugin=$(realpath "$3"); shift 3; expects=("$@")
case "$kind" in theme|plugin) ;; *) echo "kind must be theme or plugin" >&2; exit 2 ;; esac
here=$(cd "$(dirname "$0")" && pwd)
port=${STUDIORA_FRESH_PORT:-8089}
project="studiora-fresh-$$"
export STUDIORA_EXPORT_ZIP="$zip" STUDIORA_PLUGIN_DIR="$plugin" STUDIORA_FRESH_PORT="$port"
dc() { docker compose -p "$project" -f "$here/compose.yml" "$@"; }
wp() { dc run --rm -T cli wp "$@"; }
cleanup() { dc down -v --remove-orphans >/dev/null 2>&1 || true; }
trap cleanup EXIT

fail() { echo "FAIL: $*" >&2; exit 1; }
# save NAME HTML: keep a failing response for diagnosis and print its path.
save() { local out="${TMPDIR:-/tmp}/studiora-fresh-$1-$$.html"; printf '%s' "$2" > "$out"; echo "$out"; }
pass() { echo "ok   $*"; }

dc up -d --wait wordpress >/dev/null
for _ in $(seq 1 60); do curl -fs -o /dev/null "http://127.0.0.1:$port/wp-admin/install.php" && break; sleep 1; done

wp core install --url="http://127.0.0.1:$port" --title="Fresh" --admin_user=admin \
  --admin_password=admin --admin_email=admin@example.invalid --skip-email >/dev/null
pass "fresh WordPress $(wp core version) installed"

if [ "$kind" = theme ]; then
wp theme install /exports/export.zip --activate >/dev/null || fail "theme zip did not install"
slug=$(wp theme list --status=active --field=name)
pass "theme '$slug' installed and active without the companion plugin"

# The stock WXR importer seeds the synthetic page before WooCommerce loads.
# All public/editor checks below still run with WooCommerce installed and active.
if [[ ${STUDIORA_FRESH_FAQ_WOO:-0} = 1 ]]; then
  source "$here/faq-import.sh"
fi

if [[ ${STUDIORA_FRESH_WOOCOMMERCE:-0} = 1 || ${STUDIORA_FRESH_FAQ_WOO:-0} = 1 ]]; then
  # Templates intentionally contain WooCommerce blocks. Register them
  # before the standard template-vocabulary check below.
  wp plugin install woocommerce --version=11.3.2 --activate >/dev/null ||
    fail "pinned WooCommerce did not install"
fi

[ "$(wp eval 'echo wp_is_block_theme() ? "yes" : "no";')" = yes ] || fail "active theme is not a block theme"
pass "WordPress recognises it as a block theme"

# Every block in the compiled templates and parts must parse as a named
# block: a malformed comment would come back as freeform HTML.
bad=$(wp eval '
$dir = get_stylesheet_directory();
foreach (array_merge(glob("$dir/templates/*.html"), glob("$dir/parts/*.html")) as $f) {
  $walk = function ($blocks) use (&$walk, $f) {
    foreach ($blocks as $b) {
      if ($b["blockName"] === null && trim($b["innerHTML"]) !== "") echo basename($f), ": stray HTML: ", substr(trim($b["innerHTML"]), 0, 60), "\n";
      if ($b["blockName"] !== null && !WP_Block_Type_Registry::get_instance()->is_registered($b["blockName"])) echo basename($f), ": unknown block ", $b["blockName"], "\n";
      $walk($b["innerBlocks"]);
    }
  };
  $walk(parse_blocks(file_get_contents($f)));
}')
[ -z "$bad" ] || fail "templates contain invalid blocks: $bad"
pass "every template and part parses into registered core blocks"

page_id=$(wp post create --post_type=page --post_title="About Studiora Fresh" --post_status=publish --porcelain)
html=$(curl -fsSL "http://127.0.0.1:$port/")
grep -qiE "Fatal error|Warning:|Notice:|Deprecated:" <<<"$html" && fail "PHP errors on the home page"
grep -q "wp-block-site-title" <<<"$html" || fail "home page does not render the header template part (HTML: $(save home "$html"))"
pass "home page renders the theme's header with no PHP errors"
for expect in "${expects[@]}"; do
  [ -n "$expect" ] || continue
  grep -qF -- "$expect" <<<"$html" || fail "home page lacks '$expect' (HTML: $(save expect "$html"))"
  pass "home page contains '$expect'"
done
# Every theme file the home page points at (design assets, the asset
# stylesheet, the slideshow script, and custom CSS and JS) must load, and so must the images that
# stylesheet names.
for url in $(grep -oE "https?://[^\"' )]*/themes/[^\"' )?]*/(assets/[a-z0-9._-]+|studiora-assets\.css|studiora-slideshow\.js|studiora-consent\.js|studiora-custom\.css|studiora-custom\.js)" <<<"$html" | sort -u); do
  curl -fsS -o /dev/null "$url" || fail "theme file $url does not load"
  pass "theme file loads: ${url#*/themes/}"
  if [[ $url == *studiora-assets.css ]]; then
    css=$(curl -fsSL "$url")
    for rel in $(grep -oE 'url\("assets/[a-z0-9._-]+"\)' <<<"$css" | sed -E 's/url\("([^"]*)"\)/\1/' | sort -u); do
      curl -fsS -o /dev/null "${url%/*}/$rel" || fail "background image $rel from studiora-assets.css does not load"
      pass "background image loads: $rel"
    done
  fi
done
if [[ ${STUDIORA_FRESH_IMAGE_SIZES:-0} == 1 ]]; then
  sized_img=$(grep -Eo '<img[^>]*alt="Fresh sized asset"[^>]*>' <<<"$html" || true)
  [[ $sized_img == *'width="2"'* && $sized_img == *'height="2"'* && $sized_img == *'decoding="async"'* ]] ||
    fail "theme image is missing intrinsic dimensions or async decoding (HTML: $(save theme-image-size "$html"))"
  pass "native core/image renders the theme asset with the correct intrinsic ratio"
fi

if [[ ${STUDIORA_FRESH_SITE_SETTINGS:-0} == 1 ]]; then
  [ "$(wp eval 'echo wp_get_theme()->get_screenshot("relative");')" = screenshot.png ] || fail "WordPress did not discover screenshot.png"
  curl -fsS -o /dev/null "http://127.0.0.1:$port/wp-content/themes/$slug/screenshot.png" || fail "theme screenshot URL does not load"
  pass "WordPress discovers and serves the uploaded theme screenshot"
  before_custom=${html%%studiora-custom.css*}
  [[ $before_custom == *global-styles-inline-css* && $before_custom == *studiora-assets.css* ]] || fail "custom CSS does not follow generated styles"
  grep -Eo '<script[^>]*studiora-custom\.js[^>]*>' <<<"$html" | grep -Eq ' defer([ =>])' || fail "custom JavaScript is not deferred"
  grep -Eq '<link[^>]*rel="icon"[^>]*assets/icon\.png' <<<"$html" || fail "theme favicon is missing"
  mapfile -t videos < <(grep -Eo '<video[^>]*studiora-background-video[^>]*>' <<<"$html")
  [[ ${#videos[@]} == 2 ]] || fail "expected body and region background videos"
  for video in "${videos[@]}"; do
    for attribute in autoplay muted loop playsinline; do
      grep -Eq " $attribute([ =>])" <<<"$video" || fail "background video is missing $attribute"
    done
    [[ $video == *'/assets/depth.webm'* && $video == *'aria-hidden="true"'* && $video != *' controls'* ]] || fail "background video source or decorative semantics are wrong"
  done
  pass "custom code, favicon and decorative videos render without the companion plugin"
fi
if [[ ${STUDIORA_FRESH_CONSENT:-0} == 1 ]]; then
  grep -Eo '<script[^>]*studiora-consent\.js[^>]*>' <<<"$html" | grep -Eq ' defer([ =>])' || fail "the consent script is not deferred"
  mapfile -t controls < <(grep -Eo '<button[^>]*data-studiora-consent-button[^>]*>' <<<"$html")
  [[ ${#controls[@]} == 3 ]] || fail "expected three consent controls"
  for control in "${controls[@]}"; do
    grep -Eq ' hidden([ =>])' <<<"$control" || fail "a consent control appears without its script"
  done
  for destination in 'www.openstreetmap.org/export/embed.html' 'www.youtube-nocookie.com/embed/dQw4w9WgXcQ' 'player.vimeo.com/video/76979871'; do
    grep -qF "data-studiora-consent-url=\"https://$destination" <<<"$html" || fail "missing inert destination $destination"
  done
  if grep -qiE '<iframe\b' <<<"$html"; then
    fail "a map or video frame renders before consent"
  fi
  pass "authored anchors and inert consent embeds render before the companion plugin is installed"
fi
page=$(curl -fsSL "http://127.0.0.1:$port/?page_id=$page_id")
if ! grep -qE 'wp-block-post-title[^>]*>About Studiora Fresh<' <<<"$page"; then
  fail "page template does not render the page title (HTML: $(save page "$page"))"
fi
grep -qiE "Fatal error|Warning:|Notice:|Deprecated:" <<<"$page" && fail "PHP errors on a page"
pass "page template renders the page title with no PHP errors"

if [[ ${STUDIORA_FRESH_POST_TEMPLATES:-0} == 1 ]]; then
  seed=$(wp eval '
    $term = wp_insert_term("Stock S7 archive", "category", array("slug" => "stock-s7"));
    if (is_wp_error($term)) { WP_CLI::error($term); }
    $category = (int) $term["term_id"];
    $posts = array();
    foreach (array("Third", "Second", "First") as $offset => $name) {
      $date = sprintf("2026-01-%02d 12:00:00", $offset + 1);
      $id = wp_insert_post(array(
        "post_title" => "Stock article " . $name,
        "post_content" => "<!-- wp:paragraph --><p>Stock body for " . $name . "</p><!-- /wp:paragraph -->",
        "post_excerpt" => "Stock excerpt for " . $name . " with distinct fixture text.",
        "post_date" => $date,
        "post_date_gmt" => $date,
        "post_author" => 1,
        "post_status" => "publish",
        "post_type" => "post",
        "post_category" => array($category),
      ), true);
      if (is_wp_error($id)) { WP_CLI::error($id); }
      $posts[] = $id;
    }
    update_option("posts_per_page", 2);
    printf("%d %d", $category, $posts[0]);
  ') || fail "failed to seed stock S7 posts"
  read -r category post_id <<<"$seed"
  [[ $category =~ ^[0-9]+$ && $post_id =~ ^[0-9]+$ ]] || fail "post fixture returned invalid IDs"
  site="http://127.0.0.1:$port"
  archive=$(curl -fsSL "$site/?cat=$category")
  archive_two_link=$(grep -Eo '<a[^>]*href="[^"]+"[^>]*>2</a>' <<<"$archive" |
    sed -nE '1{s/.*href="([^"]+)".*/\1/;s/&amp;|&#0*38;/\&/g;p;}' || true)
  [[ $archive_two_link == "$site/"* ]] ||
    fail "archive pagination did not provide a local page-two link (HTML: $(save posts-archive "$archive"))"
  archive_two=$(curl -fsS "$archive_two_link")
  single=$(curl -fsSL "$site/?p=$post_id")
  search=$(curl -fsSL -G --data-urlencode 's=Stock article Second' "$site/")
  for response in "$archive" "$archive_two" "$single" "$search"; do
    grep -qiE "Fatal error|Warning:|Notice:|Deprecated:" <<<"$response" && fail "PHP errors on an S7 stock route"
  done
  [[ $archive == *'wp-block-post-template'* && $archive == *'columns-3'* && $archive == *'Stock article First'* &&
     $archive == *'Stock article Second'* && $archive != *'Stock article Third'* &&
     $archive == *'wp-block-query-pagination'* ]] ||
    fail "category archive did not render the native paginated grid (HTML: $(save posts-archive "$archive"))"
  [[ $archive_two == *'Stock article Third'* && $archive_two != *'Stock article First'* ]] ||
    fail "native pagination did not advance the category results (HTML: $(save posts-page-two "$archive_two"))"
  [[ $single == *'studiora-post-title'* && $single == *'Stock article Third'* &&
     $single == *'Stock body for Third'* && $single == *'<time datetime='* &&
     $single == *'studiora-breadcrumbs'* && $single == *'Stock home'* && $single == *'aria-current="page"'* ]] ||
    fail "single template lost post fields, content, or breadcrumbs (HTML: $(save posts-single "$single"))"
  [[ $search == *'wp-block-post-template'* && $search == *'Stock article Second'* &&
     $search != *'Stock article First'* ]] ||
    fail "search did not use the archive layout and route filters (HTML: $(save posts-search "$search"))"
  pass "native single, category grid, pagination, and search render without the companion plugin"
fi
if [[ -n ${STUDIORA_FRESH_LOCALES_DIR:-} ]]; then
  source "$here/locales.sh"
fi
if [[ -n ${STUDIORA_FRESH_FAQ_DIR:-} ]]; then
  source "$here/faq.sh"
fi
if [[ -n ${STUDIORA_FRESH_CONTENT_DIR:-} ]]; then
  wp plugin install wordpress-importer --version=0.9.7 --activate >/dev/null || fail "standard WordPress Importer did not activate"
  front_before=$(wp option get show_on_front)
  dc run --rm -T -v "$STUDIORA_FRESH_CONTENT_DIR:/content:ro" cli wp import /content/content.xml \
    --authors=skip --rewrite_urls --source-dir=/content/media || fail "portable WXR import failed"
  [ "$(wp option get show_on_front)" = "$front_before" ] || fail "import unexpectedly changed the homepage"
  [ "$(wp post get "$page_id" --field=post_title)" = "About Studiora Fresh" ] || fail "import modified an existing page"
  ids=$(wp eval '
    $find = static function ($title, $type, $status) {
      $posts = get_posts(array("post_type" => $type, "post_status" => $status, "title" => $title));
      if (count($posts) !== 1) { WP_CLI::error("Expected exactly one " . $title); }
      return $posts[0]->ID;
    };
    printf("%d %d %d %d", $find("Imported Studiora Home", "page", "publish"),
      $find("Private Studiora Draft", "page", "draft"),
      $find("Imported Studiora Navigation", "wp_navigation", "publish"),
      $find("studiora-fixture", "attachment", "inherit"));
  ') || fail "missing published page, draft, navigation or attachment"
  read -r imported_id draft_id nav_id attachment_id <<<"$ids"
  nav_link=$(wp eval "
    \$blocks = parse_blocks(get_post_field('post_content', (int) '$nav_id'));
    foreach (\$blocks as \$block) {
      if (\$block['blockName'] !== 'core/navigation-submenu') { continue; }
      foreach (\$block['innerBlocks'] as \$item) {
        if (\$item['blockName'] === 'core/navigation-link' && (\$item['attrs']['label'] ?? '') === 'Imported nested link') {
          echo \$item['attrs']['url'] ?? '';
        }
      }
    }
  ") || fail "native navigation cannot be parsed"
  [ "$nav_link" = "http://127.0.0.1:$port/about/#company-story" ] || fail "native navigation missing nested, remapped section link: $nav_link"
  wp option update page_on_front "$imported_id" >/dev/null
  wp option update show_on_front page >/dev/null
  imported=$(curl -fsSL "http://127.0.0.1:$port/")
  asset=$(wp eval "echo wp_get_attachment_url((int) '$attachment_id');")
  [[ $imported == *'Portable Studiora content'* && $imported == *"$asset"* && $imported != *'studiora.invalid'* ]] ||
    fail "imported homepage does not render its own attachment"
  curl -fsS -o /dev/null "$asset" || fail "imported Media Library attachment does not load"
  caption=$(wp eval "
    \$blocks = parse_blocks(get_post_field('post_content', (int) '$imported_id'));
    foreach (\$blocks as \$block) {
      if (\$block['blockName'] === 'core/image' && str_contains(\$block['innerHTML'], 'alt=\"Imported test asset\"')) {
        echo str_contains(\$block['innerHTML'], '<figcaption class=\"wp-element-caption\">Harbour at sunrise</figcaption>') ? 'native' : 'missing';
      }
    }
  ") || fail "native caption cannot be parsed"
  [[ $caption == native && $imported == *'<figcaption class="wp-element-caption">Harbour at sunrise</figcaption>'* ]] ||
    fail "imported native image lost its editable caption (HTML: $(save content-caption "$imported"))"
  [[ $imported == *'<summary>Delivery information</summary>'* && $imported == *'Ships in two days.'* ]] ||
    fail "imported native disclosure lost its title or child content"
  [[ $imported == *'image-text-right'* && $imported == *'image-text-share-59'* &&
     $imported == *'An existing caption'* && $imported == *'An existing heading'* ]] ||
    fail "imported image-with-text section lost its media, copy or layout"
  [[ $imported == *'id="fresh-image-text-behind"'* && $imported == *'image-text-behind'* &&
     $imported == *'image-text-opacity-85'* && $imported == *'image-text-side-end'* &&
     $imported == *'image-text-focal-top-right'* && $imported == *'image-text-treatment-frosted'* &&
     $imported == *'id="fresh-image-text-plain"'* && $imported == *'image-text-treatment-plain'* ]] ||
    fail "imported native behind-image layout lost its allowed style choices"
  [[ $imported == *'id="fresh-image-text-edge"'* && $imported == *'image-text-bleed'* ]] ||
    fail "imported full-width native composition lost its outer-edge opt-in"
  [[ $imported == *'section-frame-editorial'* && $imported == *'Native ready-made section'* &&
     $imported == *'An editable section answer.'* && $imported == *'Independent authored block.'* ]] ||
    fail "imported section lost its native markup, arrangement or independent content"
  [[ $imported == *'section-category-hero'* && $imported == *'id="fresh-hero-form"'* &&
     $imported == *'Native hero with contact'* && $imported == *'data-name-label="Your full name"'* &&
     $imported == *'id="fresh-hero-slider"'* && $imported == *'Hero first feature'* &&
     $imported == *'Hero second feature'* && $imported == *'studiora-slideshow.js'* ]] ||
    fail "imported hero compositions lost their native form or slideshow"
  [[ $imported == *'id="fresh-pricing-comparison"'* && $imported == *'Compare fixture plans'* &&
     $imported == *'studiora-pricing-billing.js'* && $imported == *'studiora-pricing-billing.css'* &&
     $imported == *'<th scope="row">Monthly rates</th><td>10 €</td><td>20 €</td>'* &&
     $imported == *'<th scope="row">Yearly rates</th><td>100 €</td><td>200 €</td>'* &&
     $imported == *'<th scope="row">Shared fixture storage</th><td>Not included</td><td>Included</td>'* ]] ||
    fail "imported pricing lost editable billing rows or the semantic shared feature"
  [[ $imported == *'id="fresh-gallery"'*'alt="Gallery port"'*'Native gallery port caption'*'alt="Gallery pier"'*'Native gallery pier caption'* ]] ||
    fail "imported gallery did not preserve native photo order, alt or caption"
  [[ $imported == *'divider-style-double'* && $imported == *'id="fresh-double-rule"'* &&
     $imported == *'An authored divider caption'* && $imported == *'height:36px'* ]] ||
    fail "imported divider did not preserve its native separator, caption and base spacing"
  [[ $imported == *'id="fresh-grid-layout"'*'First native grid cell body'*'Second native grid cell body'* ]] ||
    fail "imported native grid groups did not preserve authored reading order"
  [[ $imported == *'id="fresh-nested-list"'*'Parent native list item'*'First nested native item'*'Second nested native item'*'Following native list item'* ]] ||
    fail "imported native nested lists did not preserve authored reading order"
  [[ $imported == *'studiora-marker-color-accent studiora-marker-size-large studiora-marker-gap-wide'* ]] ||
    fail "the actual portable import lost native list marker colour, size or spacing"
  pass "native list marker colour, size and spacing survived portable import"
  if [[ ${STUDIORA_WP_EDITOR_BROWSER:-0} == 1 ]]; then
    node "$here/../../frontend/e2e/wordpress-editor-roundtrip.cjs" "http://127.0.0.1:$port" "$imported_id" ||
      fail "native Image and Details blocks did not round-trip through the block editor"
    edited=$(curl -fsSL "http://127.0.0.1:$port/")
    [[ $edited == *'Harbour after sunset'* && $edited == *'Ships in three days.'* ]] ||
      fail "block editor changes are missing from the published site"
    [[ $edited == *'Edited composition caption'* && $edited == *'Edited composition title'* ]] ||
      fail "image-with-text native block edits are missing from the published site"
    [[ $edited == *'Edited native section title'* && $edited == *'Edited native section answer.'* &&
       $edited == *'Independent authored block.'* && $edited == *'section-frame-editorial'* ]] ||
      fail "native section edits or arrangement are missing after WordPress save and reopen"
    [[ $edited == *'Edited native hero form'* && $edited == *'Edited hero second feature'* &&
       $edited == *'data-name-label="Your full name"'* && $edited == *'Hero first feature'* ]] ||
      fail "native hero edits, other slide or portable form were lost after WordPress save"
    [[ $edited == *'<th scope="row">Shared fixture storage</th><td>Not included</td><td>Included</td>'* &&
       $edited == *'<th scope="row">Yearly rates</th><td>110 €</td><td>200 €</td>'* ]] ||
      fail "pricing edits or shared table row semantics were lost after WordPress save"
    [[ $edited == *'Edited frosted composition title'* && $edited == *'image-text-treatment-frosted'* &&
       $edited == *'image-text-treatment-plain'* ]] ||
      fail "native image-behind text treatments or edited title did not survive WordPress save"
    pass "native behind-image scrim and frosted panel render before and after stock WordPress edit"
    pass "native image, disclosure, section, hero form and slideshow content edit, save and reopen in WordPress"
    pass "native pricing billing and shared scoped row headers edit, save and reopen in WordPress"
    [[ $edited == *'id="fresh-gallery"'*'alt="Gallery port"'*'Native gallery port caption'*'alt="Edited gallery pier"'*'Edited native gallery pier caption'* ]] ||
      fail "gallery caption, alternative text or photo order did not survive WordPress edit"
    pass "native Gallery images edit, navigate, save and reopen in WordPress"
    [[ $edited == *'id="fresh-double-rule"'* && $edited == *'Edited native divider caption'* ]] ||
      fail "native divider caption did not survive WordPress edit"
    pass "native Divider separator, caption and spacer import and edit in WordPress"
    [[ $edited == *'id="fresh-grid-layout"'*'Edited first native grid cell body'*'Second native grid cell body'* ]] ||
      fail "native grid words or order were lost after WordPress editing"
    pass "native Grid Groups import, edit, save and reopen in WordPress"
    [[ $edited == *'id="fresh-nested-list"'*'Parent native list item'*'Edited first nested native item'*'Second nested native item'*'Following native list item'* ]] ||
      fail "native list words or nesting were lost after WordPress editing"
    [[ $edited == *'studiora-marker-color-accent studiora-marker-size-large studiora-marker-gap-wide'* ]] ||
      fail "native list marker colour, size and spacing did not survive block editor save"
    pass "marker colour, size and spacing survived actual WordPress block editor save and reopen"
    pass "native nested List and List Item blocks import, edit, save and reopen in WordPress"
  fi
  [ "$(curl -sS -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/?page_id=$draft_id")" = 404 ] ||
    fail "the imported draft is public"
  wp plugin deactivate wordpress-importer >/dev/null
  if ! grep -Eq '<ul[^>]+class="[^"]*studiora-marker-check[^"]*"' <<<"$imported" ||
    [[ $imported != *'Native marked list item'* || $imported != *'ul.studiora-marker-check > li'* ]]; then
    fail "imported native list lost its chosen marker or theme CSS (HTML: $(save content-marker "$imported"))"
  fi
  pass "portable content imports natively; existing pages, draft state, bundled media and native list markers are preserved"

  [[ $imported == *'<title>Fresh launch search title</title>'* &&
     $imported == *'property="og:description" content="Native discovery description"'* &&
     $imported == *'name="twitter:card" content="summary_large_image"'* &&
     $imported != *'static.example.test'* ]] || fail "imported page SEO did not use native site configuration"
  about_id=$(wp eval 'echo get_page_by_path("about")->ID;')
  about=$(curl -fsSL "http://127.0.0.1:$port/?page_id=$about_id")
  [[ $about == *'id="company-story"'* && $about == *'Imported Company Story'* ]] ||
    fail "the imported page lost the section targeted by the menu"
  # WordPress emits its native robots tag with single-quoted attributes.
  # Check the actual directive, not the renderer's choice of quote style.
  [ "$(wp post meta get "$about_id" _studiora_seo_noindex)" = "1" ] || fail "the imported page lost its noindex setting"
  printf '%s' "$about" | python3 -c '
from html.parser import HTMLParser
import sys

class Robots(HTMLParser):
    noindex = False

    def handle_starttag(self, tag, attrs):
        meta = dict(attrs)
        if tag == "meta" and (meta.get("name") or "").lower() == "robots":
            directives = [value.strip().lower() for value in (meta.get("content") or "").split(",")]
            self.noindex |= "noindex" in directives

robots = Robots()
robots.feed(sys.stdin.read())
sys.exit(0 if robots.noindex else 1)
' || fail "the public page has no noindex directive"
  sitemap=$(wp eval '
    $about = get_page_by_path("about");
    $server = wp_sitemaps_get_server();
    $urls = $server->registry->get_provider("posts")->get_url_list(1,"page");
    echo wp_json_encode(array("about"=>get_permalink($about), "urls"=>array_column($urls,"loc")));
  ') || fail "WordPress page sitemap could not be read"
  printf '%s' "$sitemap" | python3 -c 'import json,sys; data=json.load(sys.stdin); assert data["urls"] and data["about"] not in data["urls"]' ||
    fail "a noindex page reached the WordPress sitemap"
  pass "imported search title, social metadata, noindex and native WordPress sitemap render without the companion plugin"
  if [[ -n ${STUDIORA_FRESH_CONTACT_ZIP:-} ]]; then
    source "$here/contact.sh"
  fi
fi

if [[ ${STUDIORA_FRESH_WOOCOMMERCE:-0} = 1 ]]; then
  source "$here/woocommerce.sh"
fi

else
wp plugin install /exports/export.zip --activate >/dev/null || fail "plugin zip did not install"
slug=$(wp plugin list --status=active --field=name)
pass "plugin '$slug' installed and active without the companion plugin"

blocks=$(wp eval 'foreach (WP_Block_Type_Registry::get_instance()->get_all_registered() as $n => $b) { if (str_starts_with($n, "'"$slug"'/")) echo $n, "\n"; }')
[ -n "$blocks" ] || fail "plugin registers no blocks under the '$slug/' namespace"
pass "plugin registers blocks: $(tr '\n' ' ' <<<"$blocks")"

first=$(head -n1 <<<"$blocks")
page_id=$(wp post create --post_type=page --post_title="Block check" --post_status=publish \
  --post_content="<!-- wp:$first {\"message\":\"Rendered by Studiora check\"} /-->" --porcelain)
page=$(curl -fsSL "http://127.0.0.1:$port/?page_id=$page_id")
grep -q "Rendered by Studiora check" <<<"$page" || fail "block did not render on a page (HTML: $(save block "$page"))"
grep -qiE "Fatal error|Warning:|Notice:|Deprecated:" <<<"$page" && fail "PHP errors on the block page"
pass "block '$first' renders on a page with no PHP errors"

fi

cp_out=$(dc run --rm -T --user 0 cli sh -c 'cp -r /exports/studiora /var/www/html/wp-content/plugins/studiora && chown -R 33:33 /var/www/html/wp-content/plugins/studiora' 2>&1) || fail "copy plugin: $cp_out"
# Activate from a CLI context, not an inferred admin screen. In particular,
# Polylang's first-run admin redirect can exit before WP-CLI dispatches the
# activation with no stderr and a successful exit code.
wp --context=cli plugin activate studiora || fail "companion plugin did not activate"
wp --context=cli plugin is-active studiora || fail "companion activation did not persist"
# Emit hook and route state from the same process if the contract probe fails.
# A second wp eval may bootstrap differently and hide intermittent failures.
status=$(wp eval '
wp_set_current_user(1);
$route = "/studiora/v1/status";
$response = rest_do_request($route);
$payload = $response->get_data();
if (200 !== $response->get_status() || 2 !== ($payload["contract"] ?? null)) {
    fwrite(STDERR, "Studiora REST diagnostics: " . wp_json_encode([
        "status" => $response->get_status(),
        "companion_active" => in_array("studiora/studiora.php", (array) get_option("active_plugins"), true),
        "companion_loaded" => class_exists("Studiora_Rest", false),
        "plugins_loaded" => did_action("plugins_loaded"),
        "rest_api_init" => did_action("rest_api_init"),
        "route_registered" => isset(rest_get_server()->get_routes()[$route]),
    ]) . PHP_EOL);
}
echo wp_json_encode($payload);
')
grep -q '"contract":2' <<<"$status" || fail "studiora/v1/status contract mismatch: $status"
pass "companion plugin activates and serves studiora/v1/status ($status)"
code=$(wp eval 'wp_set_current_user(0); echo rest_do_request("/studiora/v1/status")->get_status();')
[ "$code" = 401 ] || fail "status must require login, got $code"
pass "REST route refuses anonymous users"

echo "PASS: fresh WordPress verification"
