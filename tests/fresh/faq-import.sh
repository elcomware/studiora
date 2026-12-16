# Sourced only during setup of the disposable stock WordPress FAQ fixture.
wp plugin install wordpress-importer --version=0.9.7 --activate >/dev/null || fail "stock importer did not activate for FAQ fixture"
dc run --rm -T -v "$STUDIORA_FRESH_FAQ_DIR:/faq:ro" cli wp import /faq/content.xml --authors=skip >/dev/null ||
  fail "FAQ native content did not import"
wp plugin deactivate wordpress-importer >/dev/null
faq_fixture_imported=1
