import { expect, test } from "@playwright/test";

type PreviewRequest = { name?: string };
function requestedName(body: unknown): string {
  const request = Array.isArray(body) ? body[0] : (body as { args?: unknown[] })?.args?.[0] ?? body;
  return (request as PreviewRequest)?.name ?? "";
}

test("creates a blank project directly and never shows an outdated destination", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  await expect(page.getByRole("radio", { name: /^Website/ })).toBeChecked();
  const name = page.getByLabel("Project name", { exact: true });
  const create = page.getByRole("button", { name: "Create and open editor", exact: true });
  await expect(name).toBeVisible();
  await expect(create).toBeDisabled();
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();

  let olderReady!: () => void, release!: () => void;
  const ready = new Promise<void>((resolve) => { olderReady = resolve; });
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/call/2520201252", async (route) => {
    if (requestedName(route.request().postDataJSON()) !== "Older destination") {
      await route.continue();
      return;
    }
    const response = await route.fetch();
    olderReady();
    await pending;
    await route.fulfill({ response });
  });
  await name.fill("Older destination");
  try {
    await ready;
    await name.fill("New Studio project");
    await expect(page.getByText(/new-studio-project/)).toBeVisible();
  } finally {
    release();
  }

  await expect(page.getByText(/new-studio-project/)).toBeVisible();
  await expect(page.getByText(/older-destination/)).toHaveCount(0);
  await create.click();
  await expect(page).toHaveURL(/\/\?studio=.*new-studio-project/);
  await expect(page.frameLocator("iframe.canvas").getByText("Start building here.")).toBeVisible();
  expect(page.context().pages()).toHaveLength(1);
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Menu", exact: true }).click();
  await page.locator('[data-command="add-header-menu"]').click();
  await expect(page.frameLocator("iframe.canvas").getByRole("banner").getByRole("link", { name: "Home", exact: true })).toBeVisible();
  await ribbon.getByRole("tab", { name: "Content", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  const settings = page.getByRole("dialog", { name: "Page settings" });
  await settings.getByRole("button", { name: "Copy layout for this page" }).click();
  await expect(settings.locator("#pg-template")).toHaveValue("layout-home");
});
