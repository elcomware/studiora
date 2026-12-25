import { expect, test, type Page } from "@playwright/test";

// The whole M1 path against the real app binary in Wails server mode (the
// browser shell): real Wails runtime and bindings, a real live WordPress.
// Run by tests/server (go test -tags server_e2e), which passes the folder
// to create projects in; skipped otherwise.
const parent = process.env.STUDIORA_SERVER_PARENT ?? "";

async function startLivePreview(studio: Page) {
  await studio.getByRole("button", { name: "Live preview" }).click();
  const running = studio.getByRole("button", { name: "Open live site" });
  const download = studio.getByRole("dialog", { name: "Download for live preview" });
  await expect(running.or(download).first()).toBeVisible({ timeout: 4 * 60_000 });
  if (await download.isVisible()) await download.getByRole("button", { name: "Download now", exact: true }).click();
  await expect(running).toBeVisible({ timeout: 4 * 60_000 });
}

test("browser shell: create, edit, live preview with pages, export", async ({ page, context }) => {
  test.skip(!parent, "run by tests/server");
  test.setTimeout(12 * 60_000); // two live boots; slower when other checks share the machine

  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  await page.getByLabel("Project name", { exact: true }).fill("Corner Bakery");
  await page.getByRole("radio", { name: "Basic site", exact: true }).check();

  // Server paths refer to a folder on the server, not the browser device.
  const location = page.getByLabel("Server project folder", { exact: true });
  const create = page.getByRole("button", { name: "Create and open editor", exact: true });
  await location.fill("Sites");
  await create.click();
  await expect(page.getByRole("alert")).toContainText("must be a full path");
  await location.fill(parent + "/typo");
  await create.click();
  await expect(page.getByRole("alert")).toContainText("does not exist");
  await location.fill(parent);
  await create.click();
  await expect(page).toHaveURL(/\/\?studio=/);

  const studio = page;
  await expect(studio.getByText("All changes saved")).toBeVisible({ timeout: 15_000 });
  expect(context.pages()).toHaveLength(1);

  const canvas = studio.frameLocator("iframe.canvas");
  await canvas.getByRole("heading", { name: "What we do" }).click();
  const text = studio.getByRole("textbox", { name: "Text", exact: true });
  await text.fill("Fresh bread, every morning");
  await expect(studio.getByText("All changes saved")).toBeVisible();

  // Live preview: the page content and the menu's pages are on the real site.
  await startLivePreview(studio);
  const [site] = await Promise.all([
    context.waitForEvent("page"),
    studio.getByRole("button", { name: "Open live site" }).click(),
  ]);
  await expect(site.getByText("Fresh bread, every morning")).toBeVisible({ timeout: 30_000 });
  await text.fill("Warm rolls at seven");
  await expect(studio.getByText("All changes saved")).toBeVisible();
  await expect(async () => {
    await site.reload();
    await expect(site.getByText("Warm rolls at seven")).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  await site.getByRole("link", { name: "About" }).first().click();
  await expect(site).toHaveURL(/\/about\/$/);
  await expect(site.getByText("Tell your story.")).toBeVisible();
  await site.close();
  // The dashboard button opens the site's administration, already signed in.
  const [dashboard] = await Promise.all([
    context.waitForEvent("page"),
    studio.getByRole("button", { name: "WordPress dashboard" }).click(),
  ]);
  await expect(dashboard.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible({ timeout: 60_000 });
  await dashboard.close();
  await studio.getByRole("button", { name: "Stop live site" }).click();
  await expect(studio.getByRole("button", { name: "Live preview" })).toBeVisible({ timeout: 60_000 });

  // File › Export… both available targets.
  await studio.getByRole("button", { name: "File" }).click();
  await studio
    .getByRole("dialog", { name: "File" })
    .getByRole("menuitem", { name: /^Export…/ })
    .click();
  const dialog = studio.getByRole("dialog", { name: "Export as…" });
  await dialog.getByRole("radio", { name: /^WordPress/ }).check();
  await expect(dialog.getByText("No compatibility issues were reported for this export.")).toBeVisible();
  await expect(dialog.getByText("Works in this destination", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "corner-bakery-wordpress-theme-0.1.0.zip" })).toBeVisible();
  await dialog.getByRole("radio", { name: /^Static HTML/ }).check();
  await dialog.getByRole("button", { name: "Export", exact: true }).click();
  await expect(dialog.locator("code", { hasText: "corner-bakery-html-site-0.1.0.zip" })).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();

  // Leave a live site running: going back to the list stops it, then start
  // one again and leave it for tests/server to check that quitting stops it.
  await startLivePreview(studio);
  await studio.getByRole("button", { name: "← Projects" }).click();
  await expect(page.getByRole("heading", { name: "Corner Bakery" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Open Studio" }).click();
  await expect(studio.getByRole("button", { name: "Live preview" })).toBeVisible();
  await startLivePreview(studio);
});
