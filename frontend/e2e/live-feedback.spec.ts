import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("live controls report checking, cancel safely, and surface runtime errors", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Live Feedback");

  let releaseCheck!: () => void;
  const heldCheck = new Promise<void>((resolve) => { releaseCheck = resolve; });
  let releaseStart!: () => void;
  const heldStart = new Promise<void>((resolve) => { releaseStart = resolve; });
  let calls = 0;
  let starts = 0;
  let pollsAfterStop = 0;
  let stopFailed = false;
  let refresh: "idle" | "running" | "failed" = "idle";
  const mockSite = { state: "running", url: "http://127.0.0.1:9999/", adminUrl: "http://127.0.0.1:9999/admin/" };
  await page.route("**/call/1221045260", (route) => {
    if (!starts) return route.fallback();
    if (stopFailed) pollsAfterStop++;
    return route.fulfill({ json: { ...mockSite, refreshing: refresh === "running", refreshError: refresh === "failed" ? "Background compile failed" : "" } });
  });
  await page.route("**/call/1838017786", async (route) => {
    if (++calls === 1) await heldCheck;
    await route.fulfill({ json: { ok: true } }).catch(() => undefined);
  });
  await page.route("**/call/398169718", async (route) => {
    starts++;
    await heldStart;
    await route.fulfill({ json: mockSite });
  });
  await page.route("**/call/1879749914", (route) => {
    stopFailed = true;
    return route.fulfill({ status: 422, json: { message: "Test runtime refused to stop" } });
  });

  const opened: string[] = [];
  await page.route("**/call/1491250570", (route) => {
    opened.push(...(route.request().postDataJSON() as string[]));
    return route.fulfill({ json: null });
  });

  const quick = page.locator(".quickbar");
  const status = quick.locator(".live").getByRole("status");
  const run = quick.getByRole("button", { name: "Live preview", exact: true });
  await run.click();
  await expect(status).toHaveText("Checking live preview…");
  await expect(run).toBeDisabled();
  await expect.poll(() => calls).toBe(1);
  await quick.getByRole("button", { name: "Cancel live preview check" }).click();
  await expect(run).toBeEnabled();
  releaseCheck();
  await run.click();
  await expect(status).toHaveText("Starting live site…");
  await expect(run).toBeDisabled();
  await expect(quick.getByRole("button", { name: "Cancel live preview check" })).toHaveCount(0);
  // The rest of Studio remains interactive while the live runtime starts.
  await page.getByRole("button", { name: "File", exact: true }).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  releaseStart();
  await expect(quick.getByRole("button", { name: "Open live site" })).toBeVisible();
  // The running site has a dashboard, so its button is here and opens it.
  const dashboard = quick.getByRole("button", { name: "WordPress dashboard" });
  await expect(dashboard).toBeEnabled();
  await dashboard.click();
  await expect.poll(() => opened).toEqual(["http://127.0.0.1:9999/admin/"]);
  expect(starts).toBe(1);
  refresh = "running";
  await expect(status).toHaveText("Updating live site…");
  await expect(quick.getByRole("button", { name: "Open live site" })).toBeEnabled();
  refresh = "failed";
  await expect(status).toHaveText("Live site update failed");
  await expect(page.getByRole("alert")).toContainText("Background compile failed");
  refresh = "idle";
  await quick.getByRole("button", { name: "Stop live site" }).click();
  await expect.poll(() => pollsAfterStop).toBeGreaterThanOrEqual(2);
  await expect(page.getByRole("alert")).toContainText("Test runtime refused to stop");
  await expect(quick.getByRole("button", { name: "Open live site" })).toBeEnabled();
});
