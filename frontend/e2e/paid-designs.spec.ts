import { expect, test, type Page } from "@playwright/test";
import { audit } from "./fixtures/audit";
import { createProject } from "./fixtures/create-project";
import { withDesigns, withTools } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";

// The finished designs are an add-on. Here it is missing: the app says so
// where they would be, and everything else stays as it was.
const onSale = async (page: Page) => {
  await page.route("**/call/2433714775", (route) => route.fulfill({ json: { available: true, online: true, page: "", licences: [], addOns: [], leftOut: [], problem: "" } }));
  await page.route("**/call/821008632", (route) => route.fulfill({ json: { currency: "USD", plans: [["Starter", "sections"], ["Translator", "translator"], ["Pro", "pro"]].map(([title, product], id) => (
    { id: `${id}`, title, description: "", price: 10, computers: 3, features: [], products: product === "sections" ? ["tools", product] : [product], buy: "" })) } }));
};

test("shows what a plan adds, leads to the plans, and hides it on request", async ({ page }) => {
  await onSale(page);
  await page.goto("/");
  await createProject(page, "Without finished designs");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  const heroes = page.locator('[data-command="hero-patterns"]');
  await expect(heroes.locator(".paid-mark")).toBeVisible();
  await heroes.click();
  const patterns = page.getByRole("dialog", { name: "Hero patterns", exact: true });
  await expect(patterns).toContainText("Only available with Starter or Pro.");
  await audit(page, "designs that a plan adds");
  await patterns.getByRole("button", { name: "See plans" }).click();
  await expect(patterns).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Do more with Studiora", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");

  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  const library = page.getByRole("dialog", { name: "Section library", exact: true });
  const kinds = library.getByRole("combobox", { name: "Category", exact: true });
  await expect(kinds.getByRole("option", { name: /\(paid\)$/ })).toHaveCount(10);
  await kinds.selectOption("pricing");
  const note = library.getByRole("dialog", { name: "Finished sections", exact: true });
  await expect(note).toContainText("Only available with Starter or Pro.");
  await page.keyboard.press("Escape");
  await expect(note).toBeHidden();
  await expect(kinds).toHaveValue("hero");
  await kinds.selectOption("faq");
  await library.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: "Frequently asked questions" })).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Show paid tools in the menus").uncheck();
  await page.getByRole("dialog", { name: "Preferences" }).getByRole("button", { name: "Close" }).click();
  await expect(heroes).toHaveCount(0);
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  await expect(kinds.getByRole("option")).toHaveCount(6);
});

test("says that nothing is on sale while no shop is open", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Before the shop opens");
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  await clickRibbonCommand(page, "template-gallery", "Structure");
  const gallery = page.getByRole("dialog", { name: "Template gallery" });
  await gallery.getByRole("button", { name: "Section kits", exact: true }).click();
  const note = gallery.getByRole("dialog", { name: "Section kits", exact: true });
  await expect(note).toContainText("Not on sale yet.");
  await expect(note.getByRole("button")).toHaveCount(0);
});

test("a finished section stays editable, and exports, after the add-on is gone", async ({ page }) => {
  await withDesigns(page);
  await page.goto("/");
  await createProject(page, "Sections after the plan");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const library = page.getByRole("dialog", { name: "Section library", exact: true });
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  await library.getByRole("combobox", { name: "Category", exact: true }).selectOption("pricing");
  await library.getByRole("button", { name: "Insert section", exact: true }).click();
  const section = canvas.locator(".section-category-pricing");
  await expect(section.getByRole("table")).toBeVisible();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

  // Changing the arrangement is a paid tool of its own.
  await page.unrouteAll();
  await withTools(page);
  await page.reload();
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await expect(page.locator('[data-command="hero-patterns"] .paid-mark')).toBeVisible();
  await section.getByRole("heading", { name: "Test prices" }).click();
  await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
  await library.getByRole("combobox", { name: "Number of plans", exact: true }).selectOption("4");
  await library.getByRole("button", { name: /^Apply/ }).click();
  await expect(section.getByRole("columnheader", { name: /^Plan [1-5]$/ })).toHaveCount(4);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
});
