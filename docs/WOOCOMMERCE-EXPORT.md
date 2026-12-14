# Exporting a WooCommerce storefront

1. Start an ordinary **WordPress** website or theme project in Studiora.
   WooCommerce is an export option, not a separate local CMS.
2. In **General → Website settings → Storefront layouts**, assign templates
   to your catalog, product, cart or checkout if you want a custom shell.
   Each layout needs a content slot. Unassigned views use the built-in
   store shell. Edit your site's branding, navigation and spacing in the
   normal Studio. Product information lives in WooCommerce, not Studio.
3. From **File → Export…**, choose **WooCommerce**. Install the theme
   ZIP on WordPress with WooCommerce installed. For a website project,
   ordinary pages, menus and media stay in the separate content export.
4. In WordPress, review the shop, cart, checkout and account page
   assignments in WooCommerce. The actual cart and checkout blocks
   belong in the assigned pages. Configure taxes, shipping, policies and
   payment methods in WooCommerce and test them on a staging site before
   accepting orders.

The export does not ship WooCommerce itself, configure payments, create
a product inventory or migrate customer and order data. Studio's local
canvas is not a running WooCommerce store. The fresh-store check uses
one fictional product and verifies routes and a guest cart without
placing an order or charging anyone.

### Single product fields

Under **General → Website settings → Storefront layouts**, add, remove,
and order native product fields: title, images, price, short description,
rating, SKU, Add to cart, and details. They render in the product layout’s
content slot (or in the default shell if no layout is selected). Prices
and products are always read from WooCommerce, never stored in Studio.
Remove all fields to keep WooCommerce’s complete default product view.
