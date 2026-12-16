import { expect, test, type Page } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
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
