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

test("File Save writes immediately without waiting for the autosave timer", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("studiora.prefs", JSON.stringify({ autosaveMs: 3000 })));
  const text = await openHeading(page, "Explicit File Write");
  await page.clock.install();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  let saves = 0;
  page.on("request", (req) => { if (req.url().endsWith("/call/2022586983")) saves++; });
  await text.fill("Saved explicitly from the File menu");
  expect(saves).toBe(0);
  await page.getByRole("button", { name: "File", exact: true }).click({ force: true });
  const file = page.getByRole("dialog", { name: "File" }).locator(".file-backstage-sidebar");
  const request = page.waitForRequest((req) => req.url().endsWith("/call/2022586983"), { timeout: 5_000 });
  await file.getByRole("menuitem", { name: /^Save/ }).click({ force: true });
  await page.clock.runFor(50);
  await request;
  await expect(file.getByRole("menuitem", { name: /^Save/ })).toContainText("All changes saved");
  expect(saves).toBe(1);
});

test("a transient failed write retries without overwriting a newer local edit", async ({ page }) => {
  const text = await openHeading(page, "Retry Transient Write");
  {
    let release!: () => void, started!: () => void;
    const waitForFirst = new Promise<void>((resolve) => { started = resolve; });
    const firstHeld = new Promise<void>((resolve) => { release = resolve; });
    await page.route(saveDesign, async (route) => {
      started();
      await firstHeld;
      await route.abort("failed");
    }, { times: 1 });
    try {
      await text.fill("This write could not start");
      await waitForFirst;
      await text.fill("The newer edit survived");
    } finally {
      release();
    }
  }
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible({ timeout: 12_000 });
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: "The newer edit survived", exact: true })).toBeVisible();
});

test("File Save recovers the last edit after the automatic retry budget is exhausted", async ({ page }) => {
  const text = await openHeading(page, "Manual Retry After Write Failure");
  const draft = "The final edit survives a persistent write failure";
  await page.clock.install();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  let attempts = 0;
  await page.route(saveDesign, async (route) => {
    if (++attempts <= 5) return route.abort("failed");
    return route.continue();
  });
  await text.fill(draft);
  // Initial debounce, then the four retry delays; no new edits unblock the save.
  for (const [i, delay] of [600, 2_000, 5_000, 15_000, 30_000].entries()) {
    await page.clock.fastForward(delay + 60);
    await expect.poll(() => attempts).toBe(i + 1);
    await expect(page.getByText(i === 4 ? "Save failed" : "Unsaved changes…", { exact: true }).first()).toBeVisible();
  }
  await expect(text).toHaveText(draft);
  await page.getByRole("button", { name: "File", exact: true }).click({ force: true });
  const file = page.getByRole("dialog", { name: "File" }).locator(".file-backstage-sidebar");
  await file.getByRole("menuitem", { name: /^Save/ }).click({ force: true });
  await page.clock.runFor(50);
  await expect(file.getByRole("menuitem", { name: /^Save/ })).toContainText("All changes saved");
  expect(attempts).toBe(6);
  await page.clock.resume();
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: draft, exact: true })).toBeVisible();
});

test("typing over a successful in-flight save saves the complete newer text", async ({ page }) => {
  const text = await openHeading(page, "Overlapping successful saves");
  const tail = "Second complete version from the Inspector";
  let release!: () => void;
  let report!: (revision: number) => void;
  let fail!: (cause: unknown) => void;
  const firstSaved = new Promise<number>((resolve, reject) => { report = resolve; fail = reject; });
  const held = new Promise<void>((resolve) => { release = resolve; });
  await page.route(saveDesign, async (route) => {
    try {
      const response = await route.fetch();
      const data = await response.json();
      expect(data.saved).toBe(true);
      report(data.design.revision);
      await held;
      await route.fulfill({ response });
    } catch (cause) {
      fail(cause);
      await route.abort();
    }
  }, { times: 1 });
  const responses: Promise<{ saved: boolean; design: { revision: number } }>[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith("/call/2022586983")) responses.push(response.json());
  });
  let revision: number;
  try {
    await text.fill("First version while the save starts");
    revision = await firstSaved;
    await text.fill(tail);
    await expect(text).toHaveText(tail);
    expect(responses).toHaveLength(0);
  } finally {
    release();
  }
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible({ timeout: 10_000 });
  const writes = await Promise.all(responses);
  expect(writes.map((write) => [write.saved, write.design.revision])).toEqual([[true, revision], [true, revision + 1]]);
  await page.reload();
  await expect(page.frameLocator("iframe.canvas").getByRole("heading", { name: tail, exact: true })).toBeVisible();
});
