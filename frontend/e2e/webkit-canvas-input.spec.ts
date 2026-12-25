import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

// Exercise the host input plane without asking an ordinary Chromium iframe
// to emulate WebKit's sandbox event suppression.
test.use({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15" });

test("a scriptless WebKit canvas offers selection, context and text editing", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "WebKit Canvas Input");
  const frame = page.frameLocator("iframe.canvas");
  const heading = frame.getByRole("heading", { name: "What we do", exact: true });
  await expect(heading).toBeVisible();
  await expect(page.locator("iframe.canvas")).toHaveAttribute("sandbox", "allow-same-origin");
  const box = (await heading.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole("textbox", { name: "Text", exact: true })).toHaveText("What we do");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: "right" });
  await expect(page.getByRole("menu", { name: "Element actions" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const text = frame.getByRole("textbox", { name: "Text" });
  await expect(text).toBeFocused();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Saved from the page itself");
  await page.locator(".canvas-writing").getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(frame.getByRole("heading", { name: "Saved from the page itself", exact: true })).toBeVisible();
});
