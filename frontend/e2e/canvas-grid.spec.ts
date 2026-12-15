import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("the Grid toggle shows page-aligned lines without reloading or blocking canvas editing", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Canvas Grid");

  const iframe = page.locator("iframe.canvas");
  const canvas = page.frameLocator("iframe.canvas");
  const heading = canvas.getByRole("heading", { name: "What we do" });
  await expect(heading).toBeVisible();
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeGrid: frame.contentDocument }));

  const toggle = page.getByRole("button", { name: "Grid", exact: true });
  const grid = page.locator(".canvas-grid");
  await expect(toggle).toHaveAttribute("aria-pressed", "false", { timeout: 4000 });
  await expect(grid).toHaveCount(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(grid).toBeVisible();
  await expect(grid).toHaveCSS("background-image", /linear-gradient/);
  await expect(grid).toHaveCSS("pointer-events", "none");
  const step = () => grid.evaluate((el) => parseFloat(getComputedStyle(el).backgroundSize));
  expect(await step()).toBeCloseTo(24 * Number(await iframe.getAttribute("data-scale")), 1);

  const guides = page.locator('[data-command="toggle-guides"]');
  await guides.click();
  await expect(grid).toBeVisible();
  await expect(page.locator("[data-guide]")).toHaveCount(0);
  const rulers = page.locator('[data-command="toggle-rulers"]');
  if (await rulers.getAttribute("aria-pressed") === "false") await rulers.click();
  await page.getByRole("slider", { name: /^Horizontal ruler/ }).click({ position: { x: 48, y: 9 }, timeout: 5000 });
  await expect(page.locator("[data-guide]")).toHaveCount(1);
  await guides.click();
  await expect(page.locator("[data-guide]")).toHaveCount(0);
  await expect(grid).toBeVisible();
  await heading.click();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");

  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(step).toBe(24);
  const stage = (await page.locator(".canvas-stage").boundingBox())!;
  const verticalRuler = (await page.getByRole("slider", {name: /^Vertical ruler/}).boundingBox())!;
  const horizontalRuler = (await page.getByRole("slider", {name: /^Horizontal ruler/}).boundingBox())!;
  const mobileCanvas = (await iframe.boundingBox())!;
  expect(verticalRuler.x).toBeCloseTo(stage.x, 0);
  expect(horizontalRuler.y).toBeCloseTo(stage.y, 0);
  expect(horizontalRuler.x).toBeCloseTo(mobileCanvas.x, 0);
  expect(verticalRuler.y).toBeCloseTo(mobileCanvas.y, 0);

  await iframe.evaluate((frame: HTMLIFrameElement) => frame.contentWindow?.scrollTo(0, 113));
  // Chromium versions may serialize identical layers once or as a list.
  // Verify the offset of every serialized layer, not its CSSOM spelling.
  await expect.poll(() => grid.evaluate((el) => {
    const css = getComputedStyle(el);
    return css.backgroundPositionY.split(",").every((y) => y.trim() === "-17px") &&
      (css.backgroundImage.match(/linear-gradient\(/g) ?? []).length === 2;
  })).toBe(true);
  await expect(canvas.locator(".canvas-grid")).toHaveCount(0);
  await toggle.click();
  await expect(grid).toHaveCount(0);
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeGrid?: Document }) =>
    frame.beforeGrid === frame.contentDocument,
  )).toBe(true);
});

test("focus view gives the canvas both side panels without resetting the selection", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Focus canvas");
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do" });
  await heading.click();
  const outline = page.getByRole("complementary", { name: "Outline", exact: true });
  const inspector = page.getByRole("complementary", { name: "Inspector", exact: true });
  const stage = page.locator(".canvas-stage");
  const beforeWidth = (await stage.boundingBox())!.width;
  const focus = page.getByRole("button", { name: "Focus canvas" });
  await expect(focus).toBeVisible();
  await focus.click();
  await expect(focus).toHaveAttribute("aria-pressed", "true");
  await expect(outline).toBeHidden();
  await expect(inspector).toBeHidden();
  expect((await stage.boundingBox())!.width).toBeGreaterThan(beforeWidth + 450);
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
  await focus.click();
  await expect(outline).toBeVisible();
  await expect(inspector).toBeVisible();
  await expect(heading).toHaveAttribute("data-studiora-selected", "");
});
