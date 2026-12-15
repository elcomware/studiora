# Image source insertion fix

Use the existing media field and compact tool dialog. Do not create an image
node from the main Insert ribbon or a region action until the user picks a
local image or provides a valid HTTP(S) URL. Cancel leaves the design and undo
history untouched. An existing required image source stays intact while its
replacement URL is incomplete. Clearing the web-address input must never
take focus away or remove the input. Surface actual upload errors in place.
Keep required-source validation in the permanent document.

Browser regression: add via web, erase and retype, upload a rejected file and
retry successfully, cancel without changing the page, then reload and verify
both images. Check the shared media field against image and video use.
