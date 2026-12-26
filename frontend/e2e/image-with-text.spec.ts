import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";
import { clickRibbonCommand } from "./fixtures/ribbon";
import type { Doc } from "../src/studio/doc";

test.beforeEach(({ page }) => withTools(page));

const photo = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=", "base64");
const modes = ["Image left", "Image right", "Image above", "Image below", "Image behind", "Image overlapping", "Text wraps image"];
const codes = ["left", "right", "top", "bottom", "behind", "overlap", "wrap"];

test("rearranges an authored image and copy with seven layouts without replacing either", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.route("https://example.com/feature.png", route => route.fulfill({ contentType: "image/png", body: photo }));
  await page.goto("/");
  await createProject(page, "Image and text layouts");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");

  const canvas = page.frameLocator("iframe.canvas");
  const section = canvas.locator(".studiora-image-text");
  const copy = section.locator(".studiora-image-text-copy");
  const media = section.locator(".studiora-image-text-media");
  await expect(section).toHaveCount(1);
  await expect(section).toHaveClass(/image-text-left/);
  await expect(media.locator('[data-studiora-placeholder="missing-picture"]')).toBeVisible();
  const heading = copy.getByRole("heading");
  await heading.click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("An authored heading");
  const pic = media.locator('[data-studiora-placeholder="missing-picture"]');
  await pic.click();
  await inspector.getByRole("combobox", { name: "Image", exact: true }).selectOption("__url");
  await inspector.getByRole("textbox", { name: "Image web address" }).fill("https://example.com/feature.png");
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("The same image");
  await inspector.getByRole("textbox", { name: "Caption", exact: true }).fill("The same caption");
  await expect(media.getByRole("img", { name: "The same image" })).toBeVisible();
  await expect(heading).toHaveText("An authored heading");
  const link = copy.getByRole("link", { name: "Learn more" });
  await link.click();
  await inspector.getByRole("textbox", { name: "Label", exact: true }).fill("An authored link");
  await inspector.getByRole("textbox", { name: "…or URL", exact: true }).fill("https://example.com/learn");
  const authoredLink = copy.getByRole("link", { name: "An authored link" });
  await expect(authoredLink).toHaveAttribute("href", "https://example.com/learn");

  const boxes = async () => ({ media: (await media.boundingBox())!, copy: (await copy.boundingBox())! });
  const overlaps = async () => {
    const {media: m, copy: c} = await boxes();
    return Math.min(m.x + m.width, c.x + c.width) - Math.max(m.x, c.x) > 5 &&
      Math.min(m.y + m.height, c.y + c.height) - Math.max(m.y, c.y) > 5;
  };
  const bar = page.getByRole("group", { name: "Image and text layout" });
  const image = media.getByRole("img", { name: "The same image" });
  await expect(bar.getByRole("button", { name: modes[0], exact: true })).toHaveAttribute("aria-pressed", "true");
  for (let i = 0; i < modes.length; i++) {
    const button = bar.getByRole("button", { name: modes[i], exact: true });
    if (i > 0) {
      await bar.getByRole("button", { name: modes[i - 1], exact: true }).press("ArrowRight");
      await expect(button).toBeFocused();
      await button.press("Enter");
    }
    await expect(section).toHaveClass(new RegExp("image-text-" + codes[i]));
    await expect(heading).toHaveText("An authored heading");
    await expect(image).toHaveAttribute("src", "https://example.com/feature.png");
    await expect(media.getByText("The same caption", { exact: true })).toBeVisible();
    await expect(authoredLink).toHaveAttribute("href", "https://example.com/learn");
    if (codes[i] === "left") await expect.poll(async () => { const b = await boxes(); return b.media.x < b.copy.x; }).toBe(true);
    if (codes[i] === "right") await expect.poll(async () => { const b = await boxes(); return b.media.x > b.copy.x; }).toBe(true);
    if (codes[i] === "top") await expect.poll(async () => { const b = await boxes(); return b.media.y < b.copy.y; }).toBe(true);
    if (codes[i] === "bottom") await expect.poll(async () => { const b = await boxes(); return b.media.y > b.copy.y; }).toBe(true);
    if (codes[i] === "behind" || codes[i] === "overlap") await expect.poll(overlaps).toBe(true);
    if (codes[i] === "overlap") {
      // A section constrained by its editor container must also stack on
      // a wide viewport; the viewport breakpoint alone is not enough.
      await section.evaluate((el) => el.style.inlineSize = "225px");
      await expect.poll(async () => { const b = await boxes(); return b.copy.y >= b.media.y + b.media.height - 1; }).toBe(true);
      await section.evaluate((el) => el.style.removeProperty("inline-size"));
    }
    if (codes[i] === "wrap") await expect.poll(() => media.evaluate((el) => getComputedStyle(el).float)).toMatch(/left|inline-start/);
  }
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(section).toHaveClass(/image-text-overlap/);
  await expect(authoredLink).toHaveAttribute("href", "https://example.com/learn");
  await authoredLink.click();
  await bar.getByRole("button", { name: "Image right", exact: true }).click();
  await expect.poll(async () => (await media.boundingBox())!.x > (await copy.boundingBox())!.x).toBe(true);
  await bar.getByRole("button", { name: "60/40", exact: true }).click();
  const share = bar.getByRole("slider", { name: "Image share", exact: true });
  await expect(share).toHaveValue("60");
  await share.press("ArrowLeft");
  await expect(share).toHaveValue("59");

  // A real pointer drag is one edit, not an undo entry for every movement.
  const handle = (await share.boundingBox())!;
  const y = handle.y + handle.height / 2;
  await page.mouse.move(handle.x + handle.width * 0.725, y);
  await page.mouse.down();
  await page.mouse.move(handle.x + handle.width * 0.95, y, { steps: 10 });
  await page.mouse.up();
  const dragged = Number(await share.inputValue());
  expect(dragged).toBeGreaterThanOrEqual(64);
  expect(dragged).toBeLessThanOrEqual(70);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(share).toHaveValue("59");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(share).toHaveValue(String(dragged));

  await page.getByRole("tab", { name: "View", exact: true }).click();
  await clickRibbonCommand(page, "view-device-mobile", "Preview sizes");
  await expect.poll(async () => (await copy.boundingBox())!.y > (await media.boundingBox())!.y).toBe(true);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(section).toHaveClass(/image-text-right/);
  await heading.click();
  await expect(share).toHaveValue(String(dragged));
  await expect(image).toHaveAttribute("src", "https://example.com/feature.png");
  await expect(media.getByText("The same caption", { exact: true })).toBeVisible();
  await expect(heading).toHaveText("An authored heading");
  await expect(authoredLink).toHaveAttribute("href", "https://example.com/learn");
});

test("the French layout strip and keyboard remain usable at laptop widths", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Composition bilingue");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  const strip = page.getByRole("group", { name: "Disposition de l’image et du texte" });
  const section = page.frameLocator("iframe.canvas").locator(".studiora-image-text");
  for (const width of [1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    const left = strip.getByRole("button", { name: "Image à gauche", exact: true });
    await left.press("Enter");
    await left.press("End");
    const wrap = strip.getByRole("button", { name: "Texte autour de l’image", exact: true });
    await expect(wrap).toBeFocused();
    await wrap.press("Enter");
    await expect(section).toHaveClass(/image-text-wrap/);
    await expect(strip.getByRole("slider", { name: "Proportion de l’image", exact: true })).toBeEnabled();
    await strip.getByRole("button", { name: "Image en arrière-plan", exact: true }).focus();
    await page.keyboard.press("Enter");
    const behind = strip.getByRole("group", { name: "Options de l’image en arrière-plan", exact: true });
    const treatment = behind.getByRole("combobox", { name: "Présentation du texte" });
    await expect(treatment).toBeInViewport();
    await expect(treatment.getByRole("option", { name: "Panneau en verre dépoli", exact: true })).toHaveCount(1);
    await expect(behind.getByRole("combobox", { name: "Opacité du fond du texte" })).toBeInViewport();
    await expect(behind.getByRole("combobox", { name: "Position du texte" })).toBeInViewport();
    const focal = behind.getByRole("combobox", { name: "Point focal de l’image" });
    await expect(focal).toBeInViewport();
    await focal.selectOption("center");
  }
});

test("behind-image controls keep the authored picture and copy while positioning a readable overlay", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await page.route("https://example.com/cover.png", route => route.fulfill({ contentType: "image/png", body: photo }));
  await createProject(page, "Behind-image controls");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");
  const bar = page.getByRole("group", { name: "Image and text layout" });
  const panel = bar.getByRole("group", { name: "Image-behind settings", exact: true });
  await expect(panel).toHaveCount(0);
  const canvas = page.frameLocator("iframe.canvas");
  const section = canvas.locator(".studiora-image-text");
  const cover = section.locator(".studiora-image-text-media");
  await cover.locator('[data-studiora-placeholder="missing-picture"]').click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("combobox", { name: "Image", exact: true }).selectOption("__url");
  await inspector.getByRole("textbox", { name: "Image web address" }).fill("https://example.com/cover.png");
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("Unchanged cover image");
  await inspector.getByRole("textbox", { name: "Caption", exact: true }).fill("Uncropped caption");
  const image = cover.getByRole("img", { name: "Unchanged cover image" });
  await expect(image).toBeVisible();
  await expect(image).toHaveCSS("object-fit", "fill");
  await bar.getByRole("button", { name: "Image behind", exact: true }).click();
  await expect(panel.getByRole("combobox", { name: "Copy panel opacity", exact: true })).toHaveValue("");
  await panel.getByRole("combobox", { name: "Copy panel opacity", exact: true }).selectOption("85");
  await panel.getByRole("combobox", { name: "Text placement", exact: true }).selectOption("end");
  await panel.getByRole("combobox", { name: "Image focal point", exact: true }).selectOption("top-right");
  await expect(section.locator(".studiora-image-text-copy")).toHaveCSS("justify-self", "end");
  await expect(section.locator(".studiora-image-text-copy")).toHaveCSS("background-color", "rgba(23, 26, 31, 0.85)");
  await expect(image).toHaveCSS("object-fit", "cover");
  await expect(image).toHaveCSS("object-position", "100% 0%");
  await expect(cover.getByText("Uncropped caption")).toBeVisible();
  await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(image).toHaveCSS("object-fit", "fill");
  await expect(cover.getByText("Uncropped caption")).toBeVisible();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await section.locator(".studiora-image-text-copy").getByRole("heading").click();
  await expect(panel.getByRole("combobox", { name: "Image focal point", exact: true })).toHaveValue("top-right");
});

test("a full-width side-by-side composition bleeds only its outer media edge", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.goto("/");
  await createProject(page, "Editorial outer edge");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");
  const bar = page.getByRole("group", { name: "Image and text layout" });
  const bleed = bar.getByRole("checkbox", { name: "Image to outer edge", exact: true });
  await expect(bleed).toBeDisabled();
  await bar.getByRole("button", { name: "Use full section width", exact: true }).click();
  await expect(bleed).toBeEnabled();
  await bleed.check();

  const canvas = page.frameLocator("iframe.canvas");
  const section = canvas.locator(".studiora-image-text");
  const bounds = () => section.evaluate(element => {
    const r = element.getBoundingClientRect();
    const media = element.querySelector(".studiora-image-text-media")!.getBoundingClientRect();
    const copy = element.querySelector(".studiora-image-text-copy")!.getBoundingClientRect();
    const root = element.ownerDocument.documentElement;
    return { start: media.left - r.left, end: r.right - media.right,
      copyStart: copy.left - r.left, copyEnd: r.right - copy.right, overflow: root.scrollWidth - root.clientWidth };
  });
  await expect.poll(async () => Math.abs((await bounds()).start)).toBeLessThanOrEqual(1);
  expect((await bounds()).copyEnd).toBeGreaterThan(12);
  expect((await bounds()).overflow).toBeLessThanOrEqual(1);
  await bar.getByRole("button", { name: "Image right", exact: true }).click();
  await expect(bleed).toBeChecked();
  await expect.poll(async () => Math.abs((await bounds()).end)).toBeLessThanOrEqual(1);
  expect((await bounds()).copyStart).toBeGreaterThan(12);
  expect((await bounds()).overflow).toBeLessThanOrEqual(1);

  await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: "Mobile", exact: true }).click();
  const media = section.locator(".studiora-image-text-media");
  const copy = section.locator(".studiora-image-text-copy");
  await expect.poll(async () => (await copy.boundingBox())!.y > (await media.boundingBox())!.y).toBe(true);
  expect((await bounds()).overflow).toBeLessThanOrEqual(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await copy.getByRole("heading").click();
  await expect(bleed).toBeChecked();
});

test("published RTL media bleeds to the correct edge without affecting nested groups", async ({ page, browser, baseURL }) => {
  await page.goto("/");
  await createProject(page, "RTL editorial edge");
  const id = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const key = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${key}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", id);
  design.site = { ...design.site, language: "ar", direction: "rtl" };
  const example = (anchor: string) => ({
    type: "group" as const, props: { tag: "section", anchor, imageTextLayout: "left", containerWidth: "full", imageTextBleed: "true", imageTextShare: "60" },
    children: [
      { type: "group" as const, props: { imageTextRole: "media" }, children: [
        { type: "image" as const, props: { src: "https://example.com/cover.png", alt: "صورة", caption: "وصف الصورة" } },
      ] },
      { type: "group" as const, props: { imageTextRole: "copy" }, children: [
        { type: "heading" as const, props: { text: "العنوان", level: "2" } },
      ] },
    ],
  });
  design.pages.find(p => p.id === "home")!.nodes = [
    example("outer-edge"),
    { type: "group", props: { containerWidth: "content" }, children: [example("nested-edge")] },
  ];
  const saved = await call("SaveDesign", id, design);
  expect(saved.issues).toEqual([]);
  expect(saved.saved).toBe(true);
  const zip = await call("ExportAs", id, "html");
  expect(zip.artifacts).toHaveLength(1);
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 1366, height: 768 } });
  try {
    const site = await context.newPage();
    await site.route("https://example.com/cover.png", route => route.fulfill({ contentType: "image/png", body: photo }));
    await site.goto("/__e2e__/rtl-editorial-edge/");
    const outer = site.locator("#outer-edge");
    const nested = site.locator("#nested-edge");
    await expect(site.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(outer).toHaveCSS("display", "grid");
    await expect(nested).toHaveCSS("display", "flex");
    await expect(outer.getByRole("img", { name: "صورة" })).toBeVisible();
    await expect(outer.getByText("وصف الصورة", { exact: true })).toBeVisible();
    const [container, image, text] = await Promise.all([
      outer.boundingBox(), outer.locator(".studiora-image-text-media").boundingBox(),
      outer.locator(".studiora-image-text-copy").boundingBox(),
    ]);
    expect(Math.abs(image!.x - container!.x)).toBeLessThanOrEqual(1);
    expect(container!.x + container!.width - text!.x - text!.width).toBeGreaterThan(12);
    expect(await outer.evaluate(el => el.ownerDocument.documentElement.scrollWidth - el.ownerDocument.documentElement.clientWidth)).toBeLessThanOrEqual(1);
    // The pre-existing left:-9999px skip link made the RTL page overflow
    // even when the composition fit. Keep it available on actual focus.
    const skip = site.locator("a.skip-link");
    await expect(skip).toHaveCSS("clip-path", "inset(50%)");
    await site.keyboard.press("Tab");
    await expect(skip).toBeFocused();
    await expect(skip).toHaveCSS("clip-path", "none");
    await expect(skip).toBeInViewport({ ratio: 1 });
  } finally { await context.close(); }
});

test("alternates adjacent image sections with one undo and keeps authored content", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Alternating editorial sections");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas");
  const sections = canvas.locator(".studiora-image-text");
  const strip = page.getByRole("group", { name: "Image and text layout" });
  const alternate = strip.getByRole("button", { name: "Alternate sides for 3 sections", exact: true });
  for (let i = 0; i < 3; i++) {
    await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");
    await expect(sections).toHaveCount(i + 1);
  }
  const heading = sections.nth(1).getByRole("heading");
  await heading.click();
  await page.getByRole("complementary", { name: "Inspector" }).getByRole("textbox", { name: "Text", exact: true }).fill("Keep this photo caption and heading together");
  await expect(sections.nth(1)).toHaveClass(/image-text-left/);
  await alternate.press("Enter");
  await expect(sections.nth(0)).toHaveClass(/image-text-left/);
  await expect(sections.nth(1)).toHaveClass(/image-text-right/);
  await expect(sections.nth(2)).toHaveClass(/image-text-left/);
  await expect(heading).toHaveText("Keep this photo caption and heading together");
  await expect(alternate).toBeDisabled();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(sections.nth(1)).toHaveClass(/image-text-left/);
  await expect(heading).toHaveText("Keep this photo caption and heading together");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(sections.nth(1)).toHaveClass(/image-text-right/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(sections.nth(1)).toHaveClass(/image-text-right/);
  await expect(heading).toHaveText("Keep this photo caption and heading together");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await heading.click();
  const localized = page.getByRole("button", { name: "Alterner les côtés de 3 sections", exact: true });
  await expect(localized).toBeInViewport();
  await expect(localized).toBeDisabled();
});

test("keeps alternating only from the opted-in section tail after reopening", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Continuing editorial alternation");
  const addSection = async () => {
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");
  };
  const sections = page.frameLocator("iframe.canvas").locator(".studiora-image-text");
  const strip = page.getByRole("group", { name: "Image and text layout" });
  const toggle = strip.getByRole("button", { name: "Keep alternating", exact: true });
  await addSection();
  await expect(sections).toHaveCount(1);
  await expect(toggle).toHaveCount(0);
  await addSection();
  await expect(sections).toHaveCount(2);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(sections.nth(0)).toHaveClass(/image-text-left/);
  await expect(sections.nth(1)).toHaveClass(/image-text-left/);
  await addSection();
  await expect(sections.nth(2)).toHaveClass(/image-text-right/);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(sections).toHaveCount(2);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(sections.nth(2)).toHaveClass(/image-text-right/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await sections.nth(2).getByRole("heading").click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await addSection();
  await expect(sections.nth(3)).toHaveClass(/image-text-left/);
  await toggle.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await addSection();
  await expect(sections.nth(4)).toHaveClass(/image-text-left/);
  await expect(sections.nth(2)).toHaveClass(/image-text-right/);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.setViewportSize({ width: 1024, height: 768 });
  await sections.nth(4).getByRole("heading").click();
  const localized = page.getByRole("button", { name: "Continuer l’alternance", exact: true });
  await expect(localized).toBeInViewport();
  await expect(localized).toHaveAttribute("aria-pressed", "false");
  await localized.press("Space");
  await expect(localized).toHaveAttribute("aria-pressed", "true");
});

test("behind-image copy can use a plain scrim or a frosted panel without moving the authored content", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 950 });
  await page.route("https://example.com/overlay-test.png", route => route.fulfill({ contentType: "image/png", body: photo }));
  await page.goto("/");
  await createProject(page, "Behind copy treatments");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");
  const section = page.frameLocator("iframe.canvas").locator(".studiora-image-text");
  const media = section.locator(".studiora-image-text-media");
  const copy = section.locator(".studiora-image-text-copy");
  await media.locator('[data-studiora-placeholder="missing-picture"]').click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("combobox", { name: "Image", exact: true }).selectOption("__url");
  await inspector.getByRole("textbox", { name: "Image web address" }).fill("https://example.com/overlay-test.png");
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("The unchanged cover image");
  const image = media.getByRole("img", { name: "The unchanged cover image" });
  const bar = page.getByRole("group", { name: "Image and text layout" });
  await bar.getByRole("button", { name: "Image behind", exact: true }).press("Enter");
  const settings = bar.getByRole("group", { name: "Image-behind settings", exact: true });
  const treatment = settings.getByRole("combobox", { name: "Text treatment", exact: true });
  const heading = copy.getByRole("heading");
  const originalTitle = await heading.textContent();
  await expect(treatment).toHaveValue("");
  await expect(copy).toHaveCSS("background-color", "rgba(23, 26, 31, 0.95)");
  await settings.getByRole("combobox", { name: "Copy panel opacity", exact: true }).selectOption("85");
  await settings.getByRole("combobox", { name: "Text placement", exact: true }).selectOption("end");
  await treatment.press("ArrowDown");
  await expect(treatment).toHaveValue("plain");
  await expect(copy).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  const scrim = () => media.evaluate(el => getComputedStyle(el, "::after").backgroundColor);
  await expect.poll(scrim).toBe("rgba(23, 26, 31, 0.85)");
  await expect(copy).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(copy).toHaveCSS("justify-self", "end");
  await expect(image).toHaveAttribute("src", "https://example.com/overlay-test.png");
  await treatment.press("ArrowDown");
  await expect(treatment).toHaveValue("frosted");
  await expect(copy).toHaveCSS("background-color", "rgba(23, 26, 31, 0.85)");
  await expect(copy).toHaveCSS("backdrop-filter", "blur(9px)");
  await expect.poll(scrim).toBe("rgba(0, 0, 0, 0)");
  await expect(heading).toHaveText(originalTitle!);

  await bar.getByRole("button", { name: "Image left", exact: true }).click();
  await expect(treatment).toHaveCount(0);
  await bar.getByRole("button", { name: "Image behind", exact: true }).click();
  await expect(treatment).toHaveValue("frosted");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await heading.click();
  await expect(treatment).toHaveValue("frosted");
  await expect(image).toHaveAttribute("src", "https://example.com/overlay-test.png");
  await expect(heading).toHaveText(originalTitle!);
  const stacked = async () => {
    const c = (await copy.boundingBox())!, m = (await media.boundingBox())!;
    return c.y >= m.y + m.height - 1;
  };
  await page.emulateMedia({ forcedColors: "active" });
  await expect(copy).toHaveCSS("backdrop-filter", "none");
  await page.emulateMedia({ forcedColors: "none" });
  await expect(copy).toHaveCSS("backdrop-filter", "blur(9px)");
  await section.evaluate(el => { el.style.inlineSize = "280px"; });
  await expect(copy).toHaveCSS("backdrop-filter", "none");
  await expect.poll(stacked).toBe(true);
  await section.evaluate(el => { el.style.removeProperty("inline-size"); });
  await expect(copy).toHaveCSS("backdrop-filter", "blur(9px)");
  await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: "Mobile", exact: true }).click();
  await expect(copy).toHaveCSS("backdrop-filter", "none");
  await expect(copy).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect.poll(stacked).toBe(true);
});

test("overlapping copy keeps its readable text measure inside the panel padding", async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 980 });
  await page.route("https://example.com/measure.png", route => route.fulfill({ contentType: "image/png", body: photo }));
  await page.goto("/");
  await createProject(page, "Overlapping copy measure");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "add-image-with-text", "Ready-made sections");
  const section = page.frameLocator("iframe.canvas").locator(".studiora-image-text");
  const media = section.locator(".studiora-image-text-media");
  const copy = section.locator(".studiora-image-text-copy");
  await media.locator('[data-studiora-placeholder="missing-picture"]').click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("combobox", { name: "Image", exact: true }).selectOption("__url");
  await inspector.getByRole("textbox", { name: "Image web address" }).fill("https://example.com/measure.png");
  const bar = page.getByRole("group", { name: "Image and text layout" });
  await bar.getByRole("button", { name: "Image overlapping", exact: true }).click();
  await bar.getByRole("button", { name: "70/30", exact: true }).click();
  const heading = copy.getByRole("heading");
  const originalTitle = await heading.textContent();
  await expect(section).toHaveClass(/image-text-overlap/);
  await expect(section).toHaveClass(/image-text-share-70/);
  const measure = () => copy.evaluate(el => {
    const c = getComputedStyle(el);
    const root = parseFloat(getComputedStyle(el.ownerDocument.documentElement).fontSize);
    const pads = parseFloat(c.paddingInlineStart) + parseFloat(c.paddingInlineEnd);
    return (el.getBoundingClientRect().width - pads) / root;
  });
  const fits = () => section.evaluate(el => {
    const shell = el.getBoundingClientRect();
    const copyBounds = el.querySelector(".studiora-image-text-copy")!.getBoundingClientRect();
    return copyBounds.left >= shell.left - 1 && copyBounds.right <= shell.right + 1;
  });
  for (const direction of ["ltr", "rtl"]) {
    for (const width of [457, 460, 480, 620]) {
      await section.evaluate((el, sample) => {
        el.style.inlineSize = sample.width + "px";
        el.dir = sample.direction;
      }, { width, direction });
      await expect(copy).toHaveCSS("padding-inline-start", "20px");
      expect(await measure(), `${direction} at ${width}px`).toBeGreaterThanOrEqual(15.99);
      expect(await fits()).toBe(true);
    }
  }
  await section.evaluate(el => { el.style.inlineSize = "390px"; });
  await expect(copy).toHaveCSS("padding-inline-start", "0px");
  await expect.poll(async () => (await copy.boundingBox())!.y > (await media.boundingBox())!.y).toBe(true);
  await expect(heading).toHaveText(originalTitle!);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(section).toHaveClass(/image-text-share-70/);
  await expect(heading).toHaveText(originalTitle!);
});
