import { clickRibbonCommand } from "./fixtures/ribbon";
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("opens semantic regions without editing and keeps insertion in the task tabs", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Contextual Ribbon");
  const canvas = page.frameLocator("iframe.canvas");
  const banner = canvas.getByRole("banner");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tab = (name: string) => ribbon.getByRole("tab", { name, exact: true });
  await expect(banner).toBeVisible();
  await expect(tab("Elements")).toBeVisible();
  await expect(tab("Insert")).toBeVisible();
  await expect(tab("Header")).toHaveCount(0);
  const headingCount = await banner.getByRole("heading").count();

  await tab("General").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Container")).toBeFocused();
  await expect(tab("Container")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-command="add-hero"]')).toHaveCount(0);

  await page.getByRole("button", { name: "Page regions", exact: true }).click();
  await page.locator('[data-command="region-open-header"]').click();
  await expect(tab("Header")).toHaveAttribute("aria-selected", "true");
  await expect(tab("Header")).toBeFocused();
  await expect(banner.getByRole("heading")).toHaveCount(headingCount);
  await expect(page.locator('[data-command="header-add-container"]')).toHaveCount(0);

  await tab("Insert").click();
  await clickRibbonCommand(page, "header-add-container", "Site parts");
  const picker = page.getByRole("dialog", { name: "Add container" });
  await picker.getByRole("button", { name: "Add stacked group" }).click();
  await expect(banner.locator('[data-studiora-selected].group')).toHaveCount(1);
  await tab("Elements").click();
  await page.locator('[data-command="insert-heading"]').click();
  await expect(banner.getByRole("heading")).toHaveCount(headingCount + 1);

  await page.keyboard.press("Control+k");
  const search = page.getByRole("searchbox", { name: "Find a command" });
  await search.fill("Edit slideshow");
  await search.press("Enter");
  await expect(tab("Slideshow")).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("Control+F1");
  await tab("Regions").click();
  await page.locator('[data-command="region-open-slideshow"]').click();
  await expect(tab("Slideshow")).toHaveAttribute("aria-selected", "true");
  await page.locator('[data-command="open-slideshow-insert"]').click();
  await expect(tab("Insert")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-command="insert-slideshow"]')).toBeVisible();
});

test("reveals only applicable element tabs and returns to the workspace on deselection", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Selection Ribbon");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const format = ribbon.getByRole("tab", { name: "Format", exact: true });
  const editor = ribbon.getByRole("tab", { name: "Editor", exact: true });
  const table = ribbon.getByRole("tab", { name: "Table Layout", exact: true });
  await expect(format).toHaveCount(0);
  await expect(editor).toHaveCount(0);
  await expect(table).toHaveCount(0);
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" });
  await heading.click();
  await expect(format).toBeVisible();
  await expect(editor).toBeVisible();
  await expect(table).toHaveCount(0);
  await format.click();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(format).toHaveCount(0);
  await expect(editor).toHaveCount(0);
  await expect(ribbon.getByRole("tab", { name: "General", exact: true })).toHaveAttribute("aria-selected", "true");
});

test("View controls the canvas directly and table design stays separate from structure", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Ribbon groups");
  const canvas = page.frameLocator("iframe.canvas");
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tab = (name: string) => ribbon.getByRole("tab", { name, exact: true });
  const command = (id: string) => page.locator(`[data-command="${id}"]`);
  await expect(tab("View")).toBeVisible();
  await tab("View").click();
  const viewport = page.locator("iframe.canvas");
  await command("view-device-mobile").click();
  await expect(viewport).toHaveCSS("width", "390px");
  await command("view-grid").click();
  await expect(page.locator(".canvas-grid")).toBeVisible();
  await command("view-focus").click();
  await expect(page.getByRole("complementary", { name: "Outline", exact: true })).toBeHidden();
  await command("view-focus").click();
  await command("view-device-desktop").click();
  await expect(tab("Table Design")).toHaveCount(0);
  await canvas.getByRole("heading", { name: "What we do" }).click();
  await tab("Insert").click();
  await command("insert-table").click();
  await canvas.getByRole("cell", { name: "Monday", exact: true }).click();
  await expect(tab("Table Design")).toBeVisible();
  await tab("Table Design").click();
  await expect(command("row-below")).toHaveCount(0);
  const headers = canvas.locator("figure.table th");
  await expect(headers).toHaveCount(2);
  await command("table-header-row").click();
  await expect(headers).toHaveCount(0);
  await command("table-header-row").click();
  await expect(headers).toHaveCount(2);
  await tab("Table Layout").click();
  await expect(command("row-below")).toBeEnabled();
  await expect(command("table-header-row")).toHaveCount(0);
  await tab("Table Design").click();
  await command("table-caption").click();
  await expect(page.getByRole("textbox", {name: "Caption", exact: true})).toBeFocused();
  await page.getByRole("textbox", {name: "Caption", exact: true}).fill("Opening hours");
  await expect(canvas.getByText("Opening hours", {exact: true})).toBeVisible();
});
