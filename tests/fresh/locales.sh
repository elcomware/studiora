#!/usr/bin/env bash
# Sourced by verify.sh on a new WordPress with the exported theme.
# Class names also occur in the compiled theme stylesheet. Check native
# markup, not a CSS selector, and refuse visible unprocessed shortcode text.
[[ $html != *'<nav class="studiora-language-switcher"'* && $html != *'[studiora_language_switcher'* ]] ||
  fail "switcher rendered before Polylang was configured"
wp plugin install wordpress-importer --version=0.9.7 --activate >/dev/null || fail "standard importer did not activate"
with_locale_files() { dc run --rm -T -v "$STUDIORA_FRESH_LOCALES_DIR:/locales:ro" cli wp "$@"; }
with_locale_files import /locales/content.xml --authors=skip --rewrite_urls || fail "native content import failed"
wp plugin deactivate wordpress-importer >/dev/null
# Without a translation plugin the theme gives each page its own language.
french=$(curl -fsSL "http://127.0.0.1:$port/?page_id=$(wp post list --post_type=page --name=accueil --field=ID)")
[[ $french == *'<html lang="fr"'* ]] || fail "an imported French page does not say it is French before Polylang"
[[ $french == *'<nav class="studiora-language-switcher"'* && $french == *'lang="fr" aria-current="page"'* ]] ||
  fail "the switcher does not link the versions of a page before Polylang"
wp plugin install polylang --version=3.9.3 --activate >/dev/null || fail "Polylang Free did not activate"
wp --user=admin eval '
  foreach (array("en" => "en_US", "fr" => "fr_FR") as $slug => $locale) {
    $request = new WP_REST_Request("POST", "/pll/v1/languages");
    $request->set_param("locale", $locale);
    $request->set_param("slug", $slug);
    $response = rest_do_request($request);
    if ($response->is_error()) {
      WP_CLI::error(wp_json_encode($response->get_data()));
    }
  }
' || fail "Polylang did not configure languages with its native REST API"
ids=$(wp eval '
  $find = static function ($slug) {
    $post = get_page_by_path($slug);
    if (!$post) { WP_CLI::error("Missing page " . $slug); }
    return $post->ID;
  };
  printf("%d %d %d", $find("home"), $find("accueil"), $find("apropos"));
') || fail "import did not preserve the three page records"
read -r en_id fr_id draft_id <<<"$ids"
fr_language() { wp eval "echo pll_get_post_language((int) '$fr_id') ?: 'unassigned';"; }
before=$(fr_language)
front_before=$(wp option get show_on_front)
related_before=$(wp eval "echo pll_get_post_language((int) '$page_id') ?: 'unassigned';")
# Simulate a bad/duplicate import receipt and verify the apply refuses it
# without assigning the first page in the manifest.
en_before=$(wp eval "echo pll_get_post_language((int) '$en_id') ?: 'unassigned';")
identity=$(wp post meta get "$fr_id" _studiora_locale_identity)
wp post meta add "$page_id" _studiora_locale_identity "$identity" >/dev/null
if with_locale_files --user=admin eval-file /locales/assign-page-languages.php /locales/page-languages.json apply; then
  fail "ambiguous imported identity was accepted"
fi
[ "$(wp eval "echo pll_get_post_language((int) '$en_id') ?: 'unassigned';")" = "$en_before" ] ||
  fail "a rejected import partially assigned a page"
wp post meta delete "$page_id" _studiora_locale_identity "$identity" >/dev/null

dry=$(with_locale_files --user=admin eval-file /locales/assign-page-languages.php /locales/page-languages.json)
[[ $dry == *'Preview only'* ]] && [[ $(fr_language) == "$before" ]] || fail "preview changed imported content"
for _ in 1 2; do
  with_locale_files --user=admin eval-file /locales/assign-page-languages.php /locales/page-languages.json apply ||
    fail "language handoff or its idempotent replay failed"
done
[ "$(wp option get show_on_front)" = "$front_before" ] || fail "language handoff changed the site's reading settings"
[ "$(wp post get "$page_id" --field=post_title)" = "About Studiora Fresh" ] || fail "unrelated page was overwritten"
[ "$(wp eval "echo pll_get_post_language((int) '$page_id') ?: 'unassigned';")" = "$related_before" ] ||
  fail "language handoff changed an unrelated page"
[ "$(fr_language)" = fr ] || fail "French page language is wrong"
[ "$(wp eval "echo pll_get_post((int) '$en_id', 'fr');")" = "$fr_id" ] || fail "French and English pages are not linked"
[ "$(wp post get "$draft_id" --field=post_status)" = draft ] || fail "language assignment published a draft"
wp option update page_on_front "$en_id" >/dev/null
wp option update show_on_front page >/dev/null
wp rewrite structure '/%postname%/' --hard >/dev/null
en_url="http://127.0.0.1:$port/"
english=$(curl -fsSL "$en_url")
# Use Polylang's public alternate page link, not pll_home_url() in WP-CLI.
# The latter can fall back to the untranslated base or a language-home
# alias that differs from the translated page's canonical URL.
english_file=$(save locale-en "$english")
fr_url=$(python3 "$here/locales_markup.py" --alternate fr "$english_file") ||
  fail "native French alternate is missing (English response: $english_file)"
[[ $fr_url == "$en_url"* && $en_url != "$fr_url" ]] ||
  fail "Polylang did not give the translation a distinct local URL"
french=$(curl -fsSL "$fr_url")
[[ $english == *'What we do'* && $french == *'Contenu de la page française.'* &&
   $french != *'Cette version doit rester privée.'* ]] ||
  fail "native translated page content did not render independently (French response: $(save locale-fr "$french"))"
python3 "$here/locales_markup.py" "$en_url" "$fr_url" "${english_file}" "$(save locale-fr "$french")" ||
  fail "the actual switcher navigation did not link the two published versions"
[ "$(curl -sS -o /dev/null -w '%{http_code}' "http://127.0.0.1:$port/?page_id=$draft_id")" = 404 ] ||
  fail "a draft translation is publicly accessible"
pass "native multilingual pages render on distinct WordPress URLs; draft and unrelated content unchanged"

# The same published collection is deliberately not emitted as native content.
# Its optional installation report can locate the destination after assignment.
preview_pages() {
  with_locale_files --user="$1" eval-file /locales/preview-published-pages.php \
    /locales/published-page-preflight.json /locales/page-languages.json
}
guide_id=$(wp eval 'echo get_page_by_path("guide")->ID;')
guide_url=$(wp eval "echo get_permalink((int) '$guide_id');")
contents() {
  wp eval "foreach (array('$fr_id','$guide_id','$page_id') as \$id) echo hash('sha256', get_post((int) \$id)->post_content), PHP_EOL;"
}
before_preview=$(contents)
report=$(preview_pages admin) || fail "read-only published-page report failed"
python3 -c '
import json,sys
r=json.load(sys.stdin)
assert r["mode"]=="read-only" and len(r["collections"])==1,r
c,=r["collections"]
assert c["owner"]["status"]=="matched" and c["owner"]["wordpressPage"]==int(sys.argv[1]),c
i,=c["items"]
assert i["authoredTitle"]=="Guide français" and i["status"]=="matched",i
assert i["wordpressPage"]==int(sys.argv[2]) and i["permalink"]==sys.argv[3],i
' "$fr_id" "$guide_id" "$guide_url" <<<"$report" ||
  fail "report did not identify the exact published French page and installed permalink"
[[ $(curl -fsSL "$guide_url") == *'Destination publiée du guide.'* ]] ||
  fail "the reported French route did not render the authored page as a guest"
[[ $french != *'Guide français'* ]] || fail "read-only preview unexpectedly emitted a list into the French page"
guide_identity=$(wp post meta get "$guide_id" _studiora_locale_identity)
wp post meta add "$page_id" _studiora_locale_identity "$guide_identity" >/dev/null
bad=$(preview_pages admin) || fail "read-only report did not describe an ambiguous destination"
python3 -c 'import json,sys; i,=json.load(sys.stdin)["collections"][0]["items"]; assert i["status"]=="ambiguous" and "permalink" not in i,i' <<<"$bad" ||
  fail "duplicate identity still had an eligible link"
wp post meta delete "$page_id" _studiora_locale_identity "$guide_identity" >/dev/null
wp user create studiora-preview-reader reader@example.invalid --role=subscriber >/dev/null
if preview_pages studiora-preview-reader; then
  fail "read-only report accepted a caller without administrator permissions"
fi
[[ $(contents) == "$before_preview" ]] || fail "read-only report changed imported or unrelated page content"
pass "published-page preflight resolved the installed French permalink, denied duplicate identity and non-admin use, and preserved all checked page content"

# Exercise Polylang's real first-run wizard window deterministically. Its
# admin_init redirect exits successfully before WP-CLI can activate another
# plugin if that command infers an admin screen. Do not let timing determine
# whether the following companion lifecycle is exercised.
wp --context=cli transient set pll_activation_redirect studiora-stock-fixture 120 >/dev/null ||
  fail "could not stage the Polylang onboarding redirect"
