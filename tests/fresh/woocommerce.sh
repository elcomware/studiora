#!/usr/bin/env bash
# Sourced only for a disposable stock WordPress/WooCommerce fixture.
# No real order, payment, customer or outgoing mail is involved.
# Test the version of the plugin actually loaded by WordPress, rather
# than matching the presentation (and notices) from "wp plugin get".
woo_details=$(wp eval 'printf("studiora-woo-version=%s\n", WC()->version);')
woo_version=$(printf '%s\n' "$woo_details" | sed -n 's/^studiora-woo-version=//p')
[ "$woo_version" = '11.3.2' ] || fail "unexpected active WooCommerce version: ${woo_version:-unreported}"
wp option update woocommerce_allow_tracking no >/dev/null
wp option update woocommerce_coming_soon no >/dev/null
wp option update woocommerce_store_pages_only no >/dev/null
wp option update woocommerce_currency USD >/dev/null
wp rewrite structure '/%postname%/' --hard >/dev/null
pid=$(wp eval '
  WC_Install::create_pages();
  $p = new WC_Product_Simple();
  $p->set_name("Fixture Studio Notebook");
  $p->set_slug("fixture-studio-notebook");
  $p->set_regular_price("12.50");
  $p->set_description("Synthetic catalog item for the Studiora validation.");
  $p->set_virtual(true);
  $p->set_status("publish");
  echo $p->save();
')
[[ $pid =~ ^[1-9][0-9]*$ ]] || fail "no synthetic WooCommerce product"
links=$(wp eval "
  echo json_encode(array(
    'shop' => wc_get_page_permalink('shop'),
    'product' => get_permalink($pid),
    'cart' => wc_get_cart_url(),
    'checkout' => wc_get_checkout_url(),
    'cart_api' => rest_url('wc/store/v1/cart')
  ));
")
extract_url() {
  python3 -c 'import json, sys; o=json.load(sys.stdin); u=o[sys.argv[1]]; assert u and u.startswith(sys.argv[2]); print(u)' \
    "$1" "http://127.0.0.1:$port/" <<<"$links"
}
shop=$(extract_url shop)
product=$(extract_url product)
cart=$(extract_url cart)
checkout=$(extract_url checkout)
cart_api=$(extract_url cart_api)
for name in shop product cart checkout cart_api; do
  [ -n "${!name}" ] || fail "store URL missing: $name"
done

catalog=$(curl -fsSL "$shop")
single=$(curl -fsSL "$product")
[[ $catalog == *'wp-block-woocommerce-product-collection'* && $catalog == *'Fixture Studio Notebook'* &&
   $catalog == *'Designed in the Studio'* ]] ||
  fail "native catalog or synthetic product did not render (HTML: $(save woo-catalog "$catalog"))"
[[ $single == *'Fixture Studio Notebook'* && $single == *'single_add_to_cart_button'* &&
   $single == *'wp-block-woocommerce-product-price'* && $single == *'Designed in the Studio'* ]] ||
  fail "native product or Add to cart did not render (HTML: $(save woo-product "$single"))"
[[ $single == *'id="fresh-hero-form"'* && $single == *'data-studiora-contact="1"'* &&
   $single == *'This form is not set up to receive messages yet.'* && $single != *'name="contact_token"'* &&
   $single == *'id="fresh-hero-slider"'* && $single == *'Hero first feature'* &&
   $single == *'Hero second feature'* && $single == *'studiora-slideshow.js'* ]] ||
  fail "WooCommerce did not preserve the authored hero or contact fallback"
[[ $single == *'id="fresh-pricing-comparison"'* && $single == *'Fixture Plus (Recommended)'* &&
   $single == *'<th scope="row">Monthly rates</th><td>10 €</td><td>20 €</td>'* &&
   $single == *'<th scope="row">Yearly rates</th><td>100 €</td><td>200 €</td>'* &&
   $single == *'<th scope="row">Shared fixture storage</th><td>Not included</td><td>Included</td>'* ]] ||
  fail "WooCommerce did not preserve the native pricing comparison"
pass "WooCommerce renders both pricing periods and the shared scoped feature row"
[[ $single == *'id="fresh-gallery"'*'alt="Gallery port"'*'Native gallery port caption'*'alt="Gallery pier"'*'Native gallery pier caption'* ]] ||
  fail "WooCommerce did not preserve the native gallery photos and captions in authored order"
pass "WooCommerce renders the Gallery fallback photos and captions in authored order"
[[ $single == *'divider-style-double'* && $single == *'id="fresh-double-rule"'* &&
   $single == *'An authored divider caption'* ]] ||
  fail "WooCommerce did not preserve the native divider and editable caption"
pass "WooCommerce renders the native Divider fallback without an order"
[[ $single == *'id="fresh-grid-layout"'*'First native grid cell body'*'Second native grid cell body'* ]] ||
  fail "WooCommerce lost the grid content or its reading order"
pass "WooCommerce renders native Grid Groups in reading order"
[[ $single == *'id="fresh-spanned-grid"'*'Spanned native lead'*'Spanned native middle'*'Spanned native tail'* ]] ||
  fail "WooCommerce lost authored content or reading order in the stacked grid-span fallback"
pass "WooCommerce renders the grid-span fallback in reading order"
[[ $single == *'id="fresh-follow-grid"'*'Nested native title'*'Nested native price'* ]] ||
  fail "WooCommerce lost the nested native stack or its reading order"
pass "WooCommerce renders the nested grid as ordered editable-content markup"
[[ $single == *'id="fresh-nested-list"'*'Parent native list item'*'First nested native item'*'Second nested native item'*'Following native list item'* ]] ||
  fail "WooCommerce lost the nested list content or its reading order"
pass "WooCommerce renders native nested lists in reading order"
[[ $single == *'id="fresh-per-item-markers"'*'Native marked support'*'studiora-item-marker-cross'*'Native express not included'*'Native marked nested detail'*'Native marked reporting'* ]] ||
  fail "WooCommerce did not retain the single native item marker, nesting and authored reading order"
pass "WooCommerce kept the single native list item marker"
[[ $single == *'id="fresh-feature-availability"'*'Included</strong>'*'Priority support'*'Not included</strong>'*'Express delivery'*'Separate native detail'*'Partly included</strong>'*'Historical backup'* ]] ||
  fail "WooCommerce did not retain meaningful native feature labels and reading order"
pass "WooCommerce kept the written native feature availability states"
[[ $single == *'id="fresh-description-list"'*'Service hours'*'full hours'*'Response time'*'Two working days'* ]] ||
  fail "WooCommerce did not retain the native description pairs"
pass "WooCommerce kept the term and explanation pairs in native content"
[[ $single == *'studiora-steps-horizontal'*'id="fresh-steps-list"'*'Native step nine'*'native step eight'*'Native step seven'* ]] ||
  fail "WooCommerce lost native step timeline order"
pass "WooCommerce kept the reversed native step list in reading order"




[[ $single == *'studiora-marker-color-accent studiora-marker-size-large studiora-marker-gap-wide'* ]] ||
  fail "WooCommerce lost native marker colour, size or spacing in its theme"
pass "WooCommerce storefront kept the authored native list marker styling"


woocommerce_jar=$(mktemp)
if ! curl -fsSL --cookie-jar "$woocommerce_jar" --cookie "$woocommerce_jar" \
  "http://127.0.0.1:$port/?add-to-cart=$pid" -o /dev/null; then
  rm -f "$woocommerce_jar"
  fail "could not add synthetic item to a disposable guest cart"
fi
cart_html=$(curl -fsSL --cookie "$woocommerce_jar" "$cart")
checkout_html=$(curl -fsSL --cookie "$woocommerce_jar" "$checkout")
cart_json=$(curl -fsSL --cookie "$woocommerce_jar" "$cart_api")
rm -f "$woocommerce_jar"
printf '%s' "$cart_json" | python3 -c '
import json, sys
cart = json.load(sys.stdin)
assert cart["items_count"] == 1
assert cart["items"][0]["name"] == "Fixture Studio Notebook"
' || fail "the WooCommerce session lost its synthetic cart item"
# Woo's HTML can contain empty-cart fallback content before scripts
# hydrate. Require the native block and the populated live Store API
# above; assert the visible line item in Chromium when the CI gate runs.
[[ $cart_html == *'wp-block-woocommerce-cart'* ]] ||
  fail "the designated cart page did not render the native WooCommerce block (HTML: $(save woo-cart "$cart_html"))"
if [[ ${STUDIORA_WOO_BROWSER:-0} = 1 ]]; then
  node "$here/../../frontend/e2e/woocommerce-runtime.cjs" "$product" "$cart" "$checkout" "$cart_api" ||
    fail "the populated cart or checkout is not visible in the browser"
fi
[[ $checkout_html == *'wp-block-woocommerce-checkout'* && $checkout_html == *'Designed in the Studio'* ]] ||
  fail "the assigned checkout page did not render the native block (HTML: $(save woo-checkout "$checkout_html"))"
for page_html in "$catalog" "$single" "$cart_html" "$checkout_html"; do
  if grep -qiE 'Fatal error|Warning:|Notice:|Deprecated:' <<<"$page_html"; then
    fail "PHP errors in store view (HTML: $(save woo-php "$page_html"))"
  fi
done
[ "$(wp eval 'echo wc_orders_count("processing") + wc_orders_count("completed");')" = 0 ] ||
  fail "store fixture must not create a processing or completed order"
pass "WooCommerce 11.3.2 renders native catalog, product, guest cart and checkout inside the authored layouts; no order was placed"
