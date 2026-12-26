import { expect, test, type Locator, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

const html = '<div><ol start="12" reversed type="I"><li><b>Alpha</b> <a href="https://example.com/about#detail">About &amp; more</a><ul><li>Nested list entry</li></ul></li><li>Beta native item</li></ol></div>';
const plain = "• Plain first\n  ◦ Plain nested\n• Plain final";
async function paste(page: Page, target: Locator, engine: string, rich: string, text: string) {
  await target.focus();
  if (engine === "chromium") {
    await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.evaluate(async ({ rich, text }) => {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([rich], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      })]);
    }, { rich, text });
    await target.press("Control+v");
  } else {
    await target.evaluate((el, { rich, text }) => {
      const payload = new DataTransfer();
      payload.setData("text/html", rich);
      payload.setData("text/plain", text);
      el.dispatchEvent(new ClipboardEvent("paste", { clipboardData: payload, bubbles: true, cancelable: true }));
    }, { rich, text });
  }
}

test("pastes an editable native list with one undo and a deliberate plain fallback", async ({ page, browser, browserName, baseURL }) => {
  await page.setViewportSize({ width: 1800, height: 950 });
  await page.goto("/");
  await createProject(page, "Paste native lists");
  const command = page.locator('[data-command="paste-list"]');
  const open = async () => {
    await page.getByRole("tab", { name: "Elements", exact: true }).click();
    await expect(command).toBeVisible();
    await command.press("Enter");
  };
  const dialog = page.getByRole("dialog", { name: "Paste list", exact: true });
  const input = dialog.getByLabel("Copied list", { exact: true });
  const insert = dialog.getByRole("button", { name: "Insert list", exact: true });
  const canvas = page.frameLocator("iframe.canvas");
  const root = canvas.locator("ol.list").filter({ hasText: "Beta native item" });
  await open();
  await expect(input).toBeFocused();
  await paste(page, input, browserName, '<p>Unsupported extra block</p><ul><li>Ignore this HTML format</li></ul>', plain);
  await expect(insert).toBeDisabled();
  await expect(dialog.getByText("This HTML layout is not supported.", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Use plain text", exact: true }).press("Enter");
  await expect(dialog.getByText("Plain nested", { exact: true })).toBeVisible();
  await insert.press("Enter");
  const plainRoot = canvas.locator("ul.list").filter({ hasText: "Plain final" });
  await expect(plainRoot.locator(":scope > li > ul > li")).toHaveText("Plain nested");
  const undo = page.getByRole("button", { name: "Undo", exact: true }).first();
  await undo.press("Enter");
  await expect(plainRoot).toHaveCount(0);
  await open();
  await paste(page, input, browserName, html, plain);
  await expect(dialog.getByText("Nested list entry", { exact: true })).toBeVisible();
  await insert.press("Enter");
  await expect(root).toHaveAttribute("start", "12");
  await expect(root).toHaveAttribute("reversed", "");
  await expect(root).toHaveCSS("list-style-type", "upper-roman");
  await expect(root.locator("li > ul > li")).toHaveText("Nested list entry");
  await expect(root.getByText("About & more")).toHaveAttribute("href", "https://example.com/about#detail");
  await undo.press("Enter");
  await expect(root).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).first().press("Enter");
  await expect(root).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(root).toHaveAttribute("reversed", "");
  const id = new URL(page.url()).searchParams.get("studio");
  const key = [..."studiora/internal/presentation/desktop.API.ExportAs"]
    .reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  expect((await (await page.request.post(`/call/${key}`, { data: [id, "html"] })).json()).artifacts).toHaveLength(1);
  const guest = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visit = await guest.newPage();
    await visit.goto("/__e2e__/paste-list/");
    const exported = visit.locator("ol.list").filter({ hasText: "Beta native item" });
    await expect(exported).toHaveAttribute("start", "12");
    await expect(exported.locator("li > ul > li")).toHaveText("Nested list entry");
    await expect(exported.getByText("About & more")).toHaveAttribute("href", "https://example.com/about#detail");
    await expect(exported.locator("strong")).toHaveText("Alpha");
  } finally { await guest.close(); }

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  await page.getByRole("tab", { name: "Éléments", exact: true }).click();
  await expect(command).toHaveAccessibleName("Coller une liste");
  await command.press("Enter");
  const fr = page.getByRole("dialog", { name: "Coller une liste", exact: true });
  let fetched = 0;
  await page.route("https://example.invalid/clipboard-resistant.png", route => { fetched++; return route.abort(); });
  await paste(page, fr.getByLabel("Liste copiée"), browserName,
    '<ul><li><img src="https://example.invalid/clipboard-resistant.png" alt="Do not load"></li></ul>', "No bullet here");
  await expect(fr.getByRole("button", { name: "Insérer la liste" })).toBeDisabled();
  await expect(fr.getByRole("status")).toHaveText("Cette structure HTML n’est pas prise en charge.");
  await fr.getByLabel("Liste copiée").press("Escape");
  await expect(fr).toHaveCount(0);
  await expect(root).toHaveCount(1);
  await expect(canvas.locator("html")).toHaveAttribute("lang", "en");
  expect(fetched).toBe(0);
});
