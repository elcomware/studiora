# M6: Optional WordPress contact form

**Outcome.** Add a small, usable contact form element to Studiora. Authors
pick its labels and place it on a page. WordPress site owners can turn on
delivery to a configured inbox after handover. HTML exports and an
unconfigured WordPress site must not show an apparently working Send button.

**Boundary.** Separate the presentation from delivery. Keep the local
preview companion local; no REST or content-sync endpoints on production.
Build a clean optional WordPress contact plugin archive only for projects
using contact. Nothing is enabled during an export. No remote service,
stored message archive, file upload, visitor-controlled subject or recipient,
or CAPTCHA in this first pass. Static HTML reports that it needs a delivery
backend. Local Studio preview never sends messages.

## Contract and implementation order

- [ ] Add neutral `contact-form` to the design vocabulary, renderer
  coverage and TypeScript mirror. Use a fixed name, email and message field
  set, plain-text optional labels, button label and optional same-site
  privacy link. Leave validation of syntactically valid safe links with
  `design`. Add a scoped test case for unescaped/malformed entered
  text and unknown props. Introduce no new top-level schema version for an
  additive optional element.
- [ ] Compile the static canvas to accessible labelled controls with a
  clear disabled/demo state. In static exports report at the exact node
  path that delivery is not configured. Share presentation conventions
  across targets without adding a template dependency to the domain.
- [ ] In the WordPress adapter emit a native core HTML block with inert fallback
  markup and a contact marker, and preserve that path in WXR imports (verify both page and
  theme placement). All pages and theme blocks must work when the contact
  plugin is absent. Use an explicitly inactive or unavailable contact
  message then; do not emit an unrecognised shortcode to visitors. Export
  the optional plugin archive only if the design uses the element and
  the build is not the local live runtime. Run template registration,
  archive naming and stock-without-plugin tests before enabling the UI.
- [ ] Add a separate WordPress contact plugin with a Settings screen
  restricted to `manage_options`. Default disabled; require the owner to
  save a valid recipient. Submit through
  [admin_post_nopriv](https://developer.wordpress.org/reference/hooks/admin_post_nopriv/)
  (and the logged-in counterpart) with MIME-safe scalar validation and
  size limits, a nonce, a small bounded rate limit, a honeypot and a local
  return path. [Nonces](https://developer.wordpress.org/apis/security/nonces/)
  are not bot protection or authorization. Never trust forwarded address
  headers. Keep no persistent message body or raw identifier, and send only
  to saved settings. Use a static subject and include the sender in the
  plain-text body rather than custom headers. After valid
  [wp_mail](https://developer.wordpress.org/reference/functions/wp_mail/),
  show only acceptance by the local mail system, not guaranteed delivery.
  A blocked submit or mail error shows a recoverable status with no
  message data in locations or logs. Capture success with WordPress
  [pre_wp_mail](https://developer.wordpress.org/reference/hooks/pre_wp_mail/)
  in fixtures, without sending actual mail.
- [ ] Add an accessible labelled inspector and ribbon command under
  Elements. Preview placement, labels, keyboard order and disabled status.
  While partially implemented, keep the control unavailable and name M6.
  Add French operator captions if interface localization lands first.
- [ ] Verify in fresh stock WordPress: absent plugin, installed but
  disabled, administrator setup, allowed guest POST to the mail fixture,
  invalid fields and disabled delivery, local return, rendered status,
  and no unregistered blocks on either side. Test in Chromium and run
  the full five-check matrix. Document absence of CAPTCHA, external SMTP
  and inbox tracking rather than calling them implemented.

Exit: retain a network-free preview, no accidental live email on install,
and clear export compatibility. Publish evidence and close only the
supported slice of the atlas. Do not publish a production release.
