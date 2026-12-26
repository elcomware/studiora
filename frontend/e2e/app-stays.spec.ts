import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const canvas = (page: Page) => page.frameLocator("iframe.canvas");
const heading = (page: Page, name: string) => canvas(page).getByRole("heading", { name, exact: true });

test("the canvas comes back when a link takes its place, with the words being written", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Followed Link");
  await heading(page, "What we do").click();
  await heading(page, "What we do").dblclick();
  await expect(canvas(page).getByRole("textbox", { name: "Text" })).toBeFocused();
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Written before the link");
  // WebKit follows a link here without any event the editor could stop. Hold
  // the page's style sheet: until then the frame belongs to neither page.
  await page.route("**/preview/*/studiora.css", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  const left = page.waitForRequest("**/preview/*/index.html");
  await page.locator("iframe.canvas").evaluate((frame: HTMLIFrameElement) => { frame.contentWindow!.location.href = new URL("index.html", frame.src).href; });
  await left;
  // Work goes on around the canvas in the meantime.
  await page.getByRole("button", { name: "Mobile", exact: true }).click();
  await page.getByRole("button", { name: "Desktop", exact: true }).click();
  await expect(heading(page, "Written before the link")).toBeVisible();
  await expect.poll(() => page.locator("iframe.canvas").evaluate((frame: HTMLIFrameElement) => frame.contentDocument!.URL))
    .toContain(".studiora-canvas.html");
  await heading(page, "Written before the link").click();
  await expect(page.getByRole("textbox", { name: "Text", exact: true })).toHaveText("Written before the link");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
});

test("a screen that fails says so, keeps unsaved work and opens again", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("studiora.prefs", JSON.stringify({ autosaveMs: 60000 })));
  await page.goto("/");
  await createProject(page, "Failed Screen");
  await heading(page, "What we do").click();
  await page.getByRole("textbox", { name: "Text", exact: true }).fill("Not saved yet");
  await expect(heading(page, "Not saved yet")).toBeVisible();
  // A part of the app that cannot load fails while the screen is drawn.
  await page.route("**/ExpandedTextWriter*.js", (route) => route.abort());
  await page.getByRole("button", { name: "Expand editor", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Something went wrong on this screen" })).toBeVisible();
  await expect(page.getByText(/^Your work is safe\./)).toBeVisible();
  await page.unroute("**/ExpandedTextWriter*.js");
  await page.getByRole("button", { name: "Open again", exact: true }).click();
  await expect(heading(page, "What we do")).toBeVisible();
  await page.getByRole("button", { name: "Review recovery copy", exact: true }).click();
  await expect(page.getByText("Not saved yet").first()).toBeVisible();
});

test("a link or a file dropped on the window does not replace the app", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "New project" }).first()).toBeVisible();
  const refused = await page.evaluate(() => {
    const drop = (type: string) => {
      const data = new DataTransfer();
      data.items.add(new File(["x"], "photo.png", { type: "image/png" }));
      return !document.body.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
    };
    const link = document.body.appendChild(Object.assign(document.createElement("a"), { href: "https://example.com/" }));
    return [drop("dragover"), drop("drop"), !link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))];
  });
  expect(refused).toEqual([true, true, true]);
});
