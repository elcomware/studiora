import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const fixture = (name: string) => readFileSync(new URL("./fixtures/phosphor-pack/" + name, import.meta.url));
const notice = Buffer.concat([
  Buffer.from("<!-- Phosphor Icons Core 2.1.1 (regular): https://github.com/phosphor-icons/core\n"),
  fixture("LICENSE"),
  Buffer.from("\n-->\n"),
]);

test("retains a pinned third-party SVG pack and its notice through offline editing and exports", async ({ page, baseURL }) => {
  await page.route("**/*", route => new URL(route.request().url()).origin === new URL(baseURL!).origin
    ? route.continue()
    : route.abort());
  await page.goto("/");
  await createProject(page, "Phosphor pack proof");
  const canvas = page.frameLocator("iframe.canvas");
  const inspector = page.locator("aside.inspector");
  const library = page.getByRole("dialog", { name: "Icon library" });
  const browse = async () => {
    await inspector.getByText("Choose icon", { exact: true }).click();
    await inspector.getByRole("button", { name: "Browse icon library" }).click();
  };
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="insert-icon"]').click();
  await browse();
  await library.locator('input[type="file"]').setInputFiles(["anchor", "compass"].map(name => ({
    name: "phosphor-regular-" + name + ".svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.concat([notice, fixture(name + ".svg")]),
  })));
  await expect(library.getByLabel("Category")).toHaveValue("imported");
  const search = library.getByRole("searchbox", { name: "Search icons" });
  await search.fill("phosphor");
  await expect(library.getByRole("radio")).toHaveCount(2);
  await search.fill("compass");
  await expect(library.getByRole("radio")).toHaveCount(1);
  await search.fill("phosphor regular anchor");
  await library.getByText("phosphor regular anchor", { exact: true }).click();

  const image = canvas.locator('.icon img[src*="icon-phosphor-regular-anchor.svg"]');
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await image.click();
  await browse();
  await library.getByLabel("Category").selectOption("imported");
  await search.fill("phosphor");
  await expect(library.getByRole("radio")).toHaveCount(2);
  await expect(library.getByRole("radio", { name: "phosphor regular anchor" })).toBeChecked();
  await library.getByRole("button", { name: "Close", exact: true }).click();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const dialog = page.getByRole("dialog", { name: "Export as…" });
  for (const [target, kind] of [[/^Static HTML/, "html-site"], [/^WordPress/, "wordpress-theme"]] as const) {
    await dialog.getByRole("radio", { name: target }).check();
    await dialog.getByRole("button", { name: "Export", exact: true }).click();
    await expect(dialog.locator("code", { hasText: "phosphor-pack-proof-" + kind + "-0.1.0.zip" })).toBeVisible();
  }
});
