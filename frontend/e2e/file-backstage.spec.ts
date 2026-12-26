import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("File replaces the workspace, keeps commands available, and returns focus", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Northstar Arts");
  await page.goto("/");
  await createProject(page, "Backstage Bakery");
  const trigger = page.getByRole("button", { name: "File", exact: true });
  await trigger.click();

  const file = page.getByRole("dialog", { name: "File" });
  await expect(file.getByRole("button", { name: "Back", exact: true })).toBeFocused();
  await expect(file.getByRole("region", { name: "Recent projects" })).toBeVisible();
  await expect(file.getByRole("button", { name: "New project", exact: true })).toBeVisible();
  await expect(file.getByRole("button", { name: "Open project", exact: true })).toBeVisible();

  for (const width of [1280, 720, 420]) {
    await page.setViewportSize({ width, height: 750 });
    expect(await file.boundingBox()).toMatchObject({ x: 0, y: 0, width, height: 750 });
    expect(await file.evaluate((element) => element.scrollWidth)).toBe(width);
  }

  await file.getByRole("menuitem", { name: "Project info" }).focus();
  await expect(file.getByRole("region", { name: "Recent projects" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(file.getByRole("region", { name: "Project info" })).toContainText("Backstage Bakery");
  await page.keyboard.press("Escape");
  await expect(file).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await file.getByRole("menuitem", { name: /^History/ }).click();
  await expect(file.getByRole("region", { name: "History" })).toBeVisible();
  await file.getByRole("menuitem", { name: /^Preferences/ }).click();
  await expect(file).toHaveCount(0);
  const preferences = page.getByRole("dialog", { name: "Preferences" });
  await expect(preferences).toBeVisible();
  await preferences.getByRole("button", { name: "Close" }).click();
  await trigger.click();
  await file.getByRole("region", { name: "Recent projects" }).getByRole("button", { name: /^Northstar Arts/ }).click();
  await expect(file).toHaveCount(0);
  await expect(page).toHaveURL(/northstar-arts/);
});

test("Export says what each destination gets before anything is written", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Honest Export");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("dialog", { name: "File" }).getByRole("menuitem", { name: /^Export…/ }).click();
  const dialog = page.getByRole("dialog", { name: "Export as…" });
  const part = (name: string) => dialog.locator(".export-arrives li").filter({ hasText: name });

  await dialog.getByRole("radio", { name: /^WordPress/ }).check();
  await expect(part("Pages and what is on them")).toContainText("Included");
  await expect(part("Live preview in Studiora")).toContainText("Available");

  await dialog.getByRole("radio", { name: /^Drupal/ }).check();
  await expect(part("Colours, fonts and spacing")).toContainText("Included");
  for (const name of ["Pages and what is on them", "Header, menu and footer"]) await expect(part(name)).toContainText("Not included");
  await expect(part("Live preview in Studiora")).toContainText("Not yet");
  await expect(dialog.getByRole("radio", { name: /^Joomla/ })).toBeDisabled();
  // WordPress, HTML, Drupal and Joomla show their own logo file; the shop has a drawing.
  await expect(dialog.locator(".export-targets .cms-logo img")).toHaveCount(4);
  await expect.poll(() => dialog.locator(".export-targets .cms-logo img").evaluateAll((all) =>
    all.every((image) => (image as HTMLImageElement).naturalWidth > 0))).toBe(true);

  // How and where it is saved stays in reach, also on a small window.
  for (const [width, height] of [[1280, 620], [560, 700]]) {
    await page.setViewportSize({ width, height });
    await expect(dialog.getByRole("radio", { name: "Zip" })).toBeInViewport();
    await expect(dialog.getByRole("button", { name: "Export", exact: true })).toBeInViewport({ ratio: 1 });
    expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  }
  await dialog.getByRole("radio", { name: /^WordPress/ }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(dialog.getByRole("radio", { name: /^Static HTML/ })).toBeChecked();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  const ready = dialog.getByRole("region", { name: "Your files are ready" });
  await expect(ready).toBeInViewport();
  await expect(ready.getByRole("listitem").first()).toContainText("honest-export-html-site-0.1.0.zip");
});
