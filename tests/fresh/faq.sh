# Sourced by verify.sh. Verify on the clean site before any companion activates.
if [[ -n ${STUDIORA_FRESH_FAQ_VERSION:-} ]]; then
  [[ $(wp core version) == "$STUDIORA_FRESH_FAQ_VERSION" ]] || fail "unexpected WordPress minimum-version image"
fi
if [[ ${faq_fixture_imported:-0} != 1 ]]; then
  source "$here/faq-import.sh"
fi
if [[ ${STUDIORA_FRESH_FAQ_WOO:-0} = 1 ]]; then
  wp plugin is-active woocommerce || fail "WooCommerce must be active during all FAQ assertions"
  [[ $(wp eval 'echo function_exists("WC") ? WC()->version : "";') == 11.3.2 ]] ||
    fail "wrong WooCommerce runtime version for FAQ acceptance"
fi
faq_ids=$(wp eval '
  $find = static function ($label, $status) {
    $p = get_posts(array("post_type" => "page", "post_status" => $status, "title" => $label));
    if (count($p) !== 1) { WP_CLI::error("Missing " . $label); }
    return $p[0]->ID;
  };
  printf("%d %d", $find("Native FAQ verification", "publish"), $find("Private FAQ draft", "draft"));
') || fail "FAQ published/draft pages were not imported"
read -r faq_id faq_draft_id <<<"$faq_ids"
wp option update page_on_front "$faq_id" >/dev/null
wp option update show_on_front page >/dev/null
faq_base="http://127.0.0.1:$port"
faq_html=$(curl -fsSL "$faq_base/")
if grep -qiE 'Fatal error|Warning:|Notice:|Deprecated:' <<<"$faq_html"; then
  fail "FAQ page emitted a PHP warning (HTML: $(save faq-warning "$faq_html"))"
fi
[[ $faq_html == *'<summary>Primary question one</summary>'* && $faq_html == *'name="studiora-faq-'* &&
   $faq_html == *'"@type":"FAQPage"'* && $faq_html != *'Unreviewed sample'* ]] ||
  fail "published FAQ missed native grouping, safely authored data, or sample exclusion (HTML: $(save faq-home "$faq_html"))"
if [[ ${STUDIORA_WP_EDITOR_BROWSER:-0} == 1 ]]; then
  node "$here/../../frontend/e2e/wordpress-faq-roundtrip.cjs" "$faq_base" "$faq_id" "$faq_draft_id" ||
    fail "stock FAQ did not preserve grouping, editing or updated structured data"
fi
faq_saved=$(wp post get "$faq_id" --field=post_content)
if grep -Eq '<details[^>]* name=|application/ld\+json' <<<"$faq_saved"; then
  fail "runtime FAQ markup was stored instead of leaving native blocks intact"
fi
wp post meta update "$faq_id" _studiora_seo_noindex 1 >/dev/null
faq_noindex=$(curl -fsSL "$faq_base/")
[[ $faq_noindex == *'Primary question two'* && $faq_noindex != *'"@type":"FAQPage"'* ]] ||
  fail "a noindex FAQ lost its visible content or emitted structured data"
wp post meta delete "$faq_id" _studiora_seo_noindex >/dev/null
pass "native FAQ behavior and current authored structured data render on WordPress $(wp core version) (Woo ${STUDIORA_FRESH_FAQ_WOO:-off})"
