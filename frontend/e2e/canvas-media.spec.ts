import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("inserting above local video keeps the editing document and playhead", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New project" }).first().click();
  const next = page.getByRole("button", { name: "Next" });
  await next.click();
  await page.getByLabel("Project name").fill("Canvas Media");
  await next.click();
  await next.click();
  await page.getByRole("radio", { name: /^Simple business/ }).check();
  await next.click();
  await page.getByRole("button", { name: "Choose folder…" }).click();
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByRole("button", { name: "Open Studio" }).click();

  const canvas = page.frameLocator("iframe.canvas");
  const heading = canvas.getByRole("heading", { name: "What we do" });
  await heading.click();
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-video"]').click();
  await page.locator(".inspector").getByLabel("Video files").setInputFiles({
    name: "Local Clip.webm", mimeType: "video/webm",
    buffer: readFileSync(new URL("./fixtures/clip.webm", import.meta.url)),
  });
  const clip = canvas.locator('video[src$="assets/local-clip.webm"]');
  await expect.poll(() => clip.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);
  await expect(page.getByText("All changes saved")).toBeVisible();

  const wanted = await clip.evaluate((v: HTMLVideoElement) => {
    v.currentTime = v.duration / 2;
    Object.assign(v.ownerDocument, { originalClip: v });
    return v.currentTime;
  });
  expect(wanted).toBeGreaterThan(0);
  const iframe = page.locator("iframe.canvas");
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeInsert: frame.contentDocument }));

  // Only a real save is held. The new paragraph must already appear
  // immediately before the same video while its write is still pending.
  let release!: () => void;
  const pending = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/call/2022586983", async (route) => {
    await pending;
    await route.continue();
  }, { times: 1 });
  try {
    await heading.click();
    const scroll = await iframe.evaluate((frame: HTMLIFrameElement) => frame.contentWindow?.scrollY ?? 0);
    await page.locator('[data-command="insert-paragraph"]').click();
    await expect.poll(() => clip.evaluate((v) => v.parentElement?.previousElementSibling?.tagName)).toBe("P");
    await expect(page.getByText("All changes saved")).not.toBeVisible();
    const retained = await clip.evaluate((v: HTMLVideoElement) => ({
      same: (v.ownerDocument as Document & { originalClip?: HTMLVideoElement }).originalClip === v,
      time: v.currentTime,
    }));
    expect(retained.same).toBe(true);
    expect(retained.time).toBeCloseTo(wanted, 2);
    await expect(canvas.locator("p[data-studiora-selected]")).toHaveCount(1);
    expect(await iframe.evaluate((frame: HTMLIFrameElement) => frame.contentWindow?.scrollY ?? 0)).toBeCloseTo(scroll, 0);
  } finally {
    release();
  }
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await iframe.evaluate((frame: HTMLIFrameElement & { beforeInsert?: Document }) =>
    frame.beforeInsert === frame.contentDocument,
  )).toBe(true);
  expect(await clip.evaluate((v: HTMLVideoElement) =>
    (v.ownerDocument as Document & { originalClip?: HTMLVideoElement }).originalClip === v,
  )).toBe(true);
  expect(await clip.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(wanted, 2);
});
