import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("sets outer and inner container widths without overflowing or reloading the canvas", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Container widths");
  const iframe = page.locator("iframe.canvas");
  const canvas = iframe.contentFrame();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  const field = inspector.getByLabel("Container width", { exact: true });
  const addSection = async () => {
    await ribbon.getByRole("tab", { name: "Container", exact: true }).click();
    await page.getByRole("button", { name: "Add container…", exact: true }).click();
    await page.getByRole("dialog", { name: "Add container" }).getByRole("button", { name: /Add section/ }).click();
    await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
    await expect(field).toHaveValue("");
  };
  await addSection();
  await iframe.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforePreset: el.contentDocument }));
  await field.selectOption("full");
  await expect(inspector.getByText(/fills the parent, not necessarily the viewport/i)).toBeVisible();
  const outer = canvas.locator("section.studiora-width-full");
  await expect(outer).toBeAttached();
  await addSection();
  await field.selectOption("content");
  const inner = outer.locator("section.studiora-width-content");
  await expect(inner).toBeAttached();
  const bounds = () => inner.evaluate((el: HTMLElement) => {
    const root = el.ownerDocument.documentElement;
    return { inner: el.offsetWidth, outer: el.parentElement!.offsetWidth, viewport: root.clientWidth, scroll: root.scrollWidth };
  });
  const content = await bounds();
  expect(content.outer).toBe(content.viewport);
  expect(content.inner).toBeLessThan(content.outer);
  await expect(canvas.locator(".content > .columns").first()).toHaveCSS("max-width", "720px");
  const innerPath = await inner.getAttribute("data-studiora");
  await addSection();
  await field.selectOption("full");
  const nestedFull = inner.locator("section.studiora-width-full");
  await expect(nestedFull).toHaveCSS("width", "720px");
  // Continue editing the inner group without changing the outer or nested widths.
  await canvas.locator(`[data-studiora="${innerPath}"]`).evaluate((el) => (el as HTMLElement).click());
  await expect(field).toHaveValue("content");
  await field.selectOption("wide");
  const wideEl = outer.locator("section.studiora-width-wide");
  await expect(wideEl).toBeAttached();
  expect(await wideEl.evaluate((el: HTMLElement) => el.offsetWidth)).toBeGreaterThan(content.inner);
  await field.selectOption("content");
  await expect(inner).toBeAttached();
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(bounds).toEqual({ inner: 390, outer: 390, viewport: 390, scroll: 390 });
  expect(await iframe.evaluate((el: HTMLIFrameElement & { beforePreset?: Document }) => el.beforePreset === el.contentDocument)).toBe(true);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(inner).toBeAttached();
});
