import { clickRibbonCommand } from "./fixtures/ribbon";
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("builds three editable hero layouts from a blank project without replacing its content", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Hero patterns on blank", "blank");
  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  await expect(canvas.getByText("Start building here.", { exact: true })).toBeVisible();
  await frame.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforePatterns: el.contentDocument }));
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Insert", exact: true }).click();
  const open = page.locator('[data-command="hero-patterns"]');
  const patternPicker = page.getByRole("dialog", { name: "Hero patterns" });
  const choose = async (id: string) => {
    await open.click();
    await expect(patternPicker.getByRole("button", { name: "Close", exact: true })).toBeFocused();
    await patternPicker.locator(`[data-hero-pattern="${id}"]`).click();
    await expect(patternPicker).toBeHidden();
    await expect(page.getByText("All changes saved")).toBeVisible();
  };

  // Closing a pending import leaves the design untouched.
  let release!: () => void;
  let started!: () => void;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  const firstUpload = new Promise<void>((resolve) => { started = resolve; });
  await page.route("**/call/119752117", async (route) => {
    started();
    await wait;
    await route.fulfill({ response: await route.fetch() });
  }, { times: 1 });
  await open.click();
  await patternPicker.locator('[data-hero-pattern="cinematic"]').click();
  try {
    await firstUpload;
    await expect(patternPicker.locator(".hero-pattern-picker").getByRole("status")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(patternPicker).toBeHidden();
  } finally {
    release();
  }
  await expect(canvas.getByRole("heading", { name: "Make space for what matters" })).toHaveCount(0);

  await choose("cinematic");
  const cinematic = canvas.locator('section[data-studiora="page:home/0"]');
  const heading = cinematic.getByRole("heading", { name: "Make space for what matters" });
  const video = cinematic.locator("video.studiora-background-video");
  await expect(heading).toBeVisible();
  await expect(video).toHaveCount(1);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);
  const still = await cinematic.evaluate((el) => getComputedStyle(el).backgroundImage);
  await expect(page.locator(".inspector [data-inspector-tab=layout]")).toHaveAttribute("aria-selected", "true");
  // Select and edit the normal heading, not a pattern-specific form.
  await heading.click();
  const inspector = page.locator("aside.inspector");
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.locator("#f-text").fill("Architecture for people");
  await expect(cinematic.getByRole("heading", { name: "Architecture for people" })).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(video).toBeHidden();
  expect(await cinematic.evaluate((el) => getComputedStyle(el).backgroundImage)).toBe(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await choose("split");
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  const split = canvas.locator('section[data-studiora="page:home/0"]');
  await expect(split.getByRole("heading", { name: "A better way to begin" })).toBeVisible();
  await expect(split.locator(".columns")).toHaveCSS("flex-direction", "column");
  await expect.poll(() => split.locator("img").evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await choose("editorial");
  const editorial = canvas.getByRole("heading", { name: "An idea worth sharing" });
  await expect(editorial).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(editorial).toHaveCount(0);
  await expect(split.getByRole("heading", { name: "A better way to begin" })).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(editorial).toBeVisible();
  await expect(canvas.getByText("Start building here.", { exact: true })).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforePatterns?: Document }) =>
    el.beforePatterns === el.contentDocument)).toBe(true);

  await page.reload();
  await expect(editorial).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Architecture for people" })).toBeVisible();
});
