import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

test("one page holds, shows and exports its words in two languages", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Two Languages");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: [project, ...args] });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const workspace = await call("LoadWorkspace");
  const doc = workspace.design;
  const home = doc.pages.find((item: { home?: boolean }) => item.home);
  home.nodes = [{ type: "heading", props: { text: "Fresh bread every day" } }, { type: "paragraph", props: { text: "Come and taste it." } }];
  expect((await call("SaveDesign", doc)).saved).toBe(true);
  await page.reload();

  // A language on the same page needs only its code.
  await page.getByRole("tablist", { name: "Ribbon" }).getByRole("tab", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Add page" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /language/i }).first().click();
  const settings = page.getByRole("dialog", { name: "Website settings" });
  await settings.getByLabel("Language tag").fill("fr");
  await expect(settings.getByLabel("Visitor-facing language name")).toHaveValue("Français");
  await expect(settings.getByLabel("Where its words are", { exact: true })).toHaveValue("page");
  await settings.getByRole("button", { name: "Add language", exact: true }).click();
  await expect(settings.getByLabel("Where its words are", { exact: true })).toBeDisabled();
  await settings.getByRole("button", { name: "Close", exact: true }).click();

  const bar = page.getByRole("group", { name: "Page language" });
  const canvas = page.frameLocator("iframe").first();
  const heading = canvas.locator(`[data-studiora="page:${home.id}/0"]`);
  await bar.getByRole("button", { name: /^Français/ }).click();
  await expect(heading).toHaveAttribute("data-studiora-word", "missing");
  await expect(canvas.locator("html")).toHaveAttribute("lang", "fr");

  // Writing on the page writes French, and leaves the English words alone.
  await heading.click();
  await heading.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Du pain frais chaque jour");
  await page.keyboard.press("Escape");
  await expect(heading).toHaveText("Du pain frais chaque jour");
  await expect(heading).not.toHaveAttribute("data-studiora-word", /./);
  await bar.getByRole("button", { name: "English", exact: true }).click();
  await expect(heading).toHaveText("Fresh bread every day");

  // The inspector holds both. A changed original asks for another look.
  await heading.click();
  const inspector = page.locator("#studio-inspector");
  const french = inspector.getByRole("group", { name: "Français" });
  await expect(french.getByRole("textbox")).toHaveText("Du pain frais chaque jour");
  await expect(french.getByText("Ready")).toBeVisible();
  await inspector.locator("#f-text").fill("Fresh bread every morning");
  await expect(french.getByText("Check again")).toBeVisible();
  await french.getByRole("button", { name: "It is still right" }).click();
  await expect(french.getByText("Ready")).toBeVisible();

  // The next text to translate, written in the inspector, shows on the page.
  await bar.getByRole("button", { name: /^Français/ }).click();
  await canvas.locator(`[data-studiora="page:${home.id}/1"]`).click();
  await french.getByRole("textbox").fill("Venez le goûter.");
  await expect(canvas.locator(`[data-studiora="page:${home.id}/1"]`)).toHaveText("Venez le goûter.");
  const left = page.locator(".language-todo");
  await expect(left).toContainText("to translate");
  await page.getByRole("button", { name: "Next text to translate" }).click();
  await expect(page.locator(".studio [role=dialog], #studio-inspector .language-words").first()).toBeVisible();

  // A language being prepared stays out of exports until it is switched on.
  if (await page.getByRole("dialog").count()) await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).click();
  await expect.poll(async () => (await call("LoadWorkspace")).design.site?.locales).toEqual([{ tag: "fr", label: "Français", direction: "ltr", onPage: true, hidden: true }]);
  await page.getByRole("switch", { name: "Visitors see it" }).check();
  await expect.poll(async () => (await call("LoadWorkspace")).design.site?.locales?.[0].hidden).toBeUndefined();
  const saved = (await call("LoadWorkspace")).design;
  expect(saved.schema).toBe(29);
  expect(saved.pages).toHaveLength(doc.pages.length);
  const written = saved.pages.find((item: { id: string }) => item.id === home.id).nodes;
  expect(written[0]).toMatchObject({ props: { text: "Fresh bread every morning" }, translations: { fr: { words: { text: "Du pain frais chaque jour" } } } });
  const preview = await page.request.get(`/preview/${workspace.manifest.id}/${home.slug}-fr/index.html`);
  expect(await preview.text()).toContain("Du pain frais chaque jour");
});
