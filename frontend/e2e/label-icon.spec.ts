import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("authors an icon on an actual button and heading, then restores or removes it", async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 940 });
  await page.goto("/");
  await createProject(page, "Label icon proof");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const doc: Doc = (await call("LoadWorkspace")).design;
  const home = doc.pages!.find(p => p.home)!;
  home.nodes = [
    { type: "button", props: { text: "Read & apply", url: "/apply/" } },
    { type: "heading", props: { text: "A heading", level: "2" } },
  ];
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  const frame = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const entry = async (index: number) => {
    await page.locator(`[data-outline-path="page:${home.id}/${index}"]`).press("Enter");
    await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  };
  const selectStar = async () => {
    await inspector.getByText("Choose icon", { exact: true }).click({ timeout: 5000 });
    await inspector.getByRole("searchbox", { name: "Search icons" }).fill("star");
    await inspector.getByText("Star", { exact: true }).click();
  };
  await entry(0);
  await selectStar();
  const button = frame.getByRole("link", { name: "Read & apply", exact: true });
  await expect(button).toHaveCount(1);
  await expect(button.locator(".studiora-label-icon.is-start")).toHaveAttribute("aria-hidden", "true");
  await expect(button).toHaveAttribute("href", "/apply/");
  await inspector.getByRole("combobox", { name: "Icon position" }).selectOption("end");
  await expect(button.locator(".studiora-label-icon.is-end")).toHaveCount(1);
  await entry(1);
  await selectStar();
  const heading = frame.getByRole("heading", { name: "A heading", exact: true });
  await expect(heading.locator(".studiora-label-icon")).toHaveCount(1);
  await expect.poll(async () => (await call("LoadWorkspace")).design.pages.find((p: { id: string }) => p.id === home.id).nodes[1]?.props?.labelIcon).toBe("star");
  expect((await call("LoadWorkspace")).design.schema).toBe(27);
  await page.reload();
  await expect(heading.locator(".studiora-label-icon")).toHaveCount(1);
  await heading.dblclick();
  const writing = frame.getByRole("textbox", { name: "Text", exact: true });
  await writing.fill("Reword the heading");
  await writing.press("Escape");
  await expect(frame.getByRole("heading", { name: "Reword the heading", exact: true })
    .locator(".studiora-label-icon")).toHaveCount(1);
  await entry(0);
  await expect(inspector.getByRole("combobox", { name: "Icon position" })).toHaveValue("end");
  await inspector.getByRole("button", { name: "Remove icon", exact: true }).click();
  await expect(button.locator(".studiora-label-icon")).toHaveCount(0);
  await expect(button).toHaveCount(1);
  await expect(inspector.getByRole("combobox", { name: "Icon position" })).toHaveCount(0);
  await expect.poll(async () => (await call("LoadWorkspace")).design.pages.find((p: { id: string }) => p.id === home.id).nodes[0]?.props?.labelIconPosition).toBeUndefined();
  await selectStar();
  await inspector.getByRole("combobox", { name: "Icon position" }).selectOption("edge");
  await inspector.locator("#f-labelIconGap").fill("2");
  await inspector.locator("#f-labelIconGap").press("Tab");
  await expect(button.locator(".studiora-label-icon.is-edge")).toHaveCSS("margin-inline-start", /^(2|32)px$/);
  await expect(button).toHaveCSS("justify-content", "space-between");
});
