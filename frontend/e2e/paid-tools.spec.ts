import { expect, test, type Page } from "@playwright/test";
import { audit } from "./fixtures/audit";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";

// The advanced tools come with the paid plans. Here nothing is bought.
test.use({ actionTimeout: 10_000 });
const onSale = async (page: Page) => {
  await page.route("**/call/2433714775", (route) => route.fulfill({ json: { available: true, online: true, page: "", licences: [], addOns: [], leftOut: [], problem: "" } }));
  await page.route("**/call/821008632", (route) => route.fulfill({ json: { currency: "USD", plans: [["Mini", "tools"], ["Translator", "translator"], ["Ultimate", "pro"]].map(([title, product], id) => (
    { id: `${id}`, title, description: "", price: 10, computers: 3, features: [], products: [product], buy: "" })) } }));
};
const saved = (page: Page) => expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

test("a locked tool says what it does and where to get it, in the ribbon and the inspector", async ({ page }) => {
  await onSale(page);
  await page.goto("/");
  await createProject(page, "Without the advanced tools");
  const ribbonTab = (name: string) => page.locator(".ribbon").getByRole("tab", { name, exact: true }).click();
  const card = page.getByRole("dialog");
  await ribbonTab("Components");
  await page.locator('[data-command="insert-tabs"]').click();
  await expect(card).toHaveAccessibleName("Tabs");
  await expect(card).toContainText("Only available with Mini or Ultimate.");
  const box = (await card.boundingBox())!;
  expect(box.width).toBeLessThan(300);
  expect(box.height).toBeLessThan(120);
  await audit(page, "a tool that a plan adds");
  await card.getByRole("button", { name: "See plans" }).click();
  await expect(card).toHaveAccessibleName("Do more with Studiora");
  await expect(card.getByRole("button", { name: "Get Mini", exact: true })).toBeVisible();
  await expect(card.getByRole("button", { name: "Get it · $10.00 a year, Translator", exact: true })).toBeVisible();
  await audit(page, "the plans");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-command="insert-details"] .paid-mark')).toHaveCount(0);
  // What free tools can make by hand locks too, and what makes it stays free.
  for (const [id, name] of [["add-hero", "Hero section"], ["add-image-with-text", "Image with text"], ["header-presets", "Header and footer layouts"],
    ["footer-columns", "Footer columns"]]) {
    await clickRibbonCommand(page, id, id.startsWith("add-") ? "Ready-made sections" : "Site parts");
    await expect(card).toHaveAccessibleName(name);
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
  }
  await ribbonTab("Elements");
  for (const [id, name] of [["insert-description-list", "Description list"], ["insert-download-list", "Download list"], ["paste-list", "Paste list"]]) {
    await clickRibbonCommand(page, id, "Lists and quotes");
    await expect(card).toHaveAccessibleName(name);
    await page.keyboard.press("Escape");
  }
  await expect(page.locator('[data-command="insert-list"] .paid-mark')).toHaveCount(0);

  await page.frameLocator("iframe.canvas").getByRole("heading", { level: 1 }).first().click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Motion", exact: true }).click();
  await expect(inspector.locator("#st-rotate")).toHaveCount(0);
  await inspector.locator('[data-paid-tool="motion"]').click();
  await expect(card).toHaveAccessibleName("Motion");
  await page.keyboard.press("Escape");
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  await inspector.getByRole("button", { name: "Advanced CSS" }).click();
  await expect(card).toHaveAccessibleName("CSS and source code");
  await page.keyboard.press("Escape");
  await page.locator(".ribbon").getByRole("tab", { name: "Format", exact: true }).click();
  await page.locator('[data-command="select-parent"]').click();
  await inspector.getByRole("radio", { name: "Video", exact: true }).click();
  await expect(card).toHaveAccessibleName("Moving and fixed backgrounds");
  await page.keyboard.press("Escape");
  await expect(inspector.getByRole("radio", { name: "Video", exact: true })).not.toBeChecked();
  await inspector.locator('summary:has-text("Gradient and texture")').click();
  await expect(inspector.locator("#st-backgroundOverlay")).toBeVisible();
  await expect(inspector.locator("#st-texture")).toHaveCount(0);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Show paid tools in the menus").uncheck();
  await page.getByRole("dialog", { name: "Preferences" }).getByRole("button", { name: "Close" }).click();
  await expect(inspector.getByRole("button", { name: "Advanced CSS" })).toHaveCount(0);
  await ribbonTab("Components");
  await expect(page.locator('[data-command="insert-details"]')).toBeVisible();
  await expect(page.locator('[data-command="insert-tabs"]')).toHaveCount(0);
  await expect(page.locator(".paid-mark")).toHaveCount(0);
});

test("what a project already uses stays, and its words can change, after the plan", async ({ page }) => {
  await withTools(page);
  await page.goto("/");
  await createProject(page, "Tools after the plan");
  const canvas = page.frameLocator("iframe.canvas");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const ribbonTab = (name: string) => page.locator(".ribbon").getByRole("tab", { name, exact: true }).click();
  await canvas.getByRole("heading", { level: 1 }).first().click();
  await ribbonTab("Components");
  await clickRibbonCommand(page, "insert-tabs", "Objects");
  await expect(canvas.getByText("First tab", { exact: true })).toBeVisible();
  await canvas.getByRole("heading", { level: 1 }).first().click();
  await page.locator(".ribbon").getByRole("tab", { name: "Format", exact: true }).click();
  await clickRibbonCommand(page, "rotate", "Motion and links");
  await inspector.locator("#st-rotate").fill("5");
  await inspector.locator("#st-rotate").press("Tab");
  await expect(canvas.getByRole("heading", { level: 1 }).first()).toHaveCSS("rotate", "5deg");
  await saved(page);

  await page.unrouteAll();
  await page.reload();
  const title = canvas.getByRole("heading", { level: 1 }).first();
  await expect(title).toHaveCSS("rotate", "5deg");
  await canvas.getByText("First tab", { exact: true }).click();
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByRole("button", { name: "All tabs…" }).click();
  await expect(inspector.locator('[data-paid-tool="tabs"]')).toBeVisible();
  await expect(inspector.getByRole("button", { name: "Add tab" })).toHaveCount(0);

  await title.click();
  await inspector.getByRole("tab", { name: "Motion", exact: true }).click();
  await expect(inspector.locator('[data-paid-tool="motion"]')).toBeVisible();
  await inspector.getByRole("button", { name: /^Reset.*Motion$/ }).click();
  await expect(title).not.toHaveCSS("rotate", "5deg");
  await saved(page);
});
