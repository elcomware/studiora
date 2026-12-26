import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { audit } from "./fixtures/audit";

// Starters that have yet to be bought stand among the others, with the plan
// that opens them. Here nothing is bought, and the pictures are made up.
test.use({ actionTimeout: 10_000 });
const picture = readFileSync(new URL("../src/screens/starter-covers/agency.webp", import.meta.url));
const onSale = async (page: Page) => {
  const paid = [["harbour", "Harbour", 3], ["summit", "Summit", 0]].map(([id, name, views]) => ({ id, name, views, kind: "template", kinds: ["site", "theme"], targets: null,
    description: "A finished website.", category: "Charity", pages: 15, languages: ["en"], addOn: true, product: `starters-${id}` }));
  let fetched = false;
  await page.route("**/call/2433714775", (route) => route.fulfill({ json: { available: true, online: true, page: "", licences: [], addOns: [], leftOut: [], problem: "" } }));
  await page.route("**/call/821008632", (route) => route.fulfill({ json: { currency: "USD", plans: [["Studiora Ultimate", 130, "pro"], ["Harbour", 30, "starters-harbour"], ["Studiora Mini", 50, "tools", "starters-harbour"]].map(([title, price, ...products], id) => (
    { id: `${id}`, title, description: "", price, computers: 3, features: [], products, buy: "" })) } }));
  await page.route("**/call/2534480276", (route) => { fetched = true; return route.fulfill({ json: true }); });
  await page.route("**/call/3156360008", async (route) => {
    const response = await route.fetch(), list = await response.json();
    await route.fulfill({ response, json: fetched ? [...list, ...paid] : list });
  });
  await page.route("**/starter-preview/**", (route) => route.fulfill({ contentType: "image/webp", body: picture }));
};

test("paid starters show their plan, and a click to use one tells where to get it", async ({ page }) => {
  await onSale(page);
  await page.goto("/");
  const cards = page.getByRole("region", { name: "Choose a starter" });
  await expect(cards.getByRole("button", { name: "Summit Ultimate", exact: true })).toBeVisible();
  const banner = page.locator(".launcher-showcase img");
  await expect(banner).toHaveCount(3);
  expect(await banner.evaluateAll((all) => all.slice(0, 2).map((item) => item.getAttribute("src"))), "premium ones lead the banner")
    .toEqual(["/starter-preview/harbour/cover.webp", "/starter-preview/summit/cover.webp"]);
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  await expect(preview, "a free starter has several pictures too").toContainText("Picture 1 of 4");
  await preview.getByRole("button", { name: "Previous picture" }).click();
  await expect(preview).toContainText("Picture 4 of 4");
  await expect(preview.locator("img")).toHaveAttribute("src", /business-3/);
  await expect.poll(() => preview.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1280);
  await cards.getByRole("button", { name: "Harbour Mini", exact: true }).click();
  await expect(preview).toContainText("Only available with Mini or Ultimate, or on its own for $30.00 a year.");
  await preview.getByRole("button", { name: "Next picture" }).click();
  await expect(preview).toContainText("Picture 2 of 4");
  await expect(preview.locator("img")).toHaveAttribute("src", "/starter-preview/harbour/view-1.webp");
  await audit(page, "a starter that a plan adds");
  const use = preview.getByRole("button", { name: "Use this starter" }), card = page.getByRole("dialog");
  await use.click();
  await expect(card).toHaveAccessibleName("Harbour");
  await expect(card).toContainText("Only available with Mini or Ultimate, or on its own for $30.00 a year.");
  expect((await card.boundingBox())!.height).toBeLessThan(120);
  await page.keyboard.press("Escape");
  await expect(use).toBeFocused();
  await use.click();
  await card.getByRole("button", { name: "See plans" }).click();
  await expect(card).toHaveAccessibleName("Do more with Studiora");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Starters", exact: true }).click();
  await expect(page.getByRole("region", { name: "Complete websites" }).locator(".plan-badge")).toHaveText(["Mini", "Ultimate"]);

  await page.getByRole("button", { name: "New project", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Harbour Mini", exact: true })).toBeAttached();
  const names = await page.locator(".setup-strip-name").allInnerTexts();
  expect(names.indexOf("Summit"), "before the bare ones").toBeLessThan(names.indexOf("Basic site"));
  await page.getByRole("radio", { name: "Harbour Mini", exact: true }).check();
  const stage = page.getByRole("region", { name: "Starter preview" });
  await stage.getByRole("button", { name: "Next picture" }).click();
  await expect(stage.locator(".setup-window img")).toHaveAttribute("src", "/starter-preview/harbour/view-1.webp");
  await page.getByRole("button", { name: "Create and open editor" }).click();
  await expect(card).toHaveAccessibleName("Harbour");
  await audit(page, "a new project with a starter that a plan adds");
  await page.keyboard.press("Escape");
  for (const [width, height] of [[1024, 640], [390, 760]]) {
    await page.setViewportSize({ width, height });
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(cards.getByRole("button", { name: "Summit Ultimate", exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `Home at ${width}`).toBeLessThanOrEqual(width);
  }
});

test("someone who hides paid things sees no paid starters", async ({ page }) => {
  await onSale(page);
  await page.addInitScript(() => localStorage.setItem("studiora.prefs", JSON.stringify({ showPaid: false })));
  let asked = 0;
  page.on("request", (request) => { if (/call\/(2534480276|821008632)/.test(request.url())) asked++; });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Add-ons", exact: true })).toBeVisible();
  await expect(page.locator(".launcher-starter")).toHaveCount(4);
  await expect(page.locator(".plan-badge")).toHaveCount(0);
  expect(asked, "nothing is asked of the shop").toBe(0);
});

test("the plans show what a buyer saves, and what it costs otherwise", async ({ page }) => {
  await onSale(page);
  await page.route("**/call/2433714775", (route) => route.fulfill({ json: { available: true, online: true, page: "", addOns: [], leftOut: [], problem: "",
    licences: [{ id: "lic_1", keyEnd: "MINI", updatesUntil: "2099-01-01", lastDay: "2099-01-08", notice: "", products: ["tools"], addOns: [] }] } }));
  await page.route("**/call/821008632", (route) => route.fulfill({ json: { currency: "USD", refundDays: null, plans: [["Dashboard", 24, 30, false], ["Translator", 40, 50, true], ["Harbour", 30, 0, false]].map(([title, price, usual, firstYear], id) => (
    { id: `${id}`, title, description: "", price, usual, firstYear, computers: 3, features: [], products: [`${title}`.toLowerCase()], buy: "" })) } }));
  await page.goto("/");
  await page.getByRole("button", { name: "Add-ons", exact: true }).click();
  await expect(page.locator(".plans-off")).toHaveText(["20% off with your plan. Usually $30.00 a year.", "20% off with your plan. For the first year, then $50.00 a year."]);
  await expect(page.getByRole("button", { name: "Get it · $24.00 a year, Dashboard", exact: true })).toBeVisible();
  await audit(page, "a buyer's lower prices");
});
