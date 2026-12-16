import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { clickRibbonCommand } from "./fixtures/ribbon";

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

  await page.getByRole("tab", { name: "View", exact: true }).click();
  await clickRibbonCommand(page, "view-device-mobile", "Preview sizes");
  await expect.poll(async () => (await copy.boundingBox())!.y > (await media.boundingBox())!.y).toBe(true);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(section).toHaveClass(/image-text-right/);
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
  }
});
