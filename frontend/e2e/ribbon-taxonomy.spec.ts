import { expect, test } from "@playwright/test";
import { clickRibbonCommand } from "./fixtures/ribbon";
import { createProject } from "./fixtures/create-project";

test("finds basic elements, ready-made inserts, and semantic layout boxes in separate tabs", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Ribbon Taxonomy");
  const tabs = page.getByRole("tablist", { name: "Ribbon" });
  const panel = page.locator("#ribbon-panel");
  const canvas = page.frameLocator("iframe.canvas");
  await tabs.getByRole("tab", { name: "Elements", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Add Heading", exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Add Table", exact: true })).toHaveCount(0);
  await tabs.getByRole("tab", { name: "Insert", exact: true }).click();
  await expect(panel.getByRole("button", { name: "Add Table", exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Hero patterns…", exact: true })).toBeVisible();
  await expect(panel.getByRole("button", { name: "Add Heading", exact: true })).toHaveCount(0);
  await panel.getByRole("button", { name: "Shapes…", exact: true }).click();
  const shapes = page.getByRole("dialog", { name: "Shapes" });
  await shapes.getByRole("button", { name: "Wave", exact: true }).click();
  await expect(canvas.locator(".icon[data-studiora-selected] svg")).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await tabs.getByRole("tab", { name: "Container", exact: true }).click();
  await expect(panel.locator('[data-command="insert-group"], [data-command="insert-columns"], [data-command="add-hero"]')).toHaveCount(0);
  await panel.getByRole("button", { name: "Add container…", exact: true }).click();
  await page.getByRole("dialog", { name: "Add container" }).getByRole("button", { name: /Add section/ }).click();
  const section = canvas.locator("section[data-studiora-selected]");
  await expect(section).toHaveCount(1);
  const path = await section.getAttribute("data-studiora");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await expect(inspector.getByLabel("HTML element", { exact: true })).toHaveValue("section");
  await panel.getByRole("button", { name: "Add container…", exact: true }).click();
  await page.getByRole("dialog", { name: "Add container" }).getByRole("button", { name: "Add horizontal group" }).click();
  await expect(canvas.locator(`section[data-studiora="${path}"] > .group.is-row`)).toHaveCount(1);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(canvas.locator(`section[data-studiora="${path}"] > .group.is-row`)).toHaveCount(1);
});


test("inserts a native Wave divider distinct from the decorative glyph", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Wave Divider");
  const shell = page.locator("iframe.canvas");
  const canvas = shell.contentFrame();
  await page.getByRole("tab", { name: "Insert", exact: true }).click();
  await clickRibbonCommand(page, "wave-divider", "Shapes");
  const wave = canvas.locator("hr.is-style-wave");
  await expect(wave).toHaveCSS("clip-path", /^polygon/);
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await expect(inspector.getByRole("combobox", { name: "Style", exact: true })).toHaveValue("wave");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.locator("#st-boxHeight").fill("54px");
  await expect(wave).toHaveCSS("height", "54px");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(wave).toHaveCSS("height", "54px");
});
