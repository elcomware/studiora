import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("media shows small reusable previews without fetching full photos until inserted", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Media Thumbnail Cache");
  const image = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 600;
    const ctx = canvas.getContext("2d")!;
    const colors = ctx.createLinearGradient(0, 0, 960, 600);
    colors.addColorStop(0, "#24354e");
    colors.addColorStop(1, "#f6ae7d");
    ctx.fillStyle = colors;
    ctx.fillRect(0, 0, 960, 600);
    return canvas.toDataURL("image/jpeg", 0.92).split(",")[1]!;
  });
  const upload = {
    name: "Thumbnail Photo.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(image, "base64"),
  };
  const requests: string[] = [];
  page.on("request", (req) => requests.push(req.url()));
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  const command = page.locator('[data-command="images"]');
  await command.click();
  const dialog = page.getByRole("dialog", { name: "Images and videos" });
  const picture = dialog.getByRole("listitem").filter({ hasText: "thumbnail-photo.jpg" }).locator("img");
  await dialog.getByLabel("Image or video files").setInputFiles(upload);
  await expect(picture).toHaveJSProperty("naturalWidth", 320);
  const src = await picture.getAttribute("src");
  expect(src).toMatch(/\/thumbnails\/thumbnail-photo\.jpg\?v=[a-f0-9]{64}$/);
  const thumbnailAddress = new URL(src!, page.url()).href;
  const transfers = () => page.evaluate((name) =>
    performance.getEntriesByName(name, "resource")
      .map((e) => (e as PerformanceResourceTiming).transferSize), thumbnailAddress);
  await expect.poll(transfers).not.toHaveLength(0);
  expect((await transfers()).at(-1)).toBeGreaterThan(0);
  expect((await transfers()).at(-1)).toBeLessThan(34 * 1024);
  expect(requests.filter((url) => url.includes("/assets/thumbnail-photo.jpg"))).toHaveLength(0);

  await dialog.getByRole("button", { name: "Close" }).click();
  await page.evaluate(() => performance.clearResourceTimings());
  await command.click();
  await expect(picture).toHaveJSProperty("naturalWidth", 320);
  // A memory-cache hit can either be recorded with zero transferred bytes or
  // use the already decoded resource, which produces no new timing entry.
  expect((await transfers()).every((size) => size === 0)).toBe(true);
  await dialog.getByLabel("Image or video files").setInputFiles({ ...upload, name: "Another Photo.jpg" });
  await expect(dialog.getByRole("listitem").filter({ hasText: "another-photo.jpg" })).toBeVisible();
  await expect(picture).toHaveAttribute("src", src!);
  expect(requests.filter((url) => url.includes("/assets/thumbnail-photo.jpg"))).toHaveLength(0);

  await page.setViewportSize({ width: 460, height: 650 });
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Insert thumbnail-photo.jpg" }).click();
  const original = page.frameLocator("iframe.canvas").locator('img[src$="assets/thumbnail-photo.jpg"]');
  await expect(original).toHaveJSProperty("naturalWidth", 960);
});
