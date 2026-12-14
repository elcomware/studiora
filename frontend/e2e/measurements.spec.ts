import { expect, test } from "@playwright/test";

test("shows actual canvas measurements and edits dimensions by typing or nudging", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  const next = page.getByRole("button", { name: "Next" });
  await next.click();
  await page.getByLabel("Project name").fill("Measured Canvas");
  await next.click();
  await next.click();
  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await next.click();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Open Studio" }).click();

  const iframe = page.locator("iframe.canvas");
  const heading = iframe.contentFrame().getByRole("heading", { name: "What we do" });
  await heading.click();
  const inspector = page.locator(".inspector");
  const size = inspector.locator("[data-canvas-size]");
  const dims = () => heading.evaluate((el: HTMLElement) => `${el.offsetWidth} × ${el.offsetHeight} px`);
  await expect(size).toHaveText(await dims());
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeSizing: frame.contentDocument }));

  await inspector.getByRole("tab", { name: "Appearance" }).click();
  const width = inspector.locator("#st-boxWidth");
  await width.fill("240");
  await expect(heading).toHaveCSS("width", "240px");
  await width.press("Tab");
  await expect(width).toHaveValue("240px");
  await expect(heading).toHaveCSS("width", "240px");
  await inspector.getByRole("button", { name: "Increase Width", exact: true }).click();
  await expect(width).toHaveValue("241px");
  await expect(heading).toHaveCSS("width", "241px");
  await inspector.getByRole("button", { name: "Decrease Width", exact: true }).click();
  await expect(heading).toHaveCSS("width", "240px");

  const height = inspector.locator("#st-boxHeight");
  await height.fill("5rem");
  await expect(heading).toHaveCSS("height", "80px");
  const desktop = await dims();
  await expect(size).toHaveText(desktop);
  const scale = await iframe.getAttribute("data-scale");
  await page.setViewportSize({ width: 1110, height: 840 });
  await expect(iframe).not.toHaveAttribute("data-scale", scale!);
  await expect(size).toHaveText(desktop);
  await page.getByRole("button", { name: "Tablet", exact: true }).filter({ has: page.locator("svg") }).click();
  await inspector.locator('[data-breakpoint="tablet"]').click();
  const tablet = inspector.locator('[id="st-boxWidth@tablet"]');
  await tablet.fill("265px");
  await tablet.press("ArrowUp");
  await expect(tablet).toHaveValue("266px");
  await expect(heading).toHaveCSS("width", "266px");
  await expect(size).toHaveText(await dims());
  await inspector.locator('[data-breakpoint="all"]').click();
  await expect(width).toHaveValue("240px");
  await page.getByRole("button", { name: "Desktop", exact: true }).filter({ has: page.locator("svg") }).click();
  // Tablet overrides cascade to desktop unless the Desktop value is explicit.
  await expect(heading).toHaveCSS("width", "266px");
  await inspector.locator('[data-breakpoint="desktop"]').click();
  await inspector.locator('[id="st-boxWidth@desktop"]').fill("240px");
  await expect(heading).toHaveCSS("width", "240px");
  const previews = page.locator(".device-tabs");
  await previews.getByRole("button", { name: "Mobile", exact: true }).click();
  const mobileScope = inspector.locator('[data-breakpoint="mobile"]');
  await expect(mobileScope).toHaveText("Mobile");
  await mobileScope.click();
  const mobile = inspector.locator('[id="st-boxWidth@mobile"]');
  await mobile.fill("180px");
  await expect(heading).toHaveCSS("width", "180px");
  await expect(size).toHaveText(await dims());
  await inspector.locator('[data-breakpoint="all"]').click();
  await expect(width).toHaveValue("240px");
  await previews.getByRole("button", { name: "Tablet", exact: true }).click();
  await expect(heading).toHaveCSS("width", "266px");
  await previews.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(heading).toHaveCSS("width", "240px");
  await inspector.getByText("Rendered on the canvas", { exact: true }).click();
  await expect(inspector.getByText("Corner radius", { exact: true })).toBeVisible();
  await expect(inspector.getByText("Background", { exact: true }).last()).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeSizing?: Document }) =>
    frame.beforeSizing === frame.contentDocument,
  )).toBe(true);

  await page.reload();
  await expect(heading).toHaveCSS("width", "240px");
  await expect(heading).toHaveCSS("height", "80px");
  await previews.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(heading).toHaveCSS("width", "180px");
});
