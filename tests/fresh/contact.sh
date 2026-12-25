#!/usr/bin/env bash
# This fixture is sourced by verify.sh and runs only on its throwaway,
# isolated WordPress. No email is actually sent.
[[ $imported == *'This form is not set up to receive messages yet.'* &&
   $imported == *'data-studiora-contact="1"'* &&
   $imported != *'name="contact_token"'* ]] ||
  fail "imported contact block does not degrade safely without the plugin"

dc run --rm -T -v "$STUDIORA_FRESH_CONTACT_ZIP:/exports/contact.zip:ro" cli \
  wp plugin install /exports/contact.zip --activate >/dev/null ||
  fail "optional contact plugin did not install"
is_enabled=$(wp eval 'echo studiora_contact_settings()["enabled"] ? "yes" : "no";')
[ "$is_enabled" = "no" ] || fail "contact plugin enabled sending on activation"
inactive=$(curl -fsSL "http://127.0.0.1:$port/")
[[ $inactive == *'This form is not set up to receive messages yet.'* &&
   $inactive != *'name="contact_token"'* ]] || fail "unconfigured plugin exposes submit controls"

wp eval '
  $folder = WP_CONTENT_DIR . "/mu-plugins/";
  wp_mkdir_p($folder);
  $code = <<<'\''PHP'\''
<?php
add_filter( "pre_wp_mail", static function ($unused, $args) {
    update_option("studiora_contact_mail", $args, false);
    update_option("studiora_contact_mail_count", 1 + (int) get_option("studiora_contact_mail_count", 0), false);
    return true;
}, 10, 2);
PHP;
  if (false === file_put_contents($folder . "fixture-mail.php", $code)) {
    WP_CLI::error("could not install local mail capture");
  }
  update_option("studiora_contact", studiora_contact_sanitize(array("recipient" => "fixture@example.invalid", "enabled" => true)));
' >/dev/null || fail "contact form setup or local mail fixture failed"

[ "$(wp eval 'echo studiora_contact_settings()["enabled"] ? "yes" : "no";')" = yes ] ||
  fail "contact delivery setting did not become enabled"

enabled=$(curl -fsSL "http://127.0.0.1:$port/")
[[ $enabled == *'name="contact_token"'* ]] ||
  fail "configured contact form did not render (HTML: $(save contact "$enabled"))"
[[ $enabled == *'Your full name'* && $enabled == *'Send test enquiry'* ]] ||
  fail "imported contact labels did not render (HTML: $(save contact "$enabled"))"
[[ $enabled == *'name="answer[0]"'* && $enabled == *'Send answers'* && $enabled == *'value="studiora_form_send"'* &&
   $inactive == *'Fresh question'* && $inactive != *'name="answer[0]"'* ]] ||
  fail "a form of the author's own did not render (HTML: $(save form "$enabled"))"
# Let WordPress supply the expected link. Stock installs may use plain,
# dated or post-name permalinks; the fixture must not change this setting.
privacy_link=$(wp eval '
  $page = get_page_by_path("about", OBJECT, "page");
  if (!$page || $page->post_status !== "publish") { WP_CLI::error("missing imported privacy page"); }
  echo get_permalink($page);
')
printf '%s' "$enabled" | python3 -c '
from html.parser import HTMLParser
import sys

class PrivacyLink(HTMLParser):
    in_form = False
    matched = False
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "form":
            self.in_form = (a.get("action") or "").endswith("/wp-admin/admin-post.php")
        if self.in_form and tag == "a" and a.get("href") == sys.argv[1]:
            self.matched = True
    def handle_endtag(self, tag):
        if tag == "form":
            self.in_form = False

p = PrivacyLink()
p.feed(sys.stdin.read())
sys.exit(0 if p.matched else 1)
' "$privacy_link" || fail "contact form did not link to the native permalink $privacy_link"
grep -qiE "Fatal error|Warning:|Notice:|Deprecated:" <<<"$enabled" && fail "PHP error in rendered contact form"
kept=$(wp eval '
  $raw = "<div class=\"studiora-contact\" data-studiora-contact=\"1\"><p>This form is not set up to receive messages yet.</p></div><p>Keep my text</p>";
  echo studiora_contact_render($raw) === $raw ? "yes" : "no";
')
[ "$kept" = yes ] || fail "contact plugin rewrote unrelated manual HTML"

fields=$(printf '%s' "$enabled" | python3 -c '
from html.parser import HTMLParser
import sys

class FormFields(HTMLParser):
    values = {}
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "input" and a.get("name") in ("contact_token", "return_id"):
            self.values[a["name"]] = a["value"]

p = FormFields()
p.feed(sys.stdin.read())
print(p.values["contact_token"], p.values["return_id"])
') || fail "contact form hidden fields missing"
read -r contact_token return_id <<<"$fields"
contact_post() {
  curl -fsS -D - -o /dev/null "http://127.0.0.1:$port/wp-admin/admin-post.php" \
    --data 'action=studiora_contact_send' --data "return_id=$return_id" \
    --data-urlencode "contact_token=$1" --data-urlencode "contact_email=$2" \
    --data-urlencode 'contact_name=Fresh fixture' --data-urlencode 'contact_message=Test from the isolated fixture.' \
    --data 'company_website=' | tr -d '\r'
}
invalid=$(contact_post "$contact_token" not-an-email)
[[ $invalid == *' 303 '* && $invalid == *'studiora_contact_result=fields'* ]] || fail "invalid contact fields were not refused"
rejected=$(contact_post 'invalid' 'visitor@example.invalid')
[[ $rejected == *' 303 '* && $rejected == *'studiora_contact_result=retry'* ]] || fail "invalid contact nonce was not refused"
[ "$(wp eval 'echo (int) get_option("studiora_contact_mail_count", 0);')" = '0' ] || fail "invalid request reached mail capture"
unsealed=$(curl -fsS -D - -o /dev/null "http://127.0.0.1:$port/wp-admin/admin-post.php" \
  --data 'action=studiora_form_send' --data "return_id=$return_id" --data 'definition=e30=' --data 'seal=0' --data 'answer[0]=x' | tr -d '\r')
[[ $unsealed == *' 303 '* && $unsealed == *'studiora_form_result=retry'* ]] || fail "a form the site did not write was not refused"
sent=$(contact_post "$contact_token" 'visitor@example.invalid')
[[ $sent == *' 303 '* && $sent == *"Location: http://127.0.0.1:$port/"* &&
   $sent == *'studiora_contact_result=accepted'* ]] || fail "guest contact request was not accepted and redirected locally"
limited=$(contact_post "$contact_token" 'visitor@example.invalid')
[[ $limited == *' 303 '* && $limited == *'studiora_contact_result=wait'* ]] || fail "rapid duplicate submit was not limited"
mail=$(wp eval 'echo wp_json_encode(get_option("studiora_contact_mail"));')
printf '%s' "$mail" | python3 -c '
import json, sys
m = json.load(sys.stdin)
assert m["to"] == "fixture@example.invalid"
assert "visitor@example.invalid" in m["message"]
assert "Test from the isolated fixture." in m["message"]
assert not m["headers"]
' || fail "unexpected contact recipient, body or headers"
[ "$(wp eval 'echo (int) get_option("studiora_contact_mail_count", 0);')" = '1' ] || fail "duplicate request reached mail capture"
accepted=$(curl -fsSL "http://127.0.0.1:$port/?studiora_contact_result=accepted")
[[ $accepted == *'role="status"'* && $accepted == *'mail system.'* ]] || fail "contact result is not visible"
wp plugin deactivate studiora-contact >/dev/null
pass "optional contact plugin accepts a valid guest message through the local mail fixture; HTML-only fallback, setup, validation and rate limit verified"
