import { clickRibbonCommand } from "./fixtures/ribbon";
import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import type { Doc } from "../src/studio/doc";

test("builds three editable hero layouts from a blank project without replacing its content", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Hero patterns on blank", "blank");
  const frame = page.locator("iframe.canvas");
  const canvas = frame.contentFrame();
  await expect(canvas.getByText("Start building here.", { exact: true })).toBeVisible();
  await frame.evaluate((el: HTMLIFrameElement) => Object.assign(el, { beforePatterns: el.contentDocument }));
  const ribbon = page.getByRole("tablist", { name: "Ribbon" });
  await ribbon.getByRole("tab", { name: "Components", exact: true }).click();
  const open = page.locator('[data-command="hero-patterns"]');
  const patternPicker = page.getByRole("dialog", { name: "Hero patterns" });
  const choose = async (id: string) => {
    await open.click();
    await expect(patternPicker.getByRole("button", { name: "Close", exact: true })).toBeFocused();
    await patternPicker.locator(`[data-hero-pattern="${id}"]`).click();
    await expect(patternPicker).toBeHidden();
    await expect(page.getByText("All changes saved")).toBeVisible();
  };

  // Closing a pending import leaves the design untouched.
  let release!: () => void;
  let started!: () => void;
  const wait = new Promise<void>((resolve) => { release = resolve; });
  const firstUpload = new Promise<void>((resolve) => { started = resolve; });
  await page.route("**/call/119752117", async (route) => {
    started();
    await wait;
    await route.fulfill({ response: await route.fetch() });
  }, { times: 1 });
  await open.click();
  await patternPicker.locator('[data-hero-pattern="cinematic"]').click();
  try {
    await firstUpload;
    await expect(patternPicker.locator(".hero-pattern-picker").getByRole("status")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(patternPicker).toBeHidden();
  } finally {
    release();
  }
  await expect(canvas.getByRole("heading", { name: "Make space for what matters" })).toHaveCount(0);

  await choose("cinematic");
  const cinematic = canvas.locator('section[data-studiora="page:home/0"]');
  const heading = cinematic.getByRole("heading", { name: "Make space for what matters" });
  const video = cinematic.locator("video.studiora-background-video");
  await expect(heading).toBeVisible();
  await expect(video).toHaveCount(1);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThanOrEqual(1);
  const picture = cinematic.locator(".studiora-background-picture");
  const still = await picture.evaluate((el) => getComputedStyle(el).backgroundImage);
  expect(still).toContain("cinematic-still");
  await expect(page.locator(".inspector [data-inspector-tab=layout]")).toHaveAttribute("aria-selected", "true");
  // Select and edit the normal heading, not a pattern-specific form.
  await heading.click();
  const inspector = page.locator("aside.inspector");
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.locator("#f-text").fill("Architecture for people");
  await expect(cinematic.getByRole("heading", { name: "Architecture for people" })).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(video).toBeHidden();
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((el) => getComputedStyle(el).backgroundImage)).toBe(still);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  await choose("split");
  await page.locator(".device-tabs").getByRole("button", { name: "Mobile", exact: true }).click();
  const split = canvas.locator('section[data-studiora="page:home/0"]');
  await expect(split.getByRole("heading", { name: "A better way to begin" })).toBeVisible();
  await expect(split.locator(".columns")).toHaveCSS("flex-direction", "column");
  await expect.poll(() => split.locator("img").evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await choose("editorial");
  const editorial = canvas.getByRole("heading", { name: "An idea worth sharing" });
  await expect(editorial).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(editorial).toHaveCount(0);
  await expect(split.getByRole("heading", { name: "A better way to begin" })).toBeVisible();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(editorial).toBeVisible();
  await expect(canvas.getByText("Start building here.", { exact: true })).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  expect(await frame.evaluate((el: HTMLIFrameElement & { beforePatterns?: Document }) =>
    el.beforePatterns === el.contentDocument)).toBe(true);

  await page.reload();
  await expect(editorial).toBeVisible();
  await expect(canvas.getByRole("heading", { name: "Architecture for people" })).toBeVisible();
});

test("offers five complete one-click hero arrangements, with a real heading, copy and action", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Five editable hero patterns");
  const canvas = page.frameLocator("iframe.canvas");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "hero-patterns", "Sections");
  const picker = page.getByRole("dialog", { name: "Hero patterns" });
  await expect(picker.locator("[data-hero-pattern]")).toHaveCount(5);
  const expectHero = async (title: string) => {
    const hero = canvas.locator('section[data-studiora="page:home/0"]');
    await expect(hero.getByRole("heading", { name: title })).toBeVisible();
    await expect(hero.locator("p").last()).not.toBeEmpty();
    await expect(hero.getByRole("link", { name: "Explore" })).toHaveAttribute("href", /about/);
  };
  await picker.locator('[data-hero-pattern="centered"]').click();
  await expect(picker).toBeHidden();
  await expectHero("A place for better work");
  await clickRibbonCommand(page, "hero-patterns", "Sections");
  await picker.locator('[data-hero-pattern="statement"]').click();
  await expect(picker).toBeHidden();
  await expectHero("Start with a clear idea");
  await expect(page.getByText("All changes saved")).toBeVisible();
});

test("the editor preserves authored heights on empty sections, matching the actual static export", async ({ page, context }) => {
  await page.goto("/");
  await createProject(page, "Hero Parity");
  const project = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design }: { design: Doc } = await call("LoadWorkspace", project);
  const sizing = [
    ["parity-tall", { minHeight: "420px" }, 420],
    ["parity-short", { boxHeight: "18px" }, 18],
    ["parity-minimum", { minHeight: "22px" }, 22],
  ] as const;
  design.pages.find(node => node.id === "about")!.nodes = sizing.map(([anchor, height]) => ({
    type: "group", props: { ...height, tag: "section", layout: "constrained", anchor, margin: "0px", padding: "0px" },
  }));
  const saved = await call("SaveDesign", project, design);
  expect(saved.issues).toEqual([]);
  expect(saved.saved).toBe(true);
  await page.reload();
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas");
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await expect(page.getByRole("button", { name: "Add Add hero section", exact: true })).toHaveCount(0);
  await clickRibbonCommand(page, "hero-patterns", "Sections");
  await page.locator('[data-hero-pattern="statement"]').click();
  const assembled = 'section:has(h2:text-is("Start with a clear idea"))';
  await expect(canvas.locator(assembled)).toBeVisible();
  await expect(page.getByText("All changes saved")).toBeVisible();
  const result = await call("ExportAs", project, "html");
  expect(result.artifacts).toHaveLength(1);
  const visitor = await context.newPage();
  await visitor.setViewportSize({ width: 1280, height: 810 });
  await visitor.goto("/__e2e__/hero-parity/about/");
  const height = (element: Element) => element.getBoundingClientRect().height;
  const authoredHero = await canvas.locator(assembled).evaluate(height);
  const exportedHero = await visitor.locator(assembled).evaluate(height);
  expect(exportedHero).toBeGreaterThan(180);
  expect(authoredHero).toBeCloseTo(exportedHero, 1);
  for (const [anchor, , size] of sizing) {
    const tall = await visitor.locator(`#${anchor}`).evaluate(el => el.getBoundingClientRect().height);
    expect(tall, anchor).toBeCloseTo(size, 1);
    const authored = await canvas.locator(`#${anchor}`).evaluate(el => el.getBoundingClientRect().height);
    expect.soft(authored, anchor).toBeCloseTo(tall, 1);
  }
});

test("a cinematic Hero can take optional authored badge text and a distinct action without an early project write", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Cinematic badge and actions");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const picker = page.getByRole("dialog", { name: "Hero patterns", exact: true });
  const chooser = page.getByRole("dialog", { name: "Section library", exact: true });
  let saves = 0;
  let uploads = 0;
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (request.method() === "POST" && path.endsWith("/call/119752117")) uploads++;
    if (request.method() === "POST" && path.endsWith("/call/2022586983")) saves++;
  });
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "section-library", "Ready-made sections");
  await chooser.getByRole("button", { name: "Browse cinematic and other hero patterns", exact: true }).press("Enter");
  await picker.getByText("Badge and secondary action", { exact: true }).click();
  await picker.getByRole("textbox", { name: "Badge text", exact: true }).fill("OPEN STUDIO WEEK");
  const second = picker.getByRole("combobox", { name: "Secondary destination", exact: true });
  await expect(second.getByRole("option", { name: "About", exact: true })).toHaveCount(0);
  await second.selectOption("contact");
  await expect(canvas.getByText("OPEN STUDIO WEEK", { exact: true })).toHaveCount(0);
  expect({ uploads, saves }).toEqual({ uploads: 0, saves: 0 });

  await picker.getByRole("button", { name: /^Cinematic video/ }).press("Enter");
  await expect(picker).toBeHidden();
  const hero = canvas.locator('section[data-studiora="page:home/0"]');
  const badge = hero.getByText("OPEN STUDIO WEEK", { exact: true });
  await expect(hero.getByRole("heading", { name: "Make space for what matters" })).toBeVisible();
  await expect(badge).toHaveCount(1);
  await expect(hero.getByText("A new perspective", { exact: true })).toHaveCount(0);
  await expect(hero.getByRole("link", { name: "Explore", exact: true })).toHaveAttribute("href", /about/);
  await expect(hero.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute("href", /contact/);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect({ uploads, saves }).toEqual({ uploads: 2, saves: 1 });
  await badge.click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();
  await inspector.getByRole("textbox", { name: "Text", exact: true }).fill("OPEN PRINT SESSIONS");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(hero.getByText("OPEN PRINT SESSIONS", { exact: true })).toHaveCount(1);
  await expect(hero.getByRole("link", { name: "Contact", exact: true })).toHaveAttribute("href", /contact/);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const exports = page.getByRole("dialog", { name: "Export as…" });
  for (const [format, artifact] of [[/^WordPress/, /wordpress-content-.*\.zip/], [/^Static HTML/, /html-site-.*\.zip/]] as const) {
    await exports.getByRole("radio", { name: format }).check();
    await exports.getByRole("button", { name: "Export", exact: true }).click();
    await expect(exports.getByText(artifact)).toBeVisible();
  }
});

test("French Hero options fit and cancel by keyboard at laptop width", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Choix du bandeau");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  await page.setViewportSize({ width: 1024, height: 800 });
  const components = page.getByRole("tab", { name: "Composants", exact: true });
  await page.keyboard.press("Alt");
  await expect(components.locator("[data-ribbon-keytip]")).toHaveText("I");
  await page.keyboard.press("i");
  const command = page.locator('[data-command="hero-patterns"]');
  if (!await command.isVisible()) {
    const sections = page.getByRole("button", { name: "Sections prédéfinies", exact: true });
    if (!await sections.isVisible()) await page.getByRole("button", { name: "Autres groupes", exact: true }).press("Enter");
    await sections.press("Enter");
  }
  await command.press("Enter");
  const picker = page.getByRole("dialog", { name: "Compositions de bannière", exact: true });
  const controls = picker.getByRole("group", { name: "Badge et action secondaire", exact: true });
  await picker.getByText("Badge et action secondaire", { exact: true }).press("Enter");
  await expect(controls.getByRole("textbox", { name: "Texte du badge" })).toBeVisible();
  await controls.getByRole("textbox", { name: "Texte du badge" }).fill("Portes ouvertes");
  const options = controls.getByRole("combobox", { name: "Destination secondaire" });
  await expect(options.getByRole("option", { name: "Aucune action secondaire" })).toHaveCount(1);
  await options.selectOption("contact");
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(page.frameLocator("iframe.canvas").getByText("Portes ouvertes", { exact: true })).toHaveCount(0);
});

test("an unavailable bundled hero clip does not leave a half-imported poster", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Cinematic preparation safety", "blank");
  const project = new URL(page.url()).searchParams.get("studio");
  expect(project).toBeTruthy();
  const assets = async () => {
    const r = await page.request.post("/call/1212337977", { data: [project] });
    expect(r.ok()).toBe(true);
    return (await r.json()) ?? [];
  };
  const before = await assets();
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await clickRibbonCommand(page, "hero-patterns", "Sections");
  const picker = page.getByRole("dialog", { name: "Hero patterns" });
  const cinematic = picker.locator('[data-hero-pattern="cinematic"]');
  await page.route("**/cinematic-motion-*.webm", r => r.fulfill({ status: 404, body: "" }), { times: 1 });
  await cinematic.click();
  await expect(picker.getByRole("alert")).toHaveText(/No section was added/);
  const canvas = page.frameLocator("iframe.canvas");
  await expect(canvas.getByRole("heading", { name: "Make space for what matters" })).toHaveCount(0);
  expect(await assets()).toEqual(before);

  await cinematic.click();
  await expect(picker).toBeHidden();
  await expect(canvas.getByRole("heading", { name: "Make space for what matters" })).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  const names = (await assets()).map((asset: { name: string }) => asset.name).sort();
  expect(names).toEqual([...before.map((asset: { name: string }) => asset.name),
    "studiora-hero-cinematic-motion.webm", "studiora-hero-cinematic-still.webp"].sort());
});
