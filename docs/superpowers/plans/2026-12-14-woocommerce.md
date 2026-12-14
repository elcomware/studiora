# M7: WooCommerce storefront export

**Goal.** Let a Studio design export a WooCommerce storefront using its
own header, footer and style tokens and WooCommerce's own shop, product,
cart and checkout experience. Existing WordPress and static exports stay
unchanged. No bundled WooCommerce, gateway credentials or order
processing code, and no touching existing store configuration.

## Design

- Add the WooCommerce adapter behind the existing registry entry. Delegate
  the WordPress theme and optional portable content build to the existing
  adapter; layer only the WooCommerce-specific templates and explain the
  installed-plugin prerequisite. Keep the home-CMS/live flag off until it
  actually has its own tested runtime. Avoid a duplicate renderer.
- Use additive neutral storefront template slots (shop, product, cart and
  checkout), preserving ordinary WordPress page roles. Report those slots
  on plain WordPress/HTML exports instead of silently dropping them.
  Keep products, orders, payment, tax, shipping and currencies in the CMS.
- Use registered native WooCommerce blocks for a current-version shop
  listing and single product. Reference its documented
  [block template hierarchy](https://developer.woocommerce.com/docs/theming/block-theme-development/template-hierarchy/);
  extend the authored shell rather than inventing a parallel catalog or
  importing proprietary layouts.
- Keep `core/post-content` in the cart and checkout templates; the
  assigned pages themselves must hold the corresponding WooCommerce
  blocks. Follow the official
  [cart/checkout theming guidance](https://developer.woocommerce.com/docs/theming/block-theme-development/cart-and-checkout/)
  and use shared visual tokens, not selectors into private DOM internals.
  Fresh fixture pages can be created by WooCommerce. Do not overwrite an
  established shop's page assignments or existing product data.

## Work order

1. Write red tests for available export with unchanged default targets,
   known block names and required four template roles. Gate registry
   exposure until the real stock installation works.
2. Implement the minimal target. Use public template identifiers and
   confirm the pinned WooCommerce version against official release
   sources and the repository's fixed WordPress version before
   committing the fixture. Write the design schema/compatibility checks
   before adding new props.
3. Use a fresh disposable WordPress + WooCommerce instance. Import theme
   and ordinary content; create synthetic simple and variable products
   in WooCommerce, create/assign WooCommerce core pages using its own
   setup, and verify shop and product routes/styles. Add a synthetic item
   to cart and open checkout; no charge, no real order submission, no
   real customer information and no external services. Parse registered
   blocks and cover small and wide browser sizes.
4. Add visual editing/preview for each storefront template, with
   explicit sample data and preview-only buttons. Publish exact tests and
   update the atlas after both adapter and UI work. Don't equate an
   export target with a commerce app, an operational payment provider,
   or a verified live store.

## Authoring assignments

Add optional `site.storefront` references for the catalog, product, cart
and checkout layouts. Each reference names an existing Studio template
with a content slot. Unspecified roles use the tested fallback shell.
The WooCommerce compiler puts native content into the slot, preserving
the template's authored surrounding regions. Cart and checkout slots
remain native post-content so WooCommerce can inspect the assigned site
pages. The ordinary WordPress and HTML targets keep the source layouts
available for their regular pages and report that they cannot apply the
storefront assignments. The Studio settings panel selects templates,
with the existing template editor used for layout changes.

### Existing settings panel checklist

This is one small addition to General → Site settings, not a new screen.
Follow Search and sharing: a native, keyboard-operable details section,
four compact labelled selects with a visible default, and muted helper text.
Keep ordinary pages, the canvas and the editor shell unchanged. Show only
layouts with a content slot; autosave and undo use the existing document
path. Translate inspector captions, not authored template labels.
