import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

type Timing = { visible: number; render: number };

test("profiles real Inspector typing and canvas render at 300 pages", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Perf Canvas 300");
  const fixture = await page.request.post("/__e2e__/large-canvas?fixture=perf-canvas-300");
  expect(fixture.ok(), await fixture.text()).toBe(true);
  await page.reload();
  const heading = page.frameLocator("iframe.canvas").locator("#visible-home");
  await heading.click();
  const field = page.locator("#f-text");
  await expect(field).toBeVisible();
  await field.focus();
  await field.press("End");
  await page.evaluate(() => new Promise<void>((resolve, reject) => requestAnimationFrame(() => requestAnimationFrame(() => {
    if (!PerformanceObserver.supportedEntryTypes.includes("longtask")) {
      reject(new Error("The typing budget requires Chromium long-task instrumentation."));
      return;
    }
    const context = window as Window & { canvasTypingBlocks?: number[]; canvasBlockObserver?: PerformanceObserver };
    const durations: number[] = [];
    const observer = new PerformanceObserver((entries) => {
      durations.push(...entries.getEntries().map((entry) => entry.duration));
    });
    observer.observe({ entryTypes: ["longtask"] });
    context.canvasTypingBlocks = durations;
    context.canvasBlockObserver = observer;
    resolve();
  }))));
  const results: Timing[] = [];
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => {
      const context = window as Window & { canvasTypingSample?: Promise<Timing> };
      const editor = document.getElementById("f-text")!;
      const frame = (document.querySelector("iframe.canvas") as HTMLIFrameElement).contentDocument!;
      context.canvasTypingSample = new Promise<Timing>((resolve, reject) => {
        let start = 0, visible: number | undefined, render: number | undefined;
        const heading = () => frame.getElementById("visible-home")?.textContent;
        const old = heading();
        const finish = () => {
          if (visible === undefined || render === undefined) return;
          clearTimeout(timer);
          changes.disconnect();
          network.disconnect();
          resolve({ visible, render });
        };
        const changes = new MutationObserver(() => {
          if (!start || visible !== undefined || heading() === old) return;
          // rAF is the app's next opportunity to present the edited canvas.
          requestAnimationFrame(() => { visible ??= performance.now() - start; finish(); });
        });
        const network = new PerformanceObserver((entries) => {
          for (const entry of entries.getEntries() as PerformanceResourceTiming[]) {
            if (!start || !entry.name.endsWith("/.studiora-canvas.html") || entry.initiatorType !== "fetch" || entry.startTime < start)
              continue;
            render ??= entry.responseEnd - start;
            finish();
          }
        });
        changes.observe(frame.body, { childList: true, characterData: true, subtree: true });
        network.observe({ entryTypes: ["resource"] });
        editor.addEventListener("input", () => { start = performance.now(); }, { capture: true, once: true });
        const timer = setTimeout(() => {
          changes.disconnect();
          network.disconnect();
          reject(new Error("No visible edit and completed render were observed."));
        }, 4000);
      });
    });
    await field.press(String.fromCharCode(97 + i));
    results.push(await page.evaluate(() =>
      (window as Window & { canvasTypingSample: Promise<Timing> }).canvasTypingSample));
  }
  const longTasks = await page.evaluate(() => {
    const context = window as Window & { canvasTypingBlocks: number[]; canvasBlockObserver: PerformanceObserver };
    const pending = context.canvasBlockObserver.takeRecords().map((entry) => entry.duration);
    context.canvasBlockObserver.disconnect();
    return [...context.canvasTypingBlocks, ...pending];
  });
  const peak = {
    visible: Math.max(...results.map((x) => x.visible)),
    render: Math.max(...results.map((x) => x.render)),
    mainThread: Math.max(0, ...longTasks),
  };
  console.log(`300-page typing (12 input events): ${JSON.stringify({ peak, results })}`);
  if (process.env.STUDIORA_STRICT_PERF === "1") {
    expect(peak.visible, "input to visible edit").toBeLessThanOrEqual(50);
    expect(peak.render, "input to completed canvas response").toBeLessThanOrEqual(60);
    expect(peak.mainThread, "longest main-thread block during typing").toBeLessThanOrEqual(50);
  }
});

test("profiles navigation to the visible page in a 1000-page project", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Perf Canvas 1000");
  const fixture = await page.request.post("/__e2e__/large-canvas?fixture=perf-canvas-1000");
  expect(fixture.ok(), await fixture.text()).toBe(true);
  await page.reload();
  // Use browser time, not Playwright command polling from a second process.
  const ms = await page.evaluate(() => new Promise<number>((resolve, reject) => {
    function check() {
      const frame = document.querySelector("iframe.canvas") as HTMLIFrameElement | null;
      const heading = frame?.contentDocument?.getElementById("visible-home");
      if (heading?.getClientRects().length && heading.textContent === "Visible home heading") resolve(performance.now());
      else if (performance.now() > 5000) reject(new Error("The visible page did not render."));
      else requestAnimationFrame(check);
    }
    check();
  }));
  console.log(`1000 pages: ${Math.round(ms)} ms to a visible authored heading after navigation`);
  if (process.env.STUDIORA_STRICT_PERF === "1") expect(ms).toBeLessThanOrEqual(2000);
});
