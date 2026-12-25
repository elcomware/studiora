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
  await ribbon.getByRole("tab", { name: "Pages", exact: true }).click();
  await page.locator('[data-command="page-settings"]').click();
  const settings = page.getByRole("dialog", { name: "Page settings" });
  await settings.getByRole("button", { name: "Make a copy for this page" }).click();
  await expect(settings.locator("#pg-template")).toHaveValue("layout-home");
});

test("loads project screens on demand without blocking the project shell", async ({ page }) => {
  let wizardRequests = 0, panelRequests = 0, releaseWizard!: () => void, releasePanel!: () => void;
  const wizard = new Promise<void>(resolve => { releaseWizard = resolve; });
  const panel = new Promise<void>(resolve => { releasePanel = resolve; });
  await page.route(/\/assets\/NewProject-[^/]+\.js$/, async route => {
    wizardRequests++; await wizard; await route.continue();
  });
  await page.route(/\/assets\/ProjectPanel-[^/]+\.js$/, async route => {
    panelRequests++; await panel; await route.continue();
  });
  try {
    await page.goto("/");
    const newProject = page.getByRole("button", { name: "New project" }).first();
    await expect(newProject).toBeVisible();
    expect([wizardRequests, panelRequests]).toEqual([0, 0]);
    await newProject.click();
    await expect.poll(() => wizardRequests).toBe(1);
    await expect(page.getByRole("status")).toHaveText("Loading…");
    await expect(newProject).toBeVisible();
    releaseWizard();
    await page.getByLabel("Project name", { exact: true }).fill("Deferred project shell");
    await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
    await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
    await expect(page).toHaveURL(/\/\?studio=/);
    await expect(page.getByText("All changes saved")).toBeVisible();
    expect(panelRequests).toBe(0);
    await page.getByRole("button", { name: "← Projects" }).click();
    await expect.poll(() => panelRequests).toBe(1);
    await expect(page.getByRole("status")).toHaveText("Loading…");
    await expect(newProject).toBeVisible();
    releasePanel();
    await expect(page.getByRole("heading", { name: "Deferred project shell", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Open Studio", exact: true }).click();
    await expect(page.getByText("All changes saved")).toBeVisible();
    await page.reload();
    await expect(page.getByText("All changes saved")).toBeVisible();
    expect([wizardRequests, panelRequests]).toEqual([1, 1]);
  } finally { releaseWizard(); releasePanel(); }
});

test("starts from a real starter preview and keeps the create action next to the project details", async ({ page }) => {
  await page.setViewportSize({ width: 1380, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "New project", exact: true })).toHaveCount(1);
  const starters = page.getByRole("region", { name: "Choose a starter" });
  const restaurant = starters.getByRole("button", { name: "Restaurant", exact: true });
  await expect(restaurant).toBeVisible();
  const preview = restaurant.locator("img");
  await expect.poll(() => preview.evaluateAll(images => images.map(image => (image as HTMLImageElement).naturalWidth))).toEqual([640]);
  await expect(starters.locator("iframe")).toHaveCount(0);
  await restaurant.focus();
  await page.keyboard.press("Enter");
  await expect(restaurant).toHaveAttribute("aria-pressed", "true");
  const selected = page.getByRole("region", { name: "Preview", exact: true });
  await expect(selected.getByRole("heading", { name: "Restaurant", exact: true })).toBeVisible();
  await expect.poll(() => selected.locator("img").evaluateAll(images => images.map(image => (image as HTMLImageElement).naturalWidth))).toEqual([1280]);
  await selected.getByRole("button", { name: "Use this starter", exact: true }).press("Enter");
  await expect(page.getByLabel("Project name", { exact: true })).toBeFocused();
  const choice = page.getByRole("radio", { name: "Restaurant", exact: true });
  await expect(choice).toBeChecked();
  const stage = page.getByRole("region", { name: "Starter preview", exact: true });
  await expect(stage.locator(".setup-caption")).toContainText("Restaurant");
  await expect(stage.getByText("5 of 8", { exact: true })).toBeVisible();
  await expect.poll(() => stage.locator(".setup-window img").evaluateAll(images => images.map(image => (image as HTMLImageElement).naturalWidth))).toEqual([1280]);
  const create = page.getByRole("button", { name: "Create and open editor", exact: true });
  await expect(create).toBeDisabled();

  // The arrow buttons and the arrow keys walk through the same list.
  await stage.getByRole("button", { name: "Previous starter", exact: true }).click();
  await expect(page.getByRole("radio", { name: "Portfolio", exact: true })).toBeChecked();
  await page.getByRole("radio", { name: "Portfolio", exact: true }).press("ArrowRight");
  await expect(choice).toBeChecked();
  const next = stage.getByRole("button", { name: "Next starter", exact: true });
  for (let step = 0; step < 3; step++) await next.click();
  await expect(page.getByRole("radio", { name: "Side menu", exact: true })).toBeChecked();
  await expect(next).toBeDisabled();
  await choice.check();

  await page.setViewportSize({ width: 390, height: 760 });
  await expect(page.getByLabel("Project name", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByLabel("Project name", { exact: true }).fill("Restaurant from the launcher");
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await expect(page.getByText(/restaurant-from-the-launcher/)).toBeVisible();
  await create.click();
  await expect(page).toHaveURL(/studio=.*restaurant-from-the-launcher/);
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { level: 1, name: "A long table by the fire." })).toBeVisible();
});

test("resumes a real project from Home and finds it in My projects", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByLabel("Project name", { exact: true }).fill("Library workflow proof");
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page).toHaveURL(/studio=/);
  await page.getByRole("button", { name: "← Projects" }).click();
  await expect(page.getByRole("heading", { name: "Library workflow proof", exact: true })).toBeVisible();
  const help = page.getByRole("button", { name: "Help with opening Studio" });
  await expect(help).toBeVisible({ timeout: 2000 });
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await help.click();
  await expect(page.getByText(/Studio opens here, in place of this list/)).toBeVisible();
  await help.press("Escape");
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Continue Library workflow proof", exact: true }).click();
  await expect(page).toHaveURL(/studio=.*library-workflow-proof/);
  await page.getByRole("button", { name: "← Projects" }).click();
  await page.getByRole("button", { name: "My projects", exact: true }).first().click();
  await expect(page.getByRole("heading", { name: "My projects", exact: true })).toBeVisible();
  const filter = page.getByRole("searchbox", { name: "Find projects" });
  await filter.fill("Not in my library");
  await expect(page.getByText("No projects match that search.")).toBeVisible();
  await filter.fill("Workflow proof");
  await page.setViewportSize({ width: 390, height: 760 });
  await page.getByRole("button", { name: /Library workflow proof/ }).click();
  await expect(page.getByRole("heading", { name: "Library workflow proof", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Project details" })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const open = page.getByRole("region", { name: "Project details" }).getByRole("button", { name: "Open Studio", exact: true });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect.poll(() => open.evaluate(element => element.getBoundingClientRect().width)).toBeGreaterThanOrEqual(108);
    await expect.poll(() => open.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await open.focus();
  await open.press("Enter");
  await expect(page).toHaveURL(/studio=.*library-workflow-proof/);
});

test("suggests the folder of the last project, so a name is enough", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByLabel("Project name", { exact: true }).fill("First of two");
  await page.getByRole("button", { name: "Choose folder…", exact: true }).click();
  await expect(page.locator(".setup-destination code")).toHaveText(/first-of-two$/);
  const parent = (await page.locator(".setup-destination code").innerText()).replace(/\/first-of-two$/, "");
  await page.getByRole("button", { name: "Create and open editor", exact: true }).click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.getByRole("button", { name: "← Projects" }).click();

  await page.getByRole("button", { name: "New project", exact: true }).click();
  await page.getByLabel("Project name", { exact: true }).fill("Second of two");
  await expect(page.locator(".setup-destination code")).toHaveText(`${parent}/second-of-two`);
  await page.getByLabel("Project name", { exact: true }).press("Enter");
  await expect(page).toHaveURL(/studio=.*second-of-two/);
});
