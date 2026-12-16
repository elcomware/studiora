import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { clickRibbonCommand } from "./fixtures/ribbon";
import type { DNode, Doc } from "../src/studio/doc";

async function workspace(page: Page, name: string) {
  // Exercise the native editor UI in Chromium against the real Go bridge.
  // Actual native input and SIGTERM are a separate WebKitGTK fixture.
  await page.route("**/call/3966599026", (route) => route.fulfill({ json: { browser: false } }));
  await page.goto("/");
  await createProject(page, name);
  const dir = new URL(page.url()).searchParams.get("studio");
  expect(dir).toBeTruthy();
  const call = async (id: number, ...args: unknown[]) => {
    const response = await page.request.post(`/call/${id}`, { data: [dir, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const getDesign = async (): Promise<Doc> => (await call(1548551897)).design;
  const draftWith = async (value: string) => {
    const design = await getDesign();
    const find = (nodes: DNode[] | null | undefined): DNode | undefined => {
      for (const node of nodes ?? []) {
        if (node.type === "heading" && node.props?.text === "What we do") return node;
        const result = find(node.children);
        if (result) return result;
      }
    };
    const target = find(design.pages?.find(p => p.home)?.nodes);
    if (!target?.props) throw new Error("Missing the starter heading for recovery");
    target.props.text = value;
    return design;
  };
  const reload = async () => {
    const checked = page.waitForResponse(r => new URL(r.url()).pathname === "/call/1542301426");
    await page.reload();
    expect((await checked).ok()).toBe(true);
  };
  return { call, getDesign, draftWith, reload };
}

test("announces interrupted copies, dismisses without deletion, and saves only on explicit request", async ({ page }) => {
  const { call, getDesign, draftWith, reload } = await workspace(page, "Native Recovery Notice");
  const review = page.getByRole("button", { name: "Review recovery copy", exact: true });
  const dismiss = page.getByRole("button", { name: "Dismiss recovery notice", exact: true });
  const canvas = page.frameLocator("iframe.canvas");
  const saved = await getDesign();
  await call(2166232248, "An ordinary private draft", await draftWith("An ordinary draft is not an interruption"));
  await reload();
  await expect(review).toHaveCount(0);

  const first = await call(4107759572, "An interrupted native copy", await draftWith("A first interrupted draft"));
  await reload();
  await expect(review).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "What we do", exact: true })).toBeVisible();
  await dismiss.click();
  await expect(review).toHaveCount(0);
  await reload();
  await expect(review).toHaveCount(0);
  const versions = await call(712008845);
  expect(versions.some((item: { id: string }) => item.id === first.id)).toBe(true);

  const expected = "Art workshop notes recovered after shutdown";
  await call(4107759572, "Latest interrupted private copy", await draftWith(expected));
  await reload();
  await expect(review).toBeEnabled();
  await review.click();
  await expect(canvas.getByRole("heading", { name: expected, exact: true })).toBeVisible();
  await expect(page.getByText("Recovered draft. Save to apply.", { exact: true })).toBeVisible();
  expect(await getDesign()).toEqual(saved);
  await page.keyboard.press("Control+s");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await reload();
  await expect(review).toHaveCount(0);
  await expect(canvas.getByRole("heading", { name: expected, exact: true })).toBeVisible();
});

test("routes a recovery copy against a newer saved revision into review, not an overwrite", async ({ page }) => {
  const { call, getDesign, draftWith, reload } = await workspace(page, "Native Recovery Conflict");
  await call(4107759572, "Interrupted private copy", await draftWith("Interrupted, yet still recoverable"));
  await call(2022586983, await draftWith("Independently saved heading"));
  const saved = await getDesign();
  await reload();
  await expect(page.getByText("A recovery copy and a different saved version are available. Review both before choosing.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dismiss recovery notice", exact: true }).click();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "History", exact: true }).click();
  const version = page.getByRole("listitem").filter({ hasText: "Interrupted private copy" });
  await version.getByRole("button", { name: "Open draft", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Review conflicting edits" })).toBeVisible();
  expect(await getDesign()).toEqual(saved);
});

for (const failPrimary of [false, true]) {
  test(failPrimary ? "shutdown keeps a private copy after the quick primary save fails"
    : "shutdown advances a valid dirty draft before its scheduled autosave", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("studiora.prefs", JSON.stringify({ autosaveMs: 3000 })));
    const { call, getDesign } = await workspace(page, failPrimary ? "Shutdown Save Fallback" : "Shutdown First Save");
    const saved = await getDesign();
    const title = failPrimary ? "Exact latest text safe in private copy" : "Exact latest text saved on shutdown";
    let attempts = 0;
    if (failPrimary) await page.route("**/call/2022586983", route => {
      attempts++;
      return route.abort();
    });
    const heading = page.frameLocator("iframe.canvas").getByRole("heading", { name: "What we do", exact: true });
    await heading.click();
    await page.getByRole("complementary", { name: "Inspector" }).getByRole("textbox", { name: "Text", exact: true }).fill(title);
    expect(await getDesign()).toEqual(saved);

    const completed = page.waitForRequest(r => new URL(r.url()).pathname === "/call/253878456", { timeout: 2400 });
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent("studiora:e2e:native-event", {
        detail: { name: "studiora:shutdown-request", data: 88 },
      }));
    });
    expect((await completed).postDataJSON()).toEqual([88, true]);
    const after = await getDesign();
    const privateDraft = await call(1542301426);
    if (failPrimary) {
      expect(after).toEqual(saved);
      expect(attempts).toBeGreaterThanOrEqual(1);
      expect(privateDraft?.interrupted).toBe(true);
      const candidate = await call(2680212392, privateDraft.id);
      expect(JSON.stringify(candidate)).toContain(title);
    } else {
      expect(after.revision).toBe(saved.revision + 1);
      expect(JSON.stringify(after)).toContain(title);
      expect(privateDraft).toBeNull();
    }
  });
}

test("an editor-only text tray survives a normal save and remains absent from the canvas", async ({ page }) => {
  const { call, getDesign, reload } = await workspace(page, "Private Tray Save");
  const d = await getDesign();
  const heldText = "Private held body stays out of the visitor page";
  const pageID = d.pages!.find(p => p.home)!.id;
  const editorTray = [{ id: "held-intro", pageId: pageID, body: {
    type: "group", props: { sectionSlot: "body" },
    children: [{ type: "paragraph", props: { text: heldText } }],
  } }];
  const seed = await call(2022586983, { ...d, editorTray });
  expect(seed.saved).toBe(true);
  expect(seed.design.schema).toBe(2);
  await reload();
  const canvas = page.frameLocator("iframe.canvas");
  const liveHeading = canvas.getByRole("heading", { name: "What we do", exact: true });
  await expect(liveHeading).toBeVisible();
  await expect(canvas.getByText(heldText, { exact: true })).toHaveCount(0);
  await liveHeading.click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("Our revised public heading");
  await page.keyboard.press("Control+s");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  const saved = await getDesign();
  expect(saved.schema).toBe(2);
  expect(saved.editorTray).toEqual(editorTray);
  await reload();
  await expect(canvas.getByRole("heading", { name: "Our revised public heading", exact: true })).toBeVisible();
  await expect(canvas.getByText(heldText, { exact: true })).toHaveCount(0);
});

test("protects a page's private tray from being orphaned by deleting the page", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  const { call, getDesign, reload } = await workspace(page, "Private tray page ownership");
  const original = await getDesign();
  const about = original.pages!.find(item => item.title === "About")!;
  const editorTray = [{ id: "held-about", pageId: about.id, body: {
    type: "group", props: { sectionSlot: "body" },
    children: [{ type: "paragraph", props: { text: "Existing private About text" } }],
  } }];
  expect((await call(2022586983, { ...original, editorTray })).saved).toBe(true);
  await reload();
  const held = await getDesign();
  const outline = page.getByRole("complementary", { name: "Outline" });
  await outline.getByRole("button", { name: "About", exact: true }).click();
  await page.getByRole("tab", { name: "Pages", exact: true }).click();
  await clickRibbonCommand(page, "delete-page", "Pages");
  await expect(page.getByText("Restore this page’s private content from the Section Library before deleting the page.", { exact: true })).toBeVisible();
  expect(await getDesign()).toEqual(held);
  await expect(outline.getByRole("button", { name: "About", exact: true })).toBeVisible();
});
