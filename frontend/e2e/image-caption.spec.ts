import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";
import { useDiningRoom } from "./fixtures/dining-room";

test.beforeEach(({ page }) => withTools(page));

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

test("shortens an About portrait without covering its caption or following content", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "Portrait height demo", "restaurant");
  await useDiningRoom(page);
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
  const iframe = page.locator("iframe.canvas");
  const frame = iframe.contentFrame();
  await expect(frame.getByRole("heading", { name: "About", exact: true })).toBeVisible();
  await frame.getByText(/^Juniper Table is a neighbourhood dining room/).click();
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  const dialog = page.getByRole("dialog", { name: "Images and videos" });
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 280;
    canvas.height = 420;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#764e43";
    ctx.fillRect(0, 0, 280, 420);
    ctx.fillStyle = "#fbeacd";
    ctx.fillRect(0, 0, 280, 24);
    ctx.fillStyle = "#3b7e7d";
    ctx.fillRect(0, 396, 280, 24);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  await dialog.getByLabel("Image or video files").setInputFiles({ name: "Portrait.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
  await dialog.getByRole("button", { name: "Insert portrait.png" }).click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("Workshop portrait");
  const caption = inspector.getByRole("textbox", { name: "Caption", exact: true });
  await caption.fill("Meet the founder");
  const img = frame.getByRole("img", { name: "Workshop portrait", exact: true });
  const figure = frame.locator("figure").filter({ has: img });
  const note = figure.locator("figcaption");
  await expect(note).toHaveText("Meet the founder");
  await expect(img).toHaveJSProperty("naturalHeight", 420);
  const src = await img.getAttribute("src");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.locator("#st-boxHeight").fill("160px");
  await expect(img).toHaveCSS("height", "160px");
  await expect(img).toHaveCSS("object-fit", "contain");
  const bounds = await figure.evaluate(el => {
    const pic = el.querySelector("img")!.getBoundingClientRect();
    const text = el.querySelector("figcaption")!.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return { mediaBottom: pic.bottom, captionTop: text.top, captionBottom: text.bottom, figureBottom: box.bottom };
  });
  expect(bounds.mediaBottom).toBeLessThanOrEqual(bounds.captionTop);
  expect(bounds.captionBottom).toBeLessThanOrEqual(bounds.figureBottom + 0.5);
  const following = frame.getByRole("heading", { name: "A meal to share", exact: true });
  expect(await following.evaluate(el => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(bounds.captionBottom);
  await expect(img).toHaveAttribute("src", src!);
  await expect(img).toHaveJSProperty("naturalHeight", 420);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
  await expect(img).toHaveCSS("height", "160px");
  await expect(note).toHaveText("Meet the founder");
  await note.click();
  await caption.fill("");
  await expect(figure).toHaveCount(0);
  await expect(img).toHaveCSS("height", "160px");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(note).toHaveText("Meet the founder");
  await expect(img).toHaveCSS("height", "160px");
});

test("puts a founder label directly on a portrait and keeps its background editable", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await createProject(page, "Founder photo label");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  const dialog = page.getByRole("dialog", { name: "Images and videos" });
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 280;
    canvas.height = 340;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#a6795c";
    ctx.fillRect(0, 0, 280, 340);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  await dialog.getByLabel("Image or video files").setInputFiles({
    name: "Founder.png", mimeType: "image/png", buffer: Buffer.from(png, "base64"),
  });
  await dialog.getByRole("button", { name: "Insert founder.png" }).click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("Founder portrait");
  await inspector.getByRole("textbox", { name: "Caption", exact: true }).fill("Amara, founder");
  const canvas = page.frameLocator("iframe.canvas");
  const image = canvas.getByRole("img", { name: "Founder portrait" });
  const figure = canvas.locator("figure").filter({ has: image });
  const label = figure.locator("figcaption");
  await expect(label).toHaveText("Amara, founder");
  const insidePhoto = async () => {
    const a = await image.boundingBox(), b = await label.boundingBox();
    return !!(a && b && b.y > a.y + a.height * 0.7 && b.y + b.height <= a.y + a.height && b.x >= a.x && b.x + b.width <= a.x + a.width);
  };
  expect(await insidePhoto()).toBe(false);
  await inspector.getByRole("combobox", { name: "Caption placement", exact: true }).selectOption("overlay");
  await expect.poll(insidePhoto).toBe(true);
  const background = inspector.getByRole("combobox", { name: "Label background", exact: true });
  await background.selectOption("blue");
  await expect(label).toHaveCSS("background-color", "rgb(39, 59, 117)");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(label).toHaveCSS("background-color", "rgb(32, 39, 51)");
  await page.getByRole("button", { name: "Redo", exact: true }).first().click();
  await expect(page.getByText("All changes saved")).toBeVisible();
  await page.reload();
  await expect(label).toHaveCSS("background-color", "rgb(39, 59, 117)");
  await page.getByRole("group", { name: "Canvas width" }).getByRole("button", { name: "Mobile", exact: true }).click();
  await expect.poll(insidePhoto).toBe(true);
  await expect(image).toHaveJSProperty("naturalWidth", 280);
  await label.click();
  const exact = inspector.getByRole("button", { name: "Custom colour: Label background", exact: true });
  await exact.click({ timeout: 5000 });
  await inspector.getByRole("textbox", { name: "Hex code", exact: true }).fill("#fef2c1");
  await inspector.getByRole("button", { name: "Apply colour", exact: true }).press("Enter");
  await expect(label).toHaveCSS("background-color", "rgb(254, 242, 193)");
  await expect(label).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(image).not.toHaveCSS("background-color", "rgb(254, 242, 193)");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  await expect(label).toHaveCSS("background-color", "rgb(254, 242, 193)");
  await label.click();
  await background.selectOption("light");
  await expect(label).toHaveCSS("background-color", "rgb(246, 245, 239)");
  await page.getByRole("button", { name: "Undo", exact: true }).first().click();
  await expect(label).toHaveCSS("background-color", "rgb(254, 242, 193)");
  await page.emulateMedia({ forcedColors: "active" });
  await expect(label).not.toHaveCSS("background-color", "rgb(254, 242, 193)");
});

test("combined photo label and contained portrait height geometry", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await createProject(page, "Combined Portrait");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await page.locator('[data-command="images"]').click();
  const dialog = page.getByRole("dialog", { name: "Images and videos" });
  const png = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 280;
    canvas.height = 420;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#a6795c";
    ctx.fillRect(0, 0, 280, 420);
    return canvas.toDataURL("image/png").split(",")[1]!;
  });
  await dialog.getByLabel("Image or video files").setInputFiles({ name: "Founder.png", mimeType: "image/png", buffer: Buffer.from(png,"base64") });
  await dialog.getByRole("button", { name: "Insert founder.png" }).click();
  const inspector = page.getByRole("complementary", { name: "Inspector" });
  await inspector.getByRole("textbox", { name: "Alternative text", exact: true }).fill("Founder portrait");
  await inspector.getByRole("textbox", { name: "Caption", exact: true }).fill("Amara, founder");
  await inspector.getByRole("combobox", { name: "Caption placement", exact: true }).selectOption("overlay");
  await inspector.getByRole("tab", { name: "Layout", exact: true }).click();
  await inspector.locator("#st-boxHeight").fill("160px");
  const figure = page.frameLocator("iframe.canvas").locator("figure.studiora-photo-label");
  await expect(figure.locator("img")).toHaveCSS("height", "160px");
  const geometry = async () => await figure.evaluate(el => {
    const pic = el.querySelector("img")!, text = el.querySelector("figcaption")!;
    const r = pic.getBoundingClientRect(), b = text.getBoundingClientRect(), fit = getComputedStyle(pic).objectFit;
    const scale = Math.min(r.width / pic.naturalWidth, r.height / pic.naturalHeight);
    const x = r.left + (r.width - pic.naturalWidth * scale) / 2, y = r.top + (r.height - pic.naturalHeight * scale) / 2;
    const right = x + pic.naturalWidth * scale, bottom = y + pic.naturalHeight * scale;
    return { fit, image:[r.x,r.y,r.width,r.height], pixels:[x,y,right,bottom], text:[b.x,b.y,b.right,b.bottom],
      inside: b.left >= x - 0.6 && b.top >= y - 0.6 && b.right <= right + 0.6 && b.bottom <= bottom + 0.6 };
  });
  await expect.poll(async () => (await geometry()).inside).toBe(true);
  await inspector.locator("#st-boxWidth").fill("280px");
  await expect(figure).toHaveCSS("width", "280px");
  await expect.poll(async () => (await geometry()).inside).toBe(true);
});

test("checks the same About portrait and menu around adaptive widths in Studio, HTML and WordPress", async ({ page, context }) => {
  const realWordPress = process.env.STUDIORA_REAL_WORDPRESS_IMAGE === "1";
  if (realWordPress) test.setTimeout(240_000);
  page.setDefaultTimeout(7_000);
  await page.setViewportSize({ width: 1920, height: 1000 });
  await page.goto("/");
  await createProject(page, "About viewport proof", "restaurant");
  await useDiningRoom(page);
  const project = new URL(page.url()).searchParams.get("studio");
  async function call(name: string, ...data: unknown[]) {
    const id = [...`studiora/internal/presentation/desktop.API.${name}`]
      .reduce((hash, character) => Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data, timeout: 185_000 });
    expect(response.ok(), `${name}: ${response.status()}`).toBe(true);
    return response.json();
  }
  const name = "Marie-Claire Ndombe de la Vallée, fondatrice";
  const png = await page.evaluate(() => {
    const portrait = document.createElement("canvas");
    portrait.width = 280; portrait.height = 420;
    const ctx = portrait.getContext("2d")!;
    ctx.fillStyle = "#87634a"; ctx.fillRect(0, 0, 280, 420);
    return portrait.toDataURL("image/png").split(",")[1]!;
  });
  await call("AddAsset", project, "founder.png", png);
  const { design } = await call("LoadWorkspace", project);
  const nav = design.parts.find((part: { id: string }) => part.id === "header").nodes[0].children.find((node: { type: string }) => node.type === "menu");
  nav.props = { ...nav.props, overlay: "mobile", submenu: "mega" };
  design.menus[0].items = [{ label: "Services", page: "home", items: [{ label: "Design", page: "about" }] }, { label: "Contact", page: "contact" }];
  const about = design.pages.find((p: { id: string }) => p.id === "about");
  about.nodes.splice(1, 0, { type: "image", props: { src: "assets/founder.png", alt: "Synthetic founder portrait", caption: name, captionPlacement: "overlay", captionTone: "blue", captionFixedBackground: "#fef2c1", boxWidth: "280px", boxHeight: "220px" } });
  about.nodes.splice(2, 0, { type: "button", props: { text: "Nous contacter", page: "contact", style: "fill" } });
  const receipt = await call("SaveDesign", project, design);
  expect(receipt.saved, JSON.stringify(receipt.issues)).toBe(true);
  await page.reload();
  await page.getByRole("complementary", { name: "Outline" }).getByRole("button", { name: "About", exact: true }).click();
  const canvas = page.frameLocator("iframe.canvas");
  const bar = page.getByRole("group", { name: "Canvas width", exact: true });
  const before = (await call("LoadWorkspace", project)).design;
  async function geometry(label: ReturnType<typeof page.locator>, pixels: number, surface: string) {
    await expect(label).toHaveText(name);
    await expect(label).toHaveCSS("background-color", "rgb(254, 242, 193)");
    await expect(label).toHaveCSS("color", "rgb(0, 0, 0)");
    await expect.poll(() => label.evaluate(el => el.parentElement?.querySelector("img")?.naturalWidth)).toBeGreaterThan(0);
    const { width, overflow, inside } = await label.evaluate(el => {
      const doc = el.ownerDocument;
      const photo = el.parentElement!.querySelector("img") as HTMLImageElement;
      const img = photo.getBoundingClientRect(), text = el.getBoundingClientRect();
      const contain = getComputedStyle(photo).objectFit === "contain";
      const scale = Math.min(img.width / photo.naturalWidth, img.height / photo.naturalHeight);
      const w = contain ? photo.naturalWidth * scale : img.width;
      const h = contain ? photo.naturalHeight * scale : img.height;
      const l = img.left + (img.width - w) / 2, t = img.top + (img.height - h) / 2;
      return { width: doc.defaultView!.innerWidth, overflow: doc.documentElement.scrollWidth - doc.defaultView!.innerWidth,
        inside: text.left >= l - 1 && text.right <= l + w + 1 && text.top >= t - 1 && text.bottom <= t + h + 1 &&
          el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1 };
    });
    expect(width, surface + " viewport").toBe(pixels);
    expect(inside, surface + " portrait label at " + pixels).toBe(true);
    expect(overflow, surface + " page overflow at " + pixels).toBeLessThanOrEqual(1);
  }
  const widths = [320, 390, 599, 600, 781, 782, 1023, 1024];
  for (const pixels of widths) {
    await bar.getByRole("button", { name: /^.+ px wide, Canvas width$/ }).click();
    const dialog = page.getByRole("dialog", { name: "Canvas width", exact: true });
    const field = dialog.getByRole("spinbutton", { name: "Width (px)" });
    await field.fill(String(pixels));
    await field.press("Enter");
    await expect.poll(() => page.locator("iframe.canvas").evaluate(e => (e as HTMLIFrameElement).contentWindow!.innerWidth)).toBe(pixels);
    await geometry(canvas.locator("figcaption", { hasText: name }), pixels, "Studio");
    await expect(canvas.getByRole("navigation").first()).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Nous contacter" })).toHaveAttribute("href", /contact/);
    console.log(`Studio About viewport ${pixels} passed`);
  }
  expect((await call("LoadWorkspace", project)).design).toEqual(before);
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Export…/ }).click();
  const output = page.getByRole("dialog", { name: "Export as…" });
  await output.getByRole("radio", { name: /^Static HTML/ }).check();
  await output.getByRole("button", { name: "Export", exact: true }).click();
  await expect(output.locator("code", { hasText: "about-viewport-proof-html-site-0.1.0.zip" })).toBeVisible();
  const guest = await context.newPage();
  guest.setDefaultTimeout(7000);
  const exportURL = new URL("/__e2e__/about-viewport/about/", page.url()).href;
  for (const pixels of widths) {
    await guest.setViewportSize({ width: pixels, height: 850 });
    await guest.goto(exportURL);
    await geometry(guest.locator("figcaption", { hasText: name }), pixels, "Static HTML");
    const menu = guest.getByRole("navigation", { name: /^Main(?: navigation)?$/ });
    const mobile = menu.locator('summary[aria-label="Menu"]');
    if (await mobile.isVisible()) await mobile.click();
    await menu.locator('summary[aria-label="Services submenu"]:visible').click();
    await expect(menu.getByRole("link", { name: "Design", exact: true })).toBeVisible();
    await expect(guest.getByRole("link", { name: "Nous contacter" })).toHaveAttribute("href", /contact\//);
    console.log(`Static About viewport ${pixels} passed`);
  }
  if (!realWordPress) return;
  const live = await call("StartLive", project);
  expect(live.state).toBe("running");
  const wpURL = new URL("about/", live.url.endsWith("/") ? live.url : live.url + "/");
  await context.addCookies([{ name: "playground_auto_login_already_happened", value: "1", url: wpURL.origin }]);
  for (const pixels of widths) {
    await guest.setViewportSize({ width: pixels, height: 850 });
    const visitor = await guest.goto(wpURL.href);
    expect(visitor?.status()).toBe(200);
    await geometry(guest.locator("figcaption", { hasText: name }), pixels, "Fresh WordPress");
    const menu = guest.locator("nav.studiora-mega-menu");
    await expect(menu).toBeVisible();
    const mobile = menu.locator(".wp-block-navigation__responsive-container-open");
    if (await mobile.isVisible()) await mobile.click();
    const child = menu.getByRole("link", { name: "Design", exact: true });
    if (!await child.isVisible()) await menu.locator(".wp-block-navigation-submenu__toggle:visible").first().click();
    await expect(child).toBeVisible();
    await expect(guest.getByRole("link", { name: "Nous contacter" })).toHaveAttribute("href", /contact\//);
    console.log(`WordPress About viewport ${pixels} passed`);
  }
  await call("StopLive", project);
});
