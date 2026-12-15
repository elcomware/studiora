import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const saveDesign = "**/call/2022586983";
const corrected = "Our corrected heading";
const acknowledged = "The write reached disk";

async function openHeading(page: Page, title: string) {
  await page.goto("/");
  await createProject(page, title);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true }).click();
  return page.getByRole("textbox", { name: "Text", exact: true });
}

test("a valid edit made during a rejected save is committed", async ({ page }) => {
  const text = await openHeading(page, "Save validation recovery");
  let release!: () => void;
  let ready!: (r: { saved: boolean; issues?: unknown[] }) => void;
  let reject!: (error: unknown) => void;
  const held = new Promise<void>((resolve) => { release = resolve; });
  const first = new Promise<{ saved: boolean; issues?: unknown[] }>((resolve, fail) => {
    ready = resolve; reject = fail;
  });
  let requests = 0;
  await page.route(saveDesign, async (route) => {
    if (++requests !== 1) return route.continue();
    try {
      const response = await route.fetch();
      ready(await response.json());
      await held;
      await route.fulfill({ response });
    } catch (error) {
      reject(error);
      await route.abort();
    }
  });
  try {
    await text.fill("");
    const rejected = await first;
    expect(rejected.saved).toBe(false);
    expect(rejected.issues?.length).toBeGreaterThan(0);
    await text.fill(corrected);
    await expect(text).toHaveText(corrected);
    expect(requests).toBe(1);
  } finally {
    release();
  }
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible({ timeout: 10_000 });
  expect(requests).toBe(2);
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: corrected, exact: true })).toBeVisible();
});

test("a dropped save acknowledgement does not write a second revision", async ({ page }) => {
  const text = await openHeading(page, "Save acknowledgement recovery");
  let requests = 0;
  let writeReachedDisk = false;
  await page.route(saveDesign, async (route) => {
    if (++requests !== 1) return route.continue();
    const response = await route.fetch();
    writeReachedDisk = (await response.json()).saved === true;
    await route.abort("connectionreset");
  });
  await text.fill(acknowledged);
  await expect.poll(() => writeReachedDisk).toBe(true);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible({ timeout: 15_000 });
  expect(requests).toBe(1);
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: acknowledged, exact: true })).toBeVisible();
});
