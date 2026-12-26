import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createProject } from "./fixtures/create-project";
import { withDesigns } from "./fixtures/designs";

const clip = readFileSync(new URL("./fixtures/clip.webm", import.meta.url));

test.beforeEach(({ page }) => withDesigns(page));

test("a hero switches between a video, a slideshow, moving colours and a picture without losing files", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Hero backgrounds");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await page.locator('[data-command="hero-patterns"]').click();
  await page.locator('[data-hero-pattern="cinematic"]').click();
  const hero = page.frameLocator("iframe").first().locator('section[data-studiora="page:home/0"]');
  await expect(hero.locator("video")).toHaveCount(1);
  const inspector = page.locator("aside.inspector");
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  const choose = (name: string) => inspector.getByRole("radio", { name, exact: true }).check();
  await expect(inspector.getByRole("radio", { name: "Video", exact: true })).toBeChecked();

  const button = hero.locator(".studiora-background-button");
  await expect(button).toBeVisible();
  const bottom = await hero.evaluate((el) => el.getBoundingClientRect().bottom - el.querySelector(".studiora-background-button")!.getBoundingClientRect().bottom);
  expect(bottom).toBeGreaterThan(0);
  expect(bottom).toBeLessThan(40);
  await inspector.getByLabel("Play and pause button, at the bottom").selectOption("center");
  await expect(button).toHaveClass(/is-center/);

  await choose("Slideshow");
  await expect(hero.locator("video")).toHaveCount(0);
  await inspector.getByLabel("Picture 2", { exact: true }).selectOption("test-still.png");
  await expect(hero.locator(".studiora-background-picture")).toHaveCount(2);
  await inspector.getByLabel("Seconds per picture").selectOption("10");
  await expect(hero.locator(".studiora-background-media")).toHaveAttribute("data-seconds", "10");

  await choose("Moving colours");
  await expect(hero.locator(".studiora-background-flow")).toBeVisible();
  await choose("Picture");
  await expect(hero.locator(".studiora-background-picture")).toBeVisible();
  await expect(button).toHaveCount(0);
  await choose("Video");
  await expect(hero.locator("video")).toHaveCount(1);
  await expect(page.getByText("All changes saved")).toBeVisible();

  // The ribbon's Video command leads to the same choice.
  await choose("Colour only");
  await expect(hero.locator(".studiora-background-media")).toHaveCount(0);
  await page.getByRole("tab", { name: "Container", exact: true }).click();
  await page.locator('[data-command="container-box-video"]').click();
  await expect(inspector.getByRole("radio", { name: "Video", exact: true })).toBeFocused();
});

test("visitors pause and play the background where it is", async ({ page }) => {
  const runtime = async (file: string) => {
    const response = await page.request.get(`/__e2e__/${file}`);
    expect(response.ok()).toBe(true);
    return response.text();
  };
  const start = async (lang = "en") => {
    await page.goto("about:blank");
    await page.setContent(`<html lang="${lang}"><section class="has-background-video" style="height:20rem"><h1>Hero</h1>
      <div class="studiora-background-media is-video" data-seconds="6" data-button="" aria-hidden="true"><span class="studiora-background-picture is-current"></span>
      <video class="studiora-background-video" src="data:video/webm;base64,${clip.toString("base64")}" autoplay muted loop playsinline></video></div></section>
      <section class="has-background-video" style="height:20rem"><div class="studiora-background-media is-slideshow" data-seconds="3" data-button="start" aria-hidden="true">
      <span class="studiora-background-picture is-current"></span><span class="studiora-background-picture" data-image="data:image/gif;base64,R0lGODlhAQABAAAAACw="></span></div></section></html>`);
    await page.addStyleTag({ content: await runtime("background.css") });
    await page.addScriptTag({ content: await runtime("background.js") });
  };
  const paused = () => page.locator("video").evaluate((video: HTMLVideoElement) => video.paused);
  await start();
  await expect.poll(paused).toBe(false);
  const buttons = page.getByRole("button");
  await expect(buttons).toHaveCount(2);
  await buttons.first().click();
  await expect(buttons.first()).toHaveAccessibleName("Play (background)");
  expect(await paused()).toBe(true);
  await expect(page.locator("dialog, [role=dialog]")).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect.poll(paused).toBe(false);

  const second = page.locator(".is-slideshow > .studiora-background-picture").nth(1);
  await expect(second).toHaveClass(/is-current/, { timeout: 5_000 });
  await expect(second).toHaveCSS("background-image", /^url/);

  // Less motion: a still picture until the visitor asks for the video.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await start("fr");
  await expect(page.locator("video")).toBeHidden();
  await expect(buttons.first()).toHaveAccessibleName("Lecture (arrière-plan)");
  await buttons.first().click();
  await expect(page.locator("video")).toBeVisible();
  await expect.poll(paused).toBe(false);
});

test.describe("in the Linux window", () => {
  test.use({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15" });

  // WebKit would draw its own player bar over the hero on the canvas.
  test("the picture stands in for the video on the canvas", async ({ page }) => {
    await page.goto("/");
    await createProject(page, "Hero in WebKit");
    await page.getByRole("tab", { name: "Components", exact: true }).click();
    await page.locator('[data-command="hero-patterns"]').click();
    await page.locator('[data-hero-pattern="cinematic"]').click();
    const hero = page.frameLocator("iframe").first().locator('section[data-studiora="page:home/0"]');
    await expect(hero.locator("video")).toHaveCount(1);
    await expect(hero.locator("video")).toBeHidden();
    await expect(hero.locator(".studiora-background-picture")).toHaveCSS("background-image", /^url/);
    await expect(hero.locator(".studiora-background-button")).toBeVisible();
  });
});
