import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

test("ten published photos use mobile variants below a one megabyte image budget", async ({ page }) => {
  await page.goto("/__e2e__/responsive-photos/");
  const photos = page.getByRole("img", { name: /^Coastal study / });
  await expect(photos).toHaveCount(10);
  await expect(photos.first()).not.toHaveAttribute("loading", "lazy");
  for (let i = 0; i < 10; i++) {
    const image = photos.nth(i);
    if (i > 0) await expect(image).toHaveAttribute("loading", "lazy");
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute("width", "1920");
    await expect(image).toHaveAttribute("height", "1200");
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    expect(await image.evaluate((el: HTMLImageElement) => el.currentSrc)).toContain("/assets/studiora-images/");
  }
  const transfers = await page.evaluate(() => performance.getEntriesByType("resource")
    .map((entry) => entry as PerformanceResourceTiming)
    .filter((entry) => entry.name.includes("/assets/studiora-images/"))
    .map(({ name, encodedBodySize }) => ({ name, encodedBodySize })));
  expect(new Set(transfers.map(({ name }) => name)).size).toBe(10);
  const bodyBytes = transfers.reduce((sum, { encodedBodySize }) => sum + encodedBodySize, 0);
  expect(bodyBytes).toBeGreaterThan(0);
  expect(bodyBytes).toBeLessThan(1_000_000);
  console.log(`ten DPR2 mobile images: ${bodyBytes} encoded bytes`);
});
