import { expect, test } from "@playwright/test";

test("the Grid toggle shows page-aligned lines without reloading or blocking canvas editing", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  const next = page.getByRole("button", { name: "Next" });
  await next.click();
  await page.getByLabel("Project name").fill("Canvas Grid");
  await next.click();
  await next.click();
  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await next.click();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Open Studio" }).click();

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
