import { expect, test, type Request } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const canvasPost = (req: Request) =>
  req.method() === "POST" && new URL(req.url()).pathname.endsWith("/.studiora-canvas.html");

for (const size of [300, 1000]) {
  test(`the visible draft and distant links remain usable at ${size} pages`, async ({ page }) => {
    await page.goto("/");
    await createProject(page, `Large Canvas ${size}`);
    const response = await page.request.post(`/__e2e__/large-canvas?fixture=large-canvas-${size}`);
    expect(response.ok(), await response.text()).toBe(true);
    const fixture = await response.json();
    expect(fixture.documentBytes).toBeGreaterThan(size === 1000 ? 8 << 20 : 2_000_000);
    const first = page.waitForRequest(canvasPost, { timeout: 8000 });
    await page.reload();
    const raw = (await first).postDataBuffer()!;
    expect(raw.length, "the canvas must not receive the whole design").toBeLessThan(size === 300 ? 100_000 : 180_000);
    expect(raw.toString()).not.toContain("This belongs to another page.");

    const canvas = page.frameLocator("iframe.canvas");
    const heading = canvas.locator("#visible-home");
    await expect(heading).toHaveText("Visible home heading");
    await expect(canvas.locator(".site-tagline")).toHaveText("Tagline retained across canvas projection.");
    console.log(`canvas profile: ${size} pages, ${raw.length} bytes, ${Math.round(await page.evaluate(() => performance.now()))} ms to a visible heading after navigation`);
    await expect(canvas.getByRole("link", { name: "Link to distant section" }))
      .toHaveAttribute("href", `bulk-${size - 1}/#remote-section`);
    if (size === 300) {
      await heading.dblclick();
      await expect(heading).toHaveAttribute("contenteditable", "true");
      const edited = page.waitForRequest((req) => canvasPost(req) && !!req.postData()?.includes("Edited visible heading"), { timeout: 8000 });
      await heading.fill("Edited visible heading");
      await heading.press("Escape");
      const editBytes = (await edited).postDataBuffer()!.length;
      expect(editBytes).toBeLessThan(100_000);
      console.log(`300-page typed edit request: ${editBytes} bytes`);
      await expect(canvas.getByRole("heading", { name: "Edited visible heading", exact: true })).toBeVisible();
    } else {
      const rows = page.locator(".editor-outline-pages").getByRole("listitem");
      expect(await rows.count(), "only the visible outline window should have DOM rows").toBeLessThan(40);
      // The header and footer follow the pages; this checks the page rows.
      await page.getByRole("combobox", { name: "Filter by type" }).selectOption("page");
      const list = page.locator(".editor-outline-pages").getByRole("list");
      const current = list.getByRole("button", { name: "Home", exact: true });
      await current.focus();
      await current.press("End");
      const last = list.getByRole("button", { name: "bulk-999", exact: true });
      await expect(last).toBeFocused();
      await expect(last).toBeInViewport();
      await expect(last.locator("..")).toHaveAttribute("aria-posinset", "1000");
      await last.press("Enter");
      await expect(canvas.locator("#remote-section")).toHaveText(/This belongs to another page/);
    }
  });
}

test("a genuinely oversized page gets a clear preview error without discarding the draft", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Canvas Limit Feedback");
  await page.route("**/.studiora-canvas.html", (route) => {
    if (route.request().method() === "POST") return route.fulfill({ status: 413, body: "canvas draft too large" });
    return route.continue();
  });
  await page.reload();
  const status = page.getByText("This page and its shared layout are too large to preview. Your edits are still in the editor.");
  await expect(status).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Outline" })).toBeVisible();
  await page.unroute("**/.studiora-canvas.html");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.frameLocator("iframe.canvas").locator("h1[data-studiora]").first()).toBeVisible();
  await expect(status).toBeHidden();
});
