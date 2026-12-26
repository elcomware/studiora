import { expect, test } from "@playwright/test";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("a published fade hero removes inactive actions from the tab order without stranding focus", async ({ page }) => {
  await page.goto("/__e2e__/hero-runtime/");
  const show = page.getByRole("region", { name: "Slideshow", exact: true });
  const track = show.locator(".slides");
  const first = track.locator(".slide").nth(0);
  const second = track.locator(".slide").nth(1);
  const previous = show.getByRole("button", { name: "Previous slide", exact: true });
  const next = show.getByRole("button", { name: "Next slide", exact: true });
  await expect(show).toHaveAttribute("data-studiora-ready", "1");
  await expect(first).toHaveClass(/is-current/);
  await track.focus();
  await page.keyboard.press("Tab");
  await expect(first.getByRole("link", { name: "Read the story" })).toBeFocused();
  await expect(second).toHaveCSS("visibility", "hidden");
  // Observe the incoming slide in the same key event, without a settling
  // frame. Tabbing immediately must not race the crossfade.
  await second.evaluate(slide => {
    document.addEventListener("keydown", function record(e) {
      if (e.key !== "ArrowRight") return;
      document.removeEventListener("keydown", record);
      slide.setAttribute("data-visibility-on-arrow", getComputedStyle(slide).visibility);
    });
  });
  await page.keyboard.press("ArrowRight");
  await expect(second).toHaveAttribute("data-visibility-on-arrow", "visible");
  await expect(second).toHaveClass(/is-current/);
  await expect(track).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(second.getByRole("link", { name: "Meet the team" })).toBeFocused();
  await expect(first).toHaveAttribute("inert", "");
  await previous.focus();
  await page.keyboard.press("Enter");
  await expect(first).toHaveClass(/is-current/);
  await expect(previous).toBeFocused();
  await expect(second).toHaveAttribute("inert", "");
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(second).toHaveClass(/is-current/);
  await expect(next).toBeFocused();
});

test("a published hero allows reduced motion and keeps native controls when scripts are unavailable", async ({ page, browser, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/__e2e__/hero-runtime/");
  const show = page.getByRole("region", { name: "Slideshow", exact: true });
  await expect(show.locator(".slide").first()).toHaveCSS("transition-duration", "0s");
  await expect(show.locator(".slides")).toHaveCSS("scroll-behavior", "auto");

  const noScript = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const staticPage = await noScript.newPage();
    await staticPage.goto("/__e2e__/hero-runtime/");
    const fallback = staticPage.getByRole("region", { name: "Slideshow", exact: true });
    const first = fallback.locator(".slide").nth(0);
    const second = fallback.locator(".slide").nth(1);
    await expect(fallback.locator(".slides")).toHaveCSS("scroll-snap-type", "x mandatory");
    await expect(first).not.toHaveAttribute("inert");
    await expect(second).not.toHaveAttribute("inert");
    const next = first.getByRole("link", { name: "Next slide" });
    const id = await second.getAttribute("id");
    await expect(next).toHaveAttribute("href", "#" + id);
    await next.focus();
    await staticPage.keyboard.press("Enter");
    await expect(staticPage).toHaveURL(new RegExp("#" + id + "$"));
  } finally {
    await noScript.close();
  }
});

test("styled RTL slideshow controls work at phone and desktop widths, even without JavaScript", async ({ page, browser, baseURL }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/__e2e__/slideshow-nav/");
  const show = page.locator(".studiora-slideshow.arrows-bottom-end");
  const track = show.locator(":scope > .slides");
  const next = show.locator(":scope > button.slideshow-next");
  const prev = show.locator(":scope > button.slideshow-prev");
  const slides = track.locator(":scope > .slide");
  const dots = show.locator(":scope > .slideshow-dots");
  await expect(track).toHaveCSS("direction", "rtl");
  await expect(next).toHaveText("→");
  await expect(dots.getByRole("link", { name: "Slide 2" })).toHaveText("2");
  await expect(show.locator(".hide-arrows button.slideshow-arrow")).toHaveCount(0);
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    const outer = (await show.boundingBox())!;
    const a = (await next.boundingBox())!;
    const b = (await prev.boundingBox())!;
    const d = (await dots.boundingBox())!;
    expect(a.x - outer.x).toBeLessThan(20);
    expect(a.x + a.width).toBeLessThan(b.x);
    expect(d.y + d.height).toBeLessThan(a.y + 1);
    expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    await dots.getByRole("link", { name: "Slide 1" }).click();
    await expect(slides.nth(0)).toHaveClass(/is-current/);
    await next.click();
    await expect(slides.nth(1)).toHaveClass(/is-current/);
    await expect(dots.getByRole("link", { name: "Slide 2" })).toHaveAttribute("aria-current", "true");
    await track.focus();
    await page.keyboard.press("ArrowRight");
    await expect(slides.nth(0)).toHaveClass(/is-current/);
  }

  const native = await browser.newContext({ baseURL, javaScriptEnabled: false, viewport: { width: 390, height: 850 } });
  try {
    const fallback = await native.newPage();
    await fallback.goto("/__e2e__/slideshow-nav/");
    const host = fallback.locator(".studiora-slideshow.arrows-bottom-end");
    const first = host.locator(":scope > .slides > .slide").nth(0);
    await expect(first.getByRole("link", { name: "Next slide", exact: true })).toHaveText("→");
    const second = host.locator(":scope > .slides > .slide").nth(1);
    const target = await second.getAttribute("id");
    await host.locator(":scope > .slideshow-dots").getByRole("link", { name: "Slide 2" }).click();
    await expect(fallback).toHaveURL(new RegExp("#" + target + "$"));
    await expect(second.getByRole("heading", { name: "Second feature" })).toBeInViewport();
  } finally {
    await native.close();
  }
});
