import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aIT0AAAAASUVORK5CYII=", "base64");

test("website settings panes keep one dialog size and deep links focus compact asset fields", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Tabbed website settings");
  const dialog = page.getByRole("dialog", { name: "Website settings", exact: true });
  await page.locator('[data-command="favicon"]').click();
  const tabs = dialog.getByRole("tablist", { name: "Website settings" });
  await expect(tabs.getByRole("tab")).toHaveText(["Language", "Branding", "Search and sharing", "Storefront", "Code"]);
  const branding = tabs.getByRole("tab", { name: "Branding", exact: true });
  await expect(branding).toHaveAttribute("aria-selected", "true");
  await expect(dialog.getByLabel("Site icon (favicon)")).toBeFocused();
  await expect(dialog.locator("#site-language")).not.toBeVisible();
  const original = await dialog.boundingBox();
  const uploads = dialog.getByRole("tabpanel", { name: "Branding" }).getByRole("button", { name: "Upload…", exact: true });
  await expect(uploads).toHaveCount(2);
  const first = await uploads.first().boundingBox();
  const select = await dialog.getByLabel("Site icon (favicon)").boundingBox();
  expect(first!.width).toBeLessThan(select!.width * 0.65);
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), uploads.first().click()]);
  await chooser.setFiles({ name: "settings-favicon.png", mimeType: "image/png", buffer: png });
  await expect(dialog.getByLabel("Site icon (favicon)")).toHaveValue("settings-favicon.png");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  await branding.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "Search and sharing" })).toBeFocused();
  await expect(dialog.getByLabel("Public website address")).toBeVisible();
  await dialog.getByLabel("Public website address").fill("https://example.test/");
  await expect(dialog.getByText("All changes saved")).toBeVisible();
  expect(await dialog.boundingBox()).toEqual(original);

  await page.setViewportSize({ width: 390, height: 490 });
  const mobile = await dialog.boundingBox();
  await tabs.getByRole("tab", { name: "Search and sharing" }).press("End");
  await expect(tabs.getByRole("tab", { name: "Code" })).toBeFocused();
  await expect(dialog.locator("#site-js")).toBeVisible();
  expect(await dialog.boundingBox()).toEqual(mobile);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator('[data-command="custom-js"]').click();
  await expect(tabs.getByRole("tab", { name: "Code" })).toHaveAttribute("aria-selected", "true");
  await expect(dialog.locator("#site-js")).toBeFocused();
});
