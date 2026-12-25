import { expect, test, type Locator, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const webkit = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";

const saved = (page: Page) => expect(page.getByText("All changes saved", { exact: true })).toBeVisible();

// The first click selects, a click on the selected element writes. Real mouse
// input is needed: on Linux a host plane, not the page, receives it.
async function write(page: Page, words: Locator, text: string) {
  await words.scrollIntoViewIfNeeded();
  const box = (await words.boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  const editing = page.frameLocator("iframe.canvas").getByRole("textbox", { name: "Text" });
  await expect(editing).toBeFocused();
  await page.keyboard.press("Control+a");
  await page.keyboard.type(text);
  await expect(editing).toHaveText(text);
}

for (const [name, userAgent] of [["in Chromium", undefined], ["through the WebKit input plane", webkit]] as const) {
  test.describe(name, () => {
    if (userAgent) test.use({ userAgent });

    test("buttons, menus and the site title are written where they stand", async ({ page }) => {
      await page.goto("/");
      await createProject(page, `Written In Place ${name}`);
      const frame = page.frameLocator("iframe.canvas");
      const menu = frame.locator('[data-studiora-text^="menu:"]:visible').first();
      const button = frame.locator(".buttons a").first();
      const title = frame.locator('[data-studiora-text="site:title"]:visible').first();
      await expect(title).toBeVisible();

      await write(page, menu, "Start here");
      await page.keyboard.press("Enter");
      await expect(menu).toHaveText("Start here");
      await expect(menu).not.toHaveAttribute("contenteditable", "true");

      await write(page, title, "Harvest & Co");
      await page.keyboard.press("Enter");
      await write(page, button, "Ask us anything");
      await page.keyboard.press("Escape");
      await saved(page);
      await expect(page.getByRole("dialog")).toHaveCount(0);

      await page.reload();
      await expect(menu).toHaveText("Start here");
      await expect(title).toHaveText("Harvest & Co");
      await expect(button).toHaveText("Ask us anything");
    });

    test("words under a stretched link or heading can still be written", async ({ page }) => {
      await page.goto("/");
      await createProject(page, `Covered Words ${name}`);
      const frame = page.frameLocator("iframe.canvas");
      const paragraph = frame.getByText("Describe your main service.", { exact: true });
      await expect(paragraph).toBeVisible();
      await frame.locator("body").evaluate((body) => {
        const cover = body.ownerDocument.createElement("style");
        cover.textContent = 'h2[data-studiora]{position:relative;z-index:5}h2[data-studiora]::after{content:"";position:absolute;inset:-200px}';
        body.ownerDocument.head.append(cover);
      });
      const box = (await paragraph.boundingBox())!;
      await page.mouse.dblclick(box.x + 20, box.y + box.height / 2);
      await expect(frame.getByRole("textbox", { name: "Text" })).toHaveText("Describe your main service.");
    });
  });
}

test("Website settings opens at the site title, apart from the project name", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Private Project Name");
  await page.locator('[data-command="site-title"]').click();
  const dialog = page.getByRole("dialog", { name: "Website settings", exact: true });
  const field = dialog.getByRole("textbox", { name: "Site title", exact: true });
  await expect(field).toBeFocused();
  await field.fill("The Public Name");
  await saved(page);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.frameLocator("iframe.canvas").locator('[data-studiora-text="site:title"]:visible').first()).toHaveText("The Public Name");
});

test("a formatted text opens in the large editor from its own toolbar", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Long Text");
  const paragraph = page.frameLocator("iframe.canvas").getByText("Describe your main service.", { exact: true });
  await paragraph.dblclick();
  await page.keyboard.press("End");
  await page.keyboard.type(" And more");
  await page.locator(".canvas-writing").getByRole("button", { name: "Expand editor", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Write and format text" });
  await expect(dialog.getByRole("textbox", { name: "Text", exact: true })).toHaveText("Describe your main service. And more");
});
