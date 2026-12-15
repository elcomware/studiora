import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("caption is separate from alt text and survives reopening without reloading the canvas on edit", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Image Caption");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  const dialog = page.getByRole("dialog", { name: "Images and videos" });
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=", "base64");
  await dialog.getByLabel("Image or video files").setInputFiles({ name: "Harbour.png", mimeType: "image/png", buffer: png });
  await dialog.getByRole("button", { name: "Insert harbour.png" }).click();

  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("Two boats");
  const caption = inspector.getByRole("textbox", { name: "Caption", exact: true });
  const shell = page.locator("iframe.canvas");
  const canvas = shell.contentFrame();
  await shell.evaluate((frame: HTMLIFrameElement) => Object.assign(frame, { beforeCaption: frame.contentDocument }));
  const figure = canvas.locator("figure").filter({ has: canvas.getByRole("img", { name: "Two boats" }) });
  await caption.fill("Harbour <at sunrise>");
  await expect(figure.locator("figcaption")).toHaveText("Harbour <at sunrise>");
  await expect(figure.getByRole("img", { name: "Two boats" })).toHaveJSProperty("naturalWidth", 2);
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await shell.evaluate((frame: HTMLIFrameElement & { beforeCaption?: Document }) =>
    frame.beforeCaption === frame.contentDocument,
  )).toBe(true);

  await page.reload();
  await expect(figure.locator("figcaption")).toHaveText("Harbour <at sunrise>");
  await figure.locator("figcaption").click();
  await expect(caption).toHaveValue("Harbour <at sunrise>");
  await inspector.getByRole("button", { name: "View source" }).click();
  await expect(page.getByRole("textbox", { name: "Element HTML" })).toHaveValue(/<figcaption>Harbour &lt;at sunrise&gt;<\/figcaption>/);
  await page.keyboard.press("Escape");
  await caption.fill("");
  await expect(figure).toHaveCount(0);
  await expect(canvas.getByRole("img", { name: "Two boats" })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(figure.locator("figcaption")).toHaveText("Harbour <at sunrise>");
});
