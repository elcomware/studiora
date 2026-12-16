// Called by the disposable stock WordPress fixture. Do not submit checkout.
const { chromium, expect } = require("@playwright/test");

async function main() {
  const [product, cart, checkout, cartAPI] = process.argv.slice(2);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  try {
    await page.goto(product, { waitUntil: "domcontentloaded" });
    const hero = page.locator("#fresh-hero-slider .studiora-slideshow");
    const second = hero.locator(".slide").nth(1);
    const next = hero.getByRole("button", { name: "Next slide", exact: true });
    await expect(second).toHaveAttribute("inert", "");
    await next.press("Enter");
    await expect(second).toHaveClass(/is-current/);
    await expect(next).toBeFocused();
    await expect(page.locator("#fresh-hero-form")).toContainText("This form is not set up to receive messages yet.");
    await expect(page.locator("#fresh-hero-form form")).toHaveCount(0);
    await page.getByRole("button", { name: "Add to cart", exact: true }).click();
    await expect.poll(async () => {
      const response = await page.request.get(cartAPI);
      return response.ok() ? (await response.json()).items_count : -1;
    }, { timeout: 20_000 }).toBe(1);
    await page.goto(cart, { waitUntil: "domcontentloaded" });
    const basket = page.locator(".wp-block-woocommerce-cart");
    await expect(basket.getByText("Fixture Studio Notebook", { exact: true }).first()).toBeVisible({ timeout: 20_000 });

    await page.goto(checkout, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Designed in the Studio" })).toBeVisible();
    const order = page.locator(".wp-block-woocommerce-checkout");
    await expect(order.getByText("Fixture Studio Notebook", { exact: true }).first()).toBeVisible({ timeout: 20_000 });
    console.log("Browser: the guest item is visible in the hydrated WooCommerce cart and checkout.");
  } catch (error) {
    console.error("WooCommerce browser path:", page.url());
    console.error((await page.locator("body").innerText()).slice(0, 1800));
    throw error;
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
