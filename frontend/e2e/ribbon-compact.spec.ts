import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("narrow ribbon groups stay reachable without sideways scrolling", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Compact ribbon");
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toBeVisible();
  await page.setViewportSize({ width: 580, height: 800 });
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const tab = (name: string) => ribbon.getByRole("tab", { name, exact: true });
  await tab("Elements").click();
  const panel = page.locator("#ribbon-panel");
  const toggle = page.getByRole("button", { name: "Collapse ribbon", exact: true });
  const tileRow = panel.locator(".ribbon-groups");
  const tabRow = (await page.locator(".ribbon-tabs").boundingBox())!;
  const toggleBox = (await toggle.boundingBox())!;
  const controls = (await tileRow.boundingBox())!;
  expect(toggleBox.y).toBeGreaterThan(tabRow.y + tabRow.height);
  expect(toggleBox.y + toggleBox.height).toBeLessThanOrEqual(controls.y + controls.height + 2);
  expect(toggleBox.x).toBeGreaterThan(controls.x + controls.width - 4);
  const scrollX = (el: HTMLElement) => el.scrollWidth - el.clientWidth;
  expect(await panel.evaluate(scrollX)).toBeLessThanOrEqual(1);
  expect(await panel.locator(".ribbon-groups").evaluate(scrollX)).toBeLessThanOrEqual(1);
  // A mid-width ribbon should use both presentation levels in the same row.
  await page.setViewportSize({ width: 990, height: 800 });
  await tab("Components").click();
  await expect(panel.getByRole("button", { name: "Add Table", exact: true })).toBeVisible();
  await expect(panel.locator(".ribbon-group-trigger").first()).toBeVisible();
  const rowTops = () => panel.locator(".ribbon-groups > *").evaluateAll((groups) =>
    groups.map((group) => group.getBoundingClientRect().top));
  const tops = await rowTops();
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(5);

  await page.setViewportSize({ width: 340, height: 800 });
  await expect.poll(() => panel.locator(".ribbon-groups").evaluate(scrollX)).toBeLessThanOrEqual(1);
  const overflow = panel.getByRole("button", { name: "More groups", exact: true });
  await overflow.click();
  const popup = page.getByRole("region", { name: "More groups", exact: true });
  await popup.getByRole("button", { name: "Place widget area", exact: true }).click();
  const list = page.getByRole("region", { name: "Place widget area", exact: true });
  await expect(list.getByRole("button", { name: "In the header", exact: true })).toBeVisible();
  const compactMenu = (await list.boundingBox())!;
  expect(compactMenu.width).toBeLessThan(235);
  expect(compactMenu.x + compactMenu.width).toBeLessThanOrEqual(340 - 4);
  await page.keyboard.press("Escape");
  await expect(popup).toBeVisible();
  await expect(popup.getByRole("button", { name: "Place widget area", exact: true })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(overflow).toBeFocused();
  await overflow.click();
  await expect(popup).toBeVisible();
  await tab("Components").focus();
  await expect(popup).toBeHidden();

  await page.setViewportSize({ width: 990, height: 800 });
  await tab("Elements").click();
  await panel.getByRole("button", { name: "Add Heading", exact: true }).click();
  await expect(canvas.getByRole("heading", { name: "Heading", exact: true })).toBeVisible();

  await tab("Pages").click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(panel.locator('[data-command="page-settings"]')).toBeVisible();
  await tab("Posts").click();
  await expect(panel.locator('[data-command="post-templates"]')).toBeVisible();
});

test("a home target add-on is advisory in the ribbon and its keyboard overflow", async ({ page }) => {
  await page.setViewportSize({ width: 1800, height: 900 });
  await page.goto("/");
  await createProject(page, "Capability ribbon hint");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  const command = page.locator('[data-command="insert-contact-form"]');
  await expect(command).toBeEnabled();
  await expect(command).toHaveAccessibleDescription(/Studiora Contact/);
  // The note is in the tooltip, for the keyboard too, and not a mark on the button.
  await expect(command).toHaveText("Contact form");
  await page.getByRole("tab", { name: "Components", exact: true }).focus();
  await page.keyboard.press("Tab");
  await command.focus();
  const tip = page.getByRole("tooltip");
  await expect(tip).toContainText("A ready-made form for messages from visitors.");
  await expect(tip).toContainText("WordPress: Needs an add-on · Studiora Contact");
  await expect(tip).toContainText("until the optional companion is installed");
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 340, height: 800 });
  const panel = page.locator("#ribbon-panel");
  const objects = panel.getByRole("button", { name: "Objects", exact: true });
  const overflow = panel.getByRole("button", { name: "More groups", exact: true });
  await expect.poll(async () => await objects.isVisible() || await overflow.isVisible()).toBe(true);
  if (await objects.isVisible()) {
    await objects.press("Enter");
  } else {
    await overflow.press("Enter");
    await page.getByRole("region", { name: "More groups", exact: true }).getByRole("button", { name: "Objects", exact: true }).press("Enter");
  }
  await expect(command).toBeEnabled();
  await expect(command).toHaveAccessibleDescription(/Studiora Contact/);
  await command.press("Enter");
  await expect(page.frameLocator("iframe.canvas").locator(".studiora-contact")).toBeVisible();
});
