import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withDesigns } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";

test.use({ actionTimeout: 8_000 });

test.beforeEach(({ page }) => withDesigns(page));

test("adds local photos directly from a gallery picker", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Direct gallery intake fixture");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("gallery");
  const upload = dialog.getByRole("button", { name: "Upload photos…", exact: true });
  await expect(upload).toBeVisible();
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 16;
    canvas.height = 16;
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  const files = () => dialog.getByLabel("Image files", { exact: true });
  const photo = (name: string) => ({ name, mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await files().setInputFiles([photo("zyx-first.png"), { name: "bad.png", mimeType: "image/png", buffer: Buffer.from("not a PNG") }, photo("abc-second.png")]);
  await expect(dialog.getByRole("status").filter({ hasText: "1 file could not be added to the gallery." })).toBeVisible();
  await expect(dialog.getByRole("checkbox", { name: "zyx-first.png", exact: true })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "abc-second.png", exact: true })).toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "bad.png", exact: true })).toHaveCount(0);
  const preview = dialog.frameLocator("iframe.template-preview-frame").locator("[data-gallery-item] img");
  await expect(preview).toHaveCount(2);
  await expect(preview.nth(0)).toHaveAttribute("src", /zyx-first\.png/);
  await expect(preview.nth(1)).toHaveAttribute("src", /abc-second\.png/);
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  await expect(canvas.locator("[data-gallery-item]")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Close", exact: true }).click();
  await expect(canvas.locator("[data-gallery-item]")).toHaveCount(0);
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("gallery");
  await expect(dialog.getByRole("checkbox", { name: "zyx-first.png", exact: true })).not.toBeChecked();
  await expect(dialog.getByRole("checkbox", { name: "abc-second.png", exact: true })).not.toBeChecked();
  await files().setInputFiles([photo("published.png")]);
  await expect(dialog.getByRole("checkbox", { name: "published.png", exact: true })).toBeChecked();
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  const published = canvas.locator("[data-gallery-item] img");
  await expect(published).toHaveCount(1);
  await expect(published).toHaveAttribute("src", /published\.png/);
});

test("gallery manages thirty photos and exports a keyboard-operable viewer", async ({ page, context, browser, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "Gallery editorial fixture");
  const filenames = ["gallery-alpha.png", "gallery-beta.png", "gallery-gamma.png",
    ...Array.from({ length: 27 }, (_, index) => `gallery-photo-${String(index + 4).padStart(2, "0")}.png`)];
  const images = await page.evaluate(count => Array.from({ length: count }, (_, index) => {
    const c = document.createElement("canvas");
    c.width = 120 + (index % 4) * 26; c.height = 190 - (index % 4) * 25;
    const context = c.getContext("2d")!;
    context.fillStyle = `hsl(${index * 37 % 360} 45% 52%)`;
    context.fillRect(0, 0, c.width, c.height);
    return c.toDataURL("image/png").split(",")[1]!;
  }), filenames.length);
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  const media = page.getByRole("dialog", { name: "Images and videos" });
  await media.getByLabel("Image or video files").setInputFiles(images.map((data, index) => ({
    name: filenames[index], mimeType: "image/png", buffer: Buffer.from(data, "base64"),
  })));
  for (const item of filenames) await expect(media.getByRole("listitem").filter({ hasText: item })).toBeVisible();
  await media.getByRole("button", { name: "Close" }).click();
  const components = page.getByRole("tab", { name: "Components", exact: true });
  await components.click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  const dialog = page.getByRole("dialog", { name: "Section library", exact: true });
  await dialog.getByRole("combobox", { name: "Category", exact: true }).selectOption("gallery");
  const layout = dialog.getByRole("combobox", { name: "Gallery layout", exact: true });
  await expect(layout.getByRole("option")).toHaveCount(5);
  for (const name of ["Grid", "Masonry", "Mosaic", "Slider", "Filmstrip"]) await expect(layout.getByRole("option", { name, exact: true })).toHaveCount(1);
  for (const item of ["alpha", "beta", "gamma"]) {
    await dialog.getByRole("checkbox", { name: `gallery-${item}.png`, exact: true }).check();
  }
  const first = dialog.getByRole("group", { name: "gallery-alpha.png", exact: true });
  await first.getByRole("textbox", { name: "Caption", exact: true }).fill("A walk in the harbour");
  await first.getByRole("combobox", { name: "Crop", exact: true }).selectOption("square");
  await first.getByRole("button", { name: "Move down", exact: true }).click();
  for (const item of filenames.slice(3)) {
    await dialog.getByRole("checkbox", { name: item, exact: true }).check();
  }
  const preview = dialog.frameLocator("iframe.template-preview-frame");
  const main = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  for (const [id, label] of [["grid", "Grid"], ["masonry", "Masonry"], ["mosaic", "Mosaic"], ["slider", "Slider"], ["filmstrip", "Filmstrip"]]) {
    await layout.selectOption({ label });
    const gallery = preview.locator(`[data-gallery-layout="${id}"]`);
    await expect(gallery.locator("[data-gallery-item] img")).toHaveCount(30);
    await expect(gallery.locator('[data-gallery-item] img').nth(1)).toHaveAttribute("src", /gallery-alpha\.png/);
    const photo = gallery.locator('[data-gallery-item]').nth(1);
    await expect(photo).toHaveAttribute("data-gallery-crop", "square");
    await expect(photo.getByText("A walk in the harbour", { exact: true })).toHaveCount(1);
    const track = gallery.locator(":scope > .gallery-track");
    if (id === "masonry") await expect(track).toHaveCSS("column-width", "208px");
    if (id === "grid" || id === "mosaic") await expect(track).toHaveCSS("display", "grid");
    if (id === "mosaic") await expect(gallery.locator("[data-gallery-item]").first()).toHaveCSS("grid-column-start", "span 2");
    if (id === "slider" || id === "filmstrip") {
      await expect(track).toHaveCSS("scroll-snap-type", "x mandatory");
      const boxes = await track.evaluate(el => [el.clientWidth, el.scrollWidth, el.firstElementChild!.getBoundingClientRect().width]);
      expect(boxes[1]).toBeGreaterThan(boxes[0]);
      expect(boxes[2] / boxes[0] > .9).toBe(id === "slider");
    }
    await expect(main.locator("[data-gallery-layout]")).toHaveCount(0);
  }
  await dialog.getByRole("button", { name: "Insert section", exact: true }).click();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  const gallery = main.locator('[data-gallery-layout="filmstrip"]');
  await expect(gallery.locator('[data-gallery-item]').nth(1)).toHaveAttribute("data-gallery-crop", "square");
  await expect(gallery.locator('[data-gallery-item]').nth(1).getByText("A walk in the harbour", { exact: true })).toBeVisible();
  await expect(gallery.locator('[data-gallery-item]')).toHaveCount(30);
  await main.getByRole("heading", { name: "Test gallery", exact: true }).click();
  await components.click();
  await clickRibbonCommand(page, "section-arrangement", "Ready-made sections");
  await expect(dialog.getByRole("combobox", { name: "Gallery layout", exact: true })).toHaveValue("filmstrip");
  await dialog.getByRole("combobox", { name: "Gallery layout", exact: true }).selectOption("slider");
  await dialog.getByRole("button", { name: "Apply arrangement", exact: true }).click();
  const editedGallery = main.locator('[data-gallery-layout="slider"]');
  await expect(editedGallery.locator('[data-gallery-item]')).toHaveCount(30);
  await expect(editedGallery.locator('[data-gallery-item]').nth(1)).toHaveAttribute("data-gallery-crop", "square");

  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const heading = main.getByRole("heading", { name: "Test gallery", exact: true });
  await heading.click();
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("Photo exhibition");
  await main.getByText("An introduction.", { exact: true }).click();
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("Thirty photos of the waterfront.");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exported = page.getByRole("dialog", { name: "Export as…" });
  await exported.getByRole("radio", { name: /^Static HTML/ }).check();
  await exported.getByRole("button", { name: "Export", exact: true }).click();
  await expect(exported.locator("code", { hasText: "gallery-editorial-fixture-html-site-0.1.0.zip" })).toBeVisible();
  const visitor = await context.newPage();
  await visitor.setViewportSize({ width: 390, height: 840 });
  await visitor.emulateMedia({ reducedMotion: "reduce" });
  await visitor.goto("/__e2e__/gallery-export/");
  const publishedGallery = visitor.locator('[data-gallery-layout="slider"]');
  const trigger = publishedGallery.locator("[data-gallery-item]").nth(1).getByRole("link");
  await expect(trigger).toHaveAccessibleName(/harbour/i);
  await trigger.focus();
  await visitor.keyboard.press("Enter");
  const viewer = visitor.getByRole("dialog");
  await expect(viewer).toBeVisible();
  await expect(viewer.locator("img")).toHaveAttribute("src", /gallery-alpha\.png/);
  await expect(viewer.getByText("A walk in the harbour", { exact: true })).toBeVisible();
  await visitor.keyboard.press("ArrowRight");
  await expect(viewer.locator("img")).toHaveAttribute("src", /gallery-gamma\.png/);
  await expect(viewer.getByText("A walk in the harbour", { exact: true })).toHaveCount(0);
  await viewer.getByRole("button", { name: /previous/i }).click();
  await expect(viewer.getByText("A walk in the harbour", { exact: true })).toBeVisible();
  await visitor.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(trigger).toBeFocused();
  await visitor.close();

  const mobile = await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 390, height: 840 }, reducedMotion: "reduce" });
  try {
    const phone = await mobile.newPage();
    await phone.goto("/__e2e__/gallery-export/");
    await phone.locator("[data-gallery-item]").first().getByRole("link").tap();
    const mobileViewer = phone.getByRole("dialog");
    const image = mobileViewer.locator("img");
    await expect(image).toHaveAttribute("src", /gallery-beta\.png/);
    await expect.poll(() => image.evaluate(el => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    const bounds = (await image.boundingBox())!;
    const y = Math.round(bounds.y + bounds.height / 2);
    const x = Math.round(bounds.x + bounds.width * .75);
    const cdp = await mobile.newCDPSession(phone);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 65, y }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(image).toHaveAttribute("src", /gallery-alpha\.png/);
    await expect(mobileViewer.getByText("A walk in the harbour", { exact: true })).toBeVisible();
  } finally {
    await mobile.close();
  }

  const fallback = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const guest = await fallback.newPage();
    await guest.goto("/__e2e__/gallery-export/");
    const pictures = guest.locator('[data-gallery-layout="slider"] [data-gallery-item]');
    await expect(pictures).toHaveCount(30);
    const photo = pictures.nth(1);
    await expect(photo.getByText("A walk in the harbour", { exact: true })).toBeVisible();
    const raw = await photo.getByRole("link").getAttribute("href");
    expect(raw).toMatch(/gallery-alpha\.png/);
    expect((await guest.request.get(new URL(raw!, guest.url()).href)).ok()).toBe(true);
  } finally {
    await fallback.close();
  }
});
