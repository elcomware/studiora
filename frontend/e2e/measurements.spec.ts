import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("shows actual canvas measurements and edits dimensions by typing or nudging", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Measured Canvas");

  const iframe = page.locator("iframe.canvas");
  const heading = iframe.contentFrame().getByRole("heading", { name: "What we do" });
  await heading.click();
  const inspector = page.locator(".inspector");
  const size = inspector.locator("[data-canvas-size]");
  const dims = () => heading.evaluate((el: HTMLElement) => `${el.offsetWidth} × ${el.offsetHeight} px`);
  await expect(size).toHaveText(await dims());
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeSizing: frame.contentDocument }));

  await inspector.getByRole("tab", { name: "Layout" }).click();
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
  await inspector.getByRole("tab", { name: "Appearance" }).click();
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


test("keeps Inspector lens, disclosures and device while comparing different elements", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Compare inspector");

  const canvas = page.frameLocator("iframe.canvas");
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const headings = canvas.getByRole("heading", { name: "What we do" });
  await headings.click();
  const tabs = inspector.getByRole("tablist", { name: "Element properties" });
  await expect(tabs.getByRole("tab")).toHaveText(["Content", "Layout", "Appearance", "Motion"]);
  await tabs.getByRole("tab", { name: "Content" }).focus();
  await page.keyboard.press("ArrowRight");
  const layout = tabs.getByRole("tab", { name: "Layout" });
  await expect(layout).toBeFocused();
  await expect(layout).toHaveAttribute("aria-selected", "true");
  await inspector.getByText("Size limits", { exact: true }).click();
  const maxWidth = inspector.getByRole("textbox", { name: "Max width", exact: true });
  await expect(maxWidth).toBeVisible();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await maxWidth.fill("250px");
  const otherHeading = canvas.getByRole("heading", { level: 1 }).first();
  await otherHeading.click();
  await expect(layout).toHaveAttribute("aria-selected", "true");
  await expect(inspector.locator('[data-breakpoint="mobile"]')).toHaveAttribute("aria-pressed", "true");
  await expect(maxWidth).toBeVisible();
  await expect(maxWidth).not.toHaveValue("250px");
  await headings.click();
  await expect(maxWidth).toHaveValue("250px");

  await layout.focus();
  await page.keyboard.press("End");
  await expect(tabs.getByRole("tab", { name: "Motion" })).toBeFocused();
  await expect(inspector.getByLabel("Entrance", { exact: true })).toBeVisible();
  await expect(maxWidth).toBeHidden();

  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="container-add"]').click();
  await page.getByRole("dialog", { name: "Add container" }).getByRole("button", { name: "Add stacked group" }).click();
  await expect(inspector.locator(".inspector-selection-detail")).toContainText(/group/i);
  await expect(tabs.getByRole("tab", { name: "Motion" })).toHaveAttribute("aria-selected", "true");
});

test("aligns a row or selected mixed siblings independently at each size without reloading", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Align mixed content");
  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  const group = canvas.locator('[data-studiora="template:front-page/1"]');
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await group.click({ position: { x: 10, y: 10 } });
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.locator("#f-layout").selectOption("row");
  await expect(group).toHaveCSS("display", "flex");
  await frame.evaluate((f: HTMLIFrameElement) => Object.assign(f, { beforeAlign: f.contentDocument }));
  const vertical = inspector.getByRole("group", { name: "Align items vertically", exact: true });
  await vertical.getByRole("button", { name: "Top", exact: true }).click();
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-start$/);
  const distribute = inspector.getByRole("group", { name: "Distribute across row", exact: true });
  await distribute.getByRole("button", { name: "Space between" }).click();
  await expect(group).toHaveCSS("justify-content", "space-between");
  let releaseSave!: () => void;
  const heldSave = new Promise<void>((resolve) => { releaseSave = resolve; });
  await page.route("**/call/2022586983", async (route) => {
    await heldSave;
    await route.continue();
  }, { times: 1 });
  await distribute.getByRole("button", { name: "Centre", exact: true }).click();
  await expect(group).toHaveCSS("justify-content", "center");
  await inspector.locator(".box-alignment-subset > summary").click();
  const headingPick = inspector.getByRole("checkbox", { name: /heading/i });
  try {
    await headingPick.check();
    await expect(headingPick).toBeChecked();
  } finally {
    releaseSave();
  }
  await expect(page.getByText("All changes saved")).toBeVisible();
  await expect(headingPick).toBeChecked();
  await inspector.getByRole("checkbox", { name: /button/i }).check();
  await inspector.getByLabel("Item alignment", { exact: true }).selectOption("end");
  await inspector.getByRole("button", { name: "Apply to 2 selected" }).click();
  const heading = group.getByRole("heading", { level: 1 });
  const buttonWrapper = group.locator(":scope > .buttons");
  await expect(heading).toHaveCSS("align-self", /^(?:flex|flow)-end$/);
  await expect(buttonWrapper).toHaveCSS("align-self", /^(?:flex|flow)-end$/);
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(heading).toHaveCSS("align-self", "auto");
  await expect(buttonWrapper).toHaveCSS("align-self", "auto");
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-start$/);
  await group.getByRole("link", { name: "Get in touch" }).click();
  const item = inspector.getByRole("group", { name: "Item alignment", exact: true });
  await item.getByRole("button", { name: "Bottom", exact: true }).click();
  await expect(buttonWrapper).toHaveCSS("align-self", /^(?:flex|flow)-end$/);
  await expect(heading).toHaveCSS("align-self", "auto");
  await item.getByRole("button", { name: "Use default", exact: true }).click();
  await expect(buttonWrapper).toHaveCSS("align-self", "auto");
  await group.click({ position: { x: 10, y: 10 } });
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await vertical.getByRole("button", { name: "Bottom", exact: true }).click();
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-end$/);
  await page.locator(".device-tabs").getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(group).toHaveCSS("align-items", /^(?:flex|flow)-start$/);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((f: HTMLIFrameElement & { beforeAlign?: Document }) => f.beforeAlign === f.contentDocument)).toBe(true);
});

test("offers styling appropriate to the selected kind", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Inspector capabilities");
  const frame = page.frameLocator("iframe.canvas");
  await frame.getByRole("heading", { name: "What we do" }).click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const appearance = inspector.getByRole("tab", { name: "Appearance", exact: true });
  await appearance.click();
  await expect(inspector.locator("#st-fontSize")).toHaveCount(1);
  await expect(inspector.locator("#st-backgroundImage")).toHaveCount(0);
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-image"]').click();
  const imagePicker = page.getByRole("dialog", { name: "Add image" });
  await imagePicker.getByRole("combobox", { name: "Image source" }).selectOption("__url");
  await imagePicker.getByRole("textbox", { name: "Image web address" }).fill("https://example.com/example.png");
  await imagePicker.getByRole("button", { name: "Insert image", exact: true }).click();
  await expect(inspector.getByRole("heading", { name: "Image", exact: true })).toBeVisible();
  await appearance.click();
  await expect(inspector.locator("#st-fontSize")).toHaveCount(0);
  await expect(inspector.locator("#st-borderRadius")).toHaveCount(1);
});

test("sets independent axes and edges on a button without reloading or changing desktop from Mobile", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Directional spacing");
  const frame = page.locator("iframe.canvas");
  const button = frame.contentFrame().getByRole("link", { name: "Get in touch", exact: true });
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await button.click();
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  const appearance = inspector.getByRole("tab", { name: "Appearance", exact: true });
  expect(await appearance.evaluate(el => getComputedStyle(el).whiteSpace)).toBe("nowrap");
  await frame.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforeSpacing: el.contentDocument }));
  const spacing = inspector.locator("details").filter({ has: page.locator("summary").getByText("Spacing", { exact: true }) });
  if (await spacing.getAttribute("open") === null) await spacing.locator("summary").click();
  await spacing.getByRole("button", { name: "Axes", exact: true }).click();
  await spacing.getByRole("combobox", { name: "Padding horizontal", exact: true }).fill("24");
  await spacing.getByRole("combobox", { name: "Padding vertical", exact: true }).fill("10");
  await expect(button).toHaveCSS("padding-right", "24px");
  await expect(button).toHaveCSS("padding-top", "10px");
  await spacing.getByRole("button", { name: "Sides", exact: true }).click();
  await spacing.getByRole("combobox", { name: "Padding left", exact: true }).fill("30");
  await spacing.getByRole("combobox", { name: "Margin left", exact: true }).fill("17");
  await expect(button).toHaveCSS("padding-left", "30px");
  await expect(button).toHaveCSS("padding-right", "24px");
  await expect(frame.contentFrame().locator(".buttons").filter({ has: button })).toHaveCSS("margin-left", "17px");

  const device = page.locator(".device-tabs");
  await device.getByRole("button", { name: "Mobile", exact: true }).click();
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await expect(spacing.getByRole("combobox", { name: "Padding left", exact: true })).toHaveAttribute("placeholder", "30px");
  await spacing.getByRole("combobox", { name: "Padding left", exact: true }).fill("12");
  await expect(button).toHaveCSS("padding-left", "12px");
  await expect(button).toHaveCSS("padding-right", "24px");
  await device.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(button).toHaveCSS("padding-left", "30px");
  await inspector.locator('[data-breakpoint="all"]').click();
  await spacing.getByRole("button", { name: "Axes", exact: true }).click();
  const horizontal = spacing.getByRole("combobox", { name: "Padding horizontal", exact: true });
  await horizontal.fill("28");
  await horizontal.press("Tab");
  await expect(button).toHaveCSS("padding-right", "28px");
  await expect(button).toHaveCSS("padding-left", "30px");
  await device.getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(button).toHaveCSS("padding-left", "12px");
  await expect(button).toHaveCSS("padding-right", "28px");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(button).toHaveCSS("padding-right", "24px");
  await expect(button).toHaveCSS("padding-left", "12px");
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforeSpacing?: Document }) => el.beforeSpacing === el.contentDocument)).toBe(true);
});
