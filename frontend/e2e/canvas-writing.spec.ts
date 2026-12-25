import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("writes on the canvas, then undoes the completed edit as one action", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Canvas Writing");
  const frame = page.locator("iframe.canvas").contentFrame();
  const heading = frame.locator("h1[data-studiora]").first();
  await expect(heading).toBeVisible();
  const previous = await heading.innerText();
  await heading.click();
  await expect(heading).not.toHaveAttribute("contenteditable", "true");
  await heading.dblclick();
  await expect(heading).toHaveAttribute("contenteditable", "true");
  await heading.fill("Écrire dans la page");
  await expect(heading).toHaveText("Écrire dans la page");
  await heading.press("Escape");
  await expect(heading).not.toHaveAttribute("contenteditable", "true");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(heading).toHaveText("Écrire dans la page");
  await heading.dblclick();
  await heading.fill("Undo this whole edit");
  await heading.press("Escape");
  await expect(heading).toHaveText("Undo this whole edit");
  await page.keyboard.press("Control+z");
  await expect(heading).toHaveText("Écrire dans la page");
  expect(previous).not.toBe("Écrire dans la page");
});

test("opens a larger paragraph editor and applies or discards a formatted draft", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 680 });
  await page.goto("/");
  await createProject(page, "Expanded Writing");
  const frame = page.locator("iframe.canvas").contentFrame();
  const paragraph = frame.locator("p[data-studiora]").filter({ hasText: /Describe your main service|A paragraph worth keeping/ });
  await paragraph.click();
  const launch = page.getByRole("button", { name: "Expand editor", exact: true });
  await launch.click();
  const dialog = page.getByRole("dialog", { name: "Write and format text" });
  const writing = dialog.getByRole("textbox", { name: "Text", exact: true });
  const surface = await dialog.boundingBox();
  const area = await writing.boundingBox();
  const apply = await dialog.getByRole("button", { name: "Apply text" }).boundingBox();
  expect(surface).not.toBeNull();
  expect(area).not.toBeNull();
  expect(apply).not.toBeNull();
  expect(surface!.width).toBeLessThanOrEqual(700);
  expect(surface!.height).toBeLessThan(470);
  expect(area!.width / surface!.width).toBeGreaterThan(0.87);
  expect(apply!.y + apply!.height).toBeLessThan(680);
  const bold = dialog.getByRole("button", { name: "Bold", exact: true });
  await bold.hover();
  const tip = dialog.getByRole("tooltip");
  await expect(tip).toHaveText("Bold");
  // A pointer-only tip is itself hoverable, but disappears after exiting both.
  await tip.hover();
  await page.waitForTimeout(230);
  await expect(tip).toBeVisible();
  await writing.hover();
  await expect(tip).toHaveCount(0);
  await bold.hover();
  await expect(tip).toHaveText("Bold");
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Tab");
  await bold.focus();
  await expect(tip).toBeVisible();
  await expect(bold).toBeFocused();
  await bold.hover();
  await writing.hover();
  await page.waitForTimeout(230);
  await expect(bold).toBeFocused();
  await expect(tip).toHaveText("Bold", { timeout: 250 });
  await page.keyboard.press("Escape");
  await expect(tip).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await expect(bold).toBeFocused();
  // A fresh focus can restore help; leaving that focus without hover ends it.
  await writing.focus();
  await bold.focus();
  await expect(tip).toBeVisible();
  await writing.focus();
  await expect(tip).toHaveCount(0);
  await bold.hover();
  await expect(tip).toHaveText("Bold");
  await bold.focus();
  await page.keyboard.press("Tab");
  await expect(dialog.getByRole("button", { name: "Italic", exact: true })).toBeFocused();
  await expect(tip).toHaveText("Italic");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await writing.fill("A paragraph worth keeping.");
  await writing.press("Control+a");
  await dialog.getByRole("button", { name: "Bold", exact: true }).click();
  await dialog.getByRole("button", { name: "Apply text" }).click();
  await expect(paragraph.locator("strong")).toHaveText("A paragraph worth keeping.");
  await launch.click();
  await writing.fill("This draft is discarded");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(paragraph).toHaveText("A paragraph worth keeping.");
});

test("keeps the mobile canvas, caret and local undo while a render arrives", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Caret Rendering");
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  const iframe = page.locator("iframe.canvas");
  const heading = iframe.contentFrame().locator("h2[data-studiora]").filter({ hasText: /What we do|Écrivons ici/ }).first();
  await heading.click();
  await iframe.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { writingDocument: frame.contentDocument }));
  let sent = false;
  let unhold!: () => void;
  const held = new Promise<void>(resolve => { unhold = resolve; });
  await page.route("**/.studiora-canvas.html", async route => {
    if (route.request().method() !== "POST" || sent) return route.fallback();
    sent = true;
    const response = await route.fetch();
    await held;
    await route.fulfill({ response });
  });
  try {
    const inspector = page.getByRole("complementary", { name: "Inspector" });
    await inspector.getByRole("tab", { name: "Layout" }).click();
    await inspector.locator("#st-boxWidth").fill("220px");
    await expect.poll(() => sent).toBe(true);
    await inspector.getByRole("tab", { name: "Content" }).click();
    await inspector.getByRole("button", { name: "Edit on canvas" }).click();
    const editing = iframe.contentFrame().getByRole("textbox", { name: "Text" });
    await expect(editing).toBeFocused();
    await editing.fill("Écrivons ici");
    await editing.press("End");
    unhold();
    // Proof the held response actually reconciled while the draft was open.
    await expect.poll(() => iframe.contentFrame().locator("style[data-canvas-style]").textContent()).toContain("220px");
    await expect(editing).toHaveText("Écrivons ici");
    expect(await editing.evaluate(el => el.ownerDocument.getSelection()?.anchorOffset)).toBe(12);
    await editing.press("Space");
    await editing.press("x");
    await editing.press("Control+z");
    await expect(editing).not.toContainText("x");
    await editing.press("Control+a");
    await page.getByRole("button", { name: "Link", exact: true }).click();
    await page.getByRole("textbox", { name: "Link address", exact: true }).fill("/about/");
    await page.locator(".canvas-writing").getByRole("button", { name: "Apply", exact: true }).click();
    await expect(editing.locator("a")).toHaveAttribute("href", "/about/");
    await page.locator(".canvas-writing").getByRole("button", { name: "Done", exact: true }).click();
    await expect(heading.locator("a")).toHaveAttribute("href", "/about/");
    expect(await iframe.evaluate((frame: HTMLIFrameElement & { writingDocument?: Document }) =>
      frame.writingDocument === frame.contentDocument,
    )).toBe(true);
  } finally { unhold(); }
});

test("keeps an unfinished heading recoverable and treats pasted markup as text", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Writing Recovery");
  const iframe = page.locator("iframe.canvas").contentFrame();
  const heading = iframe.locator("h1[data-studiora]").first();
  const original = await heading.innerText();
  await heading.dblclick();
  await heading.fill("");
  await heading.press("Escape");
  await expect(page.getByRole("alert")).toHaveText("Enter a heading before finishing.");
  await expect(heading).toBeFocused();
  await page.locator(".canvas-writing").getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(heading).toHaveText(original);
  await heading.press("F2");
  await expect(heading).toHaveAttribute("contenteditable", "true");
  await heading.press("Control+a");
  await heading.evaluate(el => {
    const win = el.ownerDocument.defaultView!;
    const data = new DataTransfer();
    data.setData("text/plain", "Un titre & des mots");
    data.setData("text/html", "<b>Un titre &amp; des mots</b>");
    el.dispatchEvent(new win.ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
  });
  await expect(heading).toHaveText("Un titre & des mots");
  await expect(heading.locator("b, strong")).toHaveCount(0);
  await iframe.getByText("Describe your main service.", { exact: true }).click();
  await expect(heading).not.toHaveAttribute("contenteditable", "true");
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(heading).toHaveText("Un titre & des mots");
});

test("loads only the expanded writer on demand and can cancel a pending load", async ({ page }) => {
  let requested = false;
  let release!: () => void;
  const delayed = new Promise<void>(resolve => { release = resolve; });
  await page.route("**/assets/ExpandedTextWriter-*.js", async route => {
    requested = true;
    await delayed;
    await route.continue();
  });
  try {
    await page.goto("/");
    await createProject(page, "Deferred Expanded Writer");
    const frame = page.frameLocator("iframe.canvas");
    const paragraph = frame.locator("p[data-studiora]").filter({ hasText: /Describe your main service|Preserved content/ });
    await expect(paragraph).toBeVisible();
    expect(requested).toBe(false);
    await paragraph.click();
    const trigger = page.getByRole("button", { name: "Expand editor", exact: true });
    await trigger.click();
    await expect.poll(() => requested, {timeout: 4000}).toBe(true);
    const dialog = page.getByRole("dialog", { name: "Write and format text" });
    await expect(dialog.getByRole("status")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(paragraph).toHaveText("Describe your main service.");
    release();
    await trigger.click();
    const text = dialog.getByRole("textbox", { name: "Text", exact: true });
    await expect(text).toBeFocused();
    await text.fill("Preserved content");
    await dialog.getByRole("button", { name: "Apply text", exact: true }).click();
    await expect(paragraph).toHaveText("Preserved content");
    await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  } finally { release(); }
});

test("stages a precise selected-word colour in the expanded writer until Apply", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Writer custom ink");
  const project = new URL(page.url()).searchParams.get("studio");
  async function read() {
    const response = await page.request.post("/call/1548551897", { data: [project] });
    return (await response.json()).design;
  }
  const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true });
  await heading.click();
  const before = await read();
  const dialog = page.getByRole("dialog", { name: "Write and format text" });
  const writer = dialog.getByRole("textbox", { name: "Text", exact: true });
  const open = page.getByRole("button", { name: "Expand editor", exact: true });
  async function choose(hex: string) {
    await open.click();
    await expect(writer).toBeFocused();
    await writer.press("Home");
    for (let i = 0; i < 4; i++) await writer.press("Shift+ArrowRight");
    await dialog.getByRole("button", { name: "Colour of the selected words", exact: true }).click({ timeout: 5000 });
    const palette = dialog.getByRole("group", { name: "Colour of the selected words" });
    await palette.getByRole("button", { name: /^Custom colour:/ }).click();
    await palette.getByRole("textbox", { name: "Hex code", exact: true }).fill(hex);
    await palette.getByRole("button", { name: "Apply colour", exact: true }).press("Enter");
    await expect(writer.locator("span[data-color]")).toHaveText("What");
    await expect(heading.locator(".has-inline-color")).toHaveCount(0);
    expect(await read()).toEqual(before);
  }
  await choose("#79351b");
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await read()).toEqual(before);
  await choose("#285179");
  await dialog.getByRole("button", { name: "Apply text", exact: true }).click();
  const selected = heading.locator(".has-inline-color");
  await expect(selected).toHaveText("What");
  await expect(selected).toHaveCSS("color", "rgb(40, 81, 121)");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(selected).toHaveCount(0);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(selected).toHaveCSS("color", "rgb(40, 81, 121)");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(selected).toHaveText("What");
  await expect(selected).toHaveCSS("color", "rgb(40, 81, 121)");
  const after = await read();
  expect(after.tokens.colors.map((c: { value: string }) => c.value)).not.toContain("#79351b");
});

test("the Editor tab formats the words selected on the page", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Page Formatting");
  const heading = page.locator("iframe.canvas").contentFrame().locator("h1[data-studiora]").first();
  const selectWords = (from: number, to: number) => heading.evaluate((el, [start, end]) => {
    const words = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = el.ownerDocument.createRange();
    let seen = 0;
    for (let node = words.nextNode(); node; node = words.nextNode()) {
      const size = node.nodeValue!.length;
      if (start >= seen && start < seen + size) range.setStart(node, start - seen);
      if (end > seen && end <= seen + size) range.setEnd(node, end - seen);
      seen += size;
    }
    el.ownerDocument.getSelection()!.removeAllRanges();
    el.ownerDocument.getSelection()!.addRange(range);
  }, [from, to]);

  await heading.click();
  await heading.dblclick();
  await heading.fill("Plain words here");
  await selectWords(6, 11);
  await page.getByRole("tab", { name: "Editor", exact: true }).click();
  await expect(heading).toHaveAttribute("contenteditable", "true");
  await page.locator('.ribbon [data-command="italic"]').click();
  await expect(heading.locator("em, i")).toHaveText("words");

  // Another font and weight for the same words, from the page's own tools.
  await selectWords(6, 11);
  await page.locator(".canvas-writing").getByRole("button", { name: "Font of words" }).click();
  const form = page.getByRole("group", { name: "Font of the selected words" });
  await form.getByLabel("Font", { exact: true }).selectOption({ index: 1 });
  await form.getByLabel("Weight", { exact: true }).selectOption("300");
  await form.getByRole("button", { name: "Apply", exact: true }).click();
  await selectWords(0, 5);
  await page.locator(".canvas-writing").getByRole("button", { name: "Colour of the selected words" }).click();
  await page.locator(".canvas-writing .swatch-btn").first().click();
  await heading.press("Escape");
  await expect(heading).not.toHaveAttribute("contenteditable", "true");
  const styled = heading.locator('span[class*="-font-family"]');
  await expect(styled).toHaveText("words");
  await expect(styled).toHaveCSS("font-weight", "300");
  await expect(heading.locator(".has-inline-color")).toHaveText("Plain");

  // Writing again on the page keeps what the words already carry.
  await heading.dblclick();
  await selectWords(12, 16);
  await page.locator('.ribbon [data-command="bold"]').click();
  await heading.press("Escape");
  // The heading is bold already, so Bold makes the words regular.
  await expect(heading.getByText("here", { exact: true })).toHaveCSS("font-weight", "400");
  await expect(styled).toHaveText("words");
  await expect(heading.locator(".has-inline-color")).toHaveText("Plain");
  await expect(page.getByText("All changes saved")).toBeVisible();

  // A command that is not about words closes the writing first.
  await heading.dblclick();
  await expect(heading).toHaveAttribute("contenteditable", "true");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('.ribbon [data-command]:not([disabled])').first().click();
  await expect(heading).not.toHaveAttribute("contenteditable", "true");
});

test("keeps a line break typed in the inspector, with Enter or Shift+Enter", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Line breaks");
  const canvas = page.frameLocator("iframe.canvas");
  await canvas.getByText("Describe your main service.", { exact: true }).click();
  const field = page.getByRole("complementary", { name: "Inspector" }).getByRole("textbox", { name: "Text", exact: true });
  for (const key of ["Shift+Enter", "Enter"]) {
    await field.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("12 Example Street");
    await page.keyboard.press(key);
    await page.keyboard.type(`London ${key}`);
    await expect(canvas.locator("p", { hasText: `London ${key}` }).locator("br")).toHaveCount(1);
  }
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
});
