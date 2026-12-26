import { expect, test, type Locator } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test.use({ actionTimeout: 8_000 });

test("browses real divider specimens by family without committing a preview", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/");
  await createProject(page, "Divider specimen fixture");
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  const command = page.locator('[data-command="divider-gallery"]');
  await expect(command).toBeVisible();
  await command.click();
  const picker = page.getByRole("dialog", { name: "Dividers gallery", exact: true });
  const family = picker.getByRole("combobox", { name: "Divider family", exact: true });
  for (const label of ["Lines", "Icons", "Text", "Shapes", "Space", "Decorative"]) {
    await expect(family.getByRole("option", { name: label, exact: true })).toHaveCount(1);
  }
  const choices = picker.locator("[data-divider-specimen]");
  expect(await choices.count()).toBeGreaterThanOrEqual(60);
  expect(await choices.evaluateAll(cards => new Set(cards.map(card => card.getAttribute("data-divider-specimen"))).size))
    .toBe(await choices.count());
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const before = await canvas.locator("[data-divider-style]").count();
  await family.selectOption("text");
  const interlude = picker.getByRole("button", { name: "Interlude", exact: true }).locator(".divider-center").first();
  await expect(interlude).toHaveText("Interlude");
  const lines = await interlude.evaluate(element => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return range.getClientRects().length;
  });
  expect(lines).toBe(1);

  await family.selectOption({ label: "Lines" });
  const rule = picker.getByRole("button", { name: "Double rule", exact: true });
  await rule.focus();
  await page.keyboard.press("Enter");
  const insert = picker.getByRole("button", { name: "Insert divider", exact: true });
  await expect(insert).toBeInViewport({ ratio: 1 });
  await expect(picker.locator("footer").getByRole("button", { name: "Insert divider", exact: true })).toBeVisible();
  await expect(picker).not.toContainText("Changes apply to the canvas and save automatically.");
  await expect(picker).not.toContainText("All changes saved");
  const familyBox = await family.boundingBox();
  const searchBox = await picker.getByRole("searchbox").boundingBox();
  expect(Math.abs(familyBox!.y - searchBox!.y)).toBeLessThanOrEqual(1);
  await expect(picker.locator('[data-divider-preview="light"]')).toBeVisible();
  await expect(picker.locator('[data-divider-preview="dark"]')).toBeVisible();
  await expect(picker.locator('[data-divider-preview="dark"] hr')).toHaveCSS("border-top-style", "double");
  const light = await picker.locator('[data-divider-preview="light"]').evaluate(el => getComputedStyle(el).backgroundColor);
  const dark = await picker.locator('[data-divider-preview="dark"]').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(light).not.toBe(dark);
  await page.keyboard.press("ArrowRight");
  await expect(picker.getByRole("button", {name:"Double rule, full width",exact:true})).toBeFocused();
  await expect(canvas.locator("[data-divider-style]")).toHaveCount(before);
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  await expect(canvas.locator("[data-divider-style]")).toHaveCount(before);
  await command.click();
  await picker.getByRole("combobox", { name: "Divider family", exact: true }).selectOption({ label: "Lines" });
  await picker.getByRole("button", { name: "Double rule", exact: true }).click();
  await picker.getByRole("textbox", { name: "Width", exact: true }).fill("64%");
  await picker.getByRole("button", { name: "Insert divider", exact: true }).click();
  await expect(canvas.locator('[data-divider-style="double"]')).toHaveCount(1);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  await page.reload();
  const original = canvas.locator('[data-divider-style="double"]');
  await expect(original).toHaveCount(1);
  await expect(original).toHaveCSS("border-top-style","double");
  await expect(original).toHaveAttribute("aria-hidden","true");
  await original.click();
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await command.click();
  await picker.getByRole("combobox", { name: "Divider family", exact: true }).selectOption("lines");
  await picker.getByRole("button", { name: "Dashed rule", exact: true }).click();
  await expect(picker.getByRole("textbox", { name: "Width", exact: true })).toHaveValue("64%");
  await picker.getByRole("checkbox", { name: "Mark as a topic break", exact: true }).check();
  await picker.getByRole("button", { name: "Replace divider", exact: true }).click();
  const updated = canvas.locator('[data-divider-style="dashed"]');
  await expect(updated).toHaveCount(1);
  await expect(original).toHaveCount(0);
  await expect(updated).not.toHaveAttribute("aria-hidden");
  await page.getByRole("button", {name:"Undo",exact:true}).click();
  await expect(original).toHaveCount(1);
});

test("the French Divider gallery is reachable by keyboard and cancels at three widths", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Séparateurs au clavier");
  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Preferences/}).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog",{name:"Préférences",exact:true}).getByRole("button",{name:"Fermer",exact:true}).click();
  const tab = page.getByRole("tab",{name:"Éléments",exact:true});
  const command = page.locator('[data-command="divider-gallery"]');
  const dialog = page.getByRole("dialog",{name:"Galerie de séparateurs",exact:true});
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  for (const width of [1024,1366,1920]) {
    await page.setViewportSize({width,height:900});
    await page.keyboard.press("Alt");
    const tip = tab.locator("[data-ribbon-keytip]");
    await expect(tip).toBeVisible();
    await page.keyboard.press((await tip.innerText()).toLowerCase());
    await expect(tab).toBeFocused();
    if (!await command.isVisible()) {
      const group = page.getByRole("button",{name:"Séparateurs",exact:true});
      if (!await group.isVisible()) await page.getByRole("button",{name:"Autres groupes",exact:true}).press("Enter");
      await group.press("Enter");
    }
    await expect(command).toHaveAccessibleName(/Galerie de séparateurs/);
    await command.press("Enter");
    await expect(dialog).toHaveAccessibleDescription("Aperçu uniquement. La page change à l’application du séparateur.");
    await expect(dialog.locator("footer").getByRole("button", { name: "Insérer le séparateur", exact: true })).toBeInViewport({ ratio: 1 });
    const family = dialog.getByRole("combobox",{name:"Famille de séparateurs",exact:true});
    await family.selectOption("shapes");
    const wave = dialog.getByRole("button",{name:"Vague douce",exact:true});
    await wave.press("Enter");
    for (const label of ["Hauteur sur ordinateur", "Hauteur sur tablette", "Hauteur sur téléphone"]) {
      await expect(dialog.getByRole("textbox", {name:label,exact:true})).toHaveValue("");
    }
    await expect(dialog.locator('[data-divider-preview="dark"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(canvas.locator("[data-divider-style]")).toHaveCount(0);
  }
});

test("keyboard divider replacement preserves author dimensions and spacing until one explicit Apply", async ({ page }) => {
  await page.setViewportSize({width:1366,height:850});
  await page.goto("/");
  await createProject(page, "Divider author settings");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const elements = page.getByRole("tab", {name:"Elements",exact:true});
  const command = page.locator('[data-command="divider-gallery"]');
  const picker = page.getByRole("dialog", {name:"Dividers gallery",exact:true});
  const family = picker.getByRole("combobox", {name:"Divider family",exact:true});
  await elements.click();
  await command.press("Enter");
  await family.selectOption("icons");
  await picker.getByRole("button", {name:"Star emblem",exact:true}).press("Enter");
  await picker.getByRole("textbox", {name:"Width",exact:true}).fill("64%");
  await picker.getByRole("textbox", {name:"Gap around the center",exact:true}).fill("1.5rem");
  await picker.getByRole("combobox", {name:"Alignment",exact:true}).selectOption("end");
  await picker.getByRole("combobox", {name:"Colour",exact:true}).selectOption("accent");
  await picker.getByRole("button", {name:"Insert divider",exact:true}).press("Enter");
  const original = canvas.locator(".divider-kind-icon");
  await expect(original).toHaveCount(1);
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  let writes = 0;
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/call/2022586983")) writes++;
  });
  await original.click();
  await elements.click();
  await command.press("Enter");
  await family.selectOption("text");
  await picker.getByRole("button", {name:"Interlude",exact:true}).focus();
  await page.keyboard.press("ArrowRight");
  const next = picker.getByRole("button", {name:"Chapter marker",exact:true});
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute("aria-pressed","true");
  await expect(picker.getByRole("textbox", {name:"Width",exact:true})).toHaveValue("64%");
  await expect(picker.getByRole("textbox", {name:"Gap around the center",exact:true})).toHaveValue("1.5rem");
  await expect(picker.getByRole("combobox", {name:"Alignment",exact:true})).toHaveValue("end");
  await expect(picker.getByRole("combobox", {name:"Colour",exact:true})).toHaveValue("accent");
  await expect(original).toHaveCount(1);
  expect(writes).toBe(0);
  await picker.getByRole("button", {name:"Replace divider",exact:true}).press("Enter");
  const replacement = canvas.locator(".divider-kind-text");
  await expect(replacement).toHaveClass(/divider-align-end/);
  await expect(replacement).toHaveCSS("--divider-gap","1.5rem");
  await expect(replacement).toHaveCSS("color","rgb(56, 88, 233)");
  await expect(replacement.getByText("Chapter I", {exact:true})).toBeVisible();
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  expect(writes).toBe(1);
  await page.getByRole("button", {name:"Undo",exact:true}).click();
  await expect(original).toHaveCount(1);
  await page.getByRole("button", {name:"Redo",exact:true}).click();
  await expect(replacement).toHaveCount(1);
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  await page.reload();
  await expect(replacement).toHaveCSS("--divider-gap","1.5rem");
  await expect(replacement.getByText("Chapter I", {exact:true})).toBeVisible();
});

test("replacing a spacer retains real responsive heights after reopening", async ({ page }) => {
  await page.setViewportSize({width:1366,height:900});
  await page.goto("/");
  await createProject(page, "Responsive divider spacing");
  const elements = page.getByRole("tab", {name:"Elements",exact:true});
  const command = page.locator('[data-command="divider-gallery"]');
  const picker = page.getByRole("dialog", {name:"Dividers gallery",exact:true});
  const family = picker.getByRole("combobox", {name:"Divider family",exact:true});
  const heights = [["Height","44px"], ["Tablet height","26px"], ["Phone height","13px"]] as const;
  await elements.click();
  await command.press("Enter");
  await family.selectOption("space");
  await picker.getByRole("button", {name:"Tight space",exact:true}).press("Enter");
  for (const [label, value] of heights) await picker.getByRole("combobox", {name:label,exact:true}).fill(value);
  await picker.getByRole("button", {name:"Insert divider",exact:true}).press("Enter");
  const space = page.frameLocator("iframe.canvas").locator('.spacer[data-divider-style="space"]');
  await expect(space).toHaveCSS("height","44px");
  await space.click();
  await elements.click();
  await command.press("Enter");
  await family.selectOption("space");
  await picker.getByRole("button", {name:"Generous space",exact:true}).press("Enter");
  for (const [label, value] of heights) await expect(picker.getByRole("combobox", {name:label,exact:true})).toHaveValue(value);
  await picker.getByRole("button", {name:"Replace divider",exact:true}).press("Enter");
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  await page.reload();
  const devices = page.locator(".device-tabs");
  for (const [label, value] of [["Desktop","44px"], ["Tablet","26px"], ["Mobile","13px"]]) {
    await devices.getByRole("button", {name:label,exact:true}).click();
    await expect(space).toHaveCSS("height",value);
  }
});

test("a shaped divider follows both neighbouring solid colours at each visitor breakpoint", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const visitor = await context.newPage();
    await visitor.goto("/__e2e__/shape-divider/");
    const join = visitor.locator('[data-divider-shape="cloud"]');
    await expect(join).toHaveAttribute("aria-hidden", "true");
    await expect(join).not.toHaveAttribute("style", /background-image/);
    for (const [width, upper, lower] of [
      [390, "rgb(56, 88, 233)", "rgb(244, 244, 245)"],
      [599, "rgb(56, 88, 233)", "rgb(244, 244, 245)"],
      [600, "rgb(17, 17, 17)", "rgb(244, 244, 245)"],
      [820, "rgb(17, 17, 17)", "rgb(244, 244, 245)"],
      [1023, "rgb(17, 17, 17)", "rgb(244, 244, 245)"],
      [1024, "rgb(17, 17, 17)", "rgb(56, 88, 233)"],
      [1280, "rgb(17, 17, 17)", "rgb(56, 88, 233)"],
    ] as const) {
      await visitor.setViewportSize({ width, height: 800 });
      await expect(visitor.locator("section#upper-surface")).toHaveCSS("background-color", upper);
      await expect(visitor.locator("section#lower-surface")).toHaveCSS("background-color", lower);
      await expect(join).toHaveCSS("background-color", upper);
      await expect.poll(() => join.evaluate(el => getComputedStyle(el, "::before").backgroundColor)).toBe(lower);
      await expect.poll(() => join.evaluate(el => getComputedStyle(el, "::before").clipPath)).toContain("polygon");
      const explicitHeight = width < 600 ? "33px" : width < 1024 ? "73px" : "109px";
      await expect(visitor.locator('[data-divider-shape="wave"]')).toHaveCSS("height", explicitHeight);
      await expect(visitor.locator('[data-divider-shape="arch"]')).toHaveCSS("height", width < 600 ? "24px" : "48px");
      expect(await join.evaluate(divider => divider.getBoundingClientRect().height)).toBeCloseTo(Math.min(68, Math.max(24, width * 0.06)), 1);
    }
    await expect(visitor.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await context.close();
  }
});

test("shape heights can be set for desktop tablet and phone without changing automatic defaults", async ({ page }) => {
  await page.setViewportSize({width:1366,height:900});
  await page.goto("/");
  await createProject(page, "Responsive shape heights");
  const elements = page.getByRole("tab", {name:"Elements",exact:true});
  const command = page.locator('[data-command="divider-gallery"]');
  const picker = page.getByRole("dialog", {name:"Dividers gallery",exact:true});
  const device = page.locator(".device-tabs");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const original = canvas.locator('[data-divider-shape="wave"]');
  const replacement = canvas.locator('[data-divider-shape="cloud"]');
  const pickOnCanvas = async (shape: Locator) => {
    // WebKit's scriptless canvas has a host input plane above this iframe.
    await shape.scrollIntoViewIfNeeded();
    const box = (await shape.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  };
  const openShape = async (label: string) => {
    await elements.click();
    await command.press("Enter");
    await picker.getByRole("combobox", {name:"Divider family",exact:true}).selectOption("shapes");
    await picker.getByRole("button", {name:label,exact:true}).press("Enter");
  };
  await openShape("Gentle wave");
  const insert = picker.getByRole("button", {name:"Insert divider",exact:true});
  await insert.press("Enter");
  await expect(original).toHaveCSS("height", "68px");
  await device.getByRole("button", {name:"Mobile",exact:true}).click();
  await expect(original).toHaveCSS("height", "24px");
  await device.getByRole("button", {name:"Desktop",exact:true}).click();
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  let writes = 0;
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/call/2022586983")) writes++;
  });
  await pickOnCanvas(original);
  await openShape("Cloud bank");
  const apply = picker.getByRole("button", {name:"Replace divider",exact:true});
  const height = (label: string) => picker.getByRole("textbox", {name:label,exact:true});
  await expect(height("Desktop height")).toHaveValue("");
  await height("Desktop height").fill("12ch");
  await expect(apply).toBeEnabled();
  await height("Desktop height").fill("invalid");
  await expect(apply).toBeDisabled();
  await height("Desktop height").fill("109px");
  await height("Tablet height").fill("73px");
  await height("Phone height").fill("33px");
  await expect(original).toHaveCSS("height", "68px");
  await expect(replacement).toHaveCount(0);
  expect(writes).toBe(0);
  await apply.press("Enter");
  await expect(replacement).toHaveCSS("height", "109px");
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  expect(writes).toBe(1);
  await page.getByRole("button", {name:"Undo",exact:true}).click();
  await expect(original).toHaveCSS("height", "68px");
  await page.getByRole("button", {name:"Redo",exact:true}).click();
  await expect(replacement).toHaveCSS("height", "109px");
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  await page.reload();
  for (const [label, value] of [["Desktop","109px"], ["Tablet","73px"], ["Mobile","33px"]]) {
    await device.getByRole("button", {name:label,exact:true}).click();
    await expect(replacement).toHaveCSS("height",value);
  }
  await pickOnCanvas(replacement);
  await openShape("Gentle wave");
  for (const [label, value] of [["Desktop height","109px"], ["Tablet height","73px"], ["Phone height","33px"]]) {
    await expect(height(label)).toHaveValue(value);
  }
  await apply.press("Enter");
  await expect(original).toHaveCSS("height", "33px");
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
});

test("divider search finds bilingual tags without changing the authored canvas", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto("/");
  await createProject(page, "Divider search fixture");
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const authored = canvas.locator("[data-divider-style]");
  const before = await authored.count();
  const command = page.locator('[data-command="divider-gallery"]');
  await page.getByRole("tab", { name: "Elements", exact: true }).click();
  await command.press("Enter");
  const en = page.getByRole("dialog", { name: "Dividers gallery", exact: true });
  const enSearch = en.getByRole("searchbox");
  await enSearch.fill("wave");
  await expect(en.getByRole("button", { name: "Gentle wave", exact: true })).toBeVisible();
  await enSearch.fill("minimal");
  await en.getByRole("combobox", { name: "Divider family", exact: true }).selectOption("lines");
  const first = en.getByRole("button", { name: "Solid rule", exact: true });
  const second = en.getByRole("button", { name: "Solid rule, full width", exact: true });
  await first.focus();
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(second).toBeFocused();
  await expect(authored).toHaveCount(before);
  await enSearch.fill("gold diamond");
  await expect(en.locator("[data-divider-specimen]")).toHaveCount(0);
  await expect(en.getByText("No dividers match your search.", { exact: true })).toBeVisible();
  await en.getByRole("combobox", { name: "Divider family", exact: true }).selectOption("decorative");
  await expect(en.getByRole("button", { name: "Diamond rule", exact: true })).toBeVisible();
  await en.getByRole("button", { name: "Close", exact: true }).press("Enter");
  await expect(en).toBeHidden();
  await expect(authored).toHaveCount(before);

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences", exact: true }).getByRole("button", { name: "Fermer", exact: true }).click();
  await page.getByRole("tab", { name: "Éléments", exact: true }).click();
  await command.press("Enter");
  const fr = page.getByRole("dialog", { name: "Galerie de séparateurs", exact: true });
  const frSearch = fr.getByRole("searchbox");
  await frSearch.fill("DEGRADE filet");
  await expect(fr.getByRole("button", { name: "Filet dégradé", exact: true })).toBeVisible();
  await frSearch.fill("dore losange");
  await expect(fr.getByRole("button", { name: "Filet à losange", exact: true })).toBeVisible();
  await frSearch.fill("gold diamond");
  await expect(fr.locator("[data-divider-specimen]")).toHaveCount(0);
  await expect(fr.getByText("Aucun séparateur ne correspond à la recherche.", { exact: true })).toBeVisible();
  await fr.getByRole("button", { name: "Fermer", exact: true }).press("Enter");
  await expect(fr).toBeHidden();
  await expect(authored).toHaveCount(before);
});

test("an authored image divider keeps its project image when repositioned", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({width:1366,height:900});
  await page.goto("/");
  await createProject(page, "Divider center art");
  const elements = page.getByRole("tab", {name:"Elements",exact:true});
  await elements.click();
  await page.locator('[data-command="images"]').click();
  const library = page.getByRole("dialog", {name:"Images and videos",exact:true});
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEUlEQVR4nGO44KDwH4QZYAwATdQIvRWQnNYAAAAASUVORK5CYII=", "base64");
  await library.getByLabel("Image or video files").setInputFiles({name:"Brand-mark.png", mimeType:"image/png", buffer:png});
  await library.getByRole("button", {name:"Insert brand-mark.png",exact:true}).click();
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();

  const command = page.locator('[data-command="divider-gallery"]');
  const picker = page.getByRole("dialog", {name:"Dividers gallery",exact:true});
  const galleryImage = () => picker.getByRole("combobox", {name:"Project image",exact:true});
  const alignment = () => picker.getByRole("combobox", {name:"Alignment",exact:true});
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const ornament = canvas.locator(".divider-kind-image");
  const position = () => ornament.locator(".divider-center").evaluate(center => {
    const full = center.parentElement!.getBoundingClientRect();
    const part = center.getBoundingClientRect();
    return (part.left + part.width / 2 - full.left) / full.width;
  });
  const openImageVariant = async () => {
    await elements.click();
    await command.press("Enter");
    await picker.getByRole("combobox", {name:"Divider family",exact:true}).selectOption("icons");
    await picker.getByRole("button", {name:"Star emblem",exact:true}).press("Enter");
    await picker.getByRole("checkbox", {name:"Use an image in the center",exact:true}).check();
  };
  await openImageVariant();
  const insert = picker.getByRole("button", {name:"Insert divider",exact:true});
  await expect(insert).toBeDisabled();
  await galleryImage().selectOption({label:"brand-mark.png"});
  await alignment().selectOption("start");
  await picker.getByRole("textbox", {name:"Gap around the center",exact:true}).fill("1.5rem");
  await expect(ornament).toHaveCount(0);
  await insert.press("Enter");
  await expect(ornament).toHaveAttribute("aria-hidden", "true");
  const image = ornament.locator("img");
  await expect(image).toHaveAttribute("alt", "");
  await expect(image).toHaveJSProperty("naturalWidth", 2);
  await expect(ornament).toHaveCSS("--divider-gap", "1.5rem");
  await expect.poll(position).toBeLessThan(0.46);
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  await page.reload();

  for (const move of ["center","end"]) {
    await expect(image).toHaveJSProperty("naturalWidth", 2);
    await ornament.scrollIntoViewIfNeeded();
    const box = (await ornament.boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await openImageVariant();
    await expect(galleryImage()).toHaveValue("assets/brand-mark.png");
    await expect(picker.getByRole("textbox", {name:"Gap around the center",exact:true})).toHaveValue("1.5rem");
    await alignment().selectOption(move);
    await picker.getByRole("button", {name:"Replace divider",exact:true}).press("Enter");
    if (move === "center") await expect.poll(position).toBeCloseTo(0.5, 2);
    else await expect.poll(position).toBeGreaterThan(0.54);
    await expect(image).toHaveJSProperty("naturalWidth", 2);
  }
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  await page.reload();
  await expect(ornament).toHaveClass(/divider-align-end/);
  await expect(ornament).toHaveCSS("--divider-gap", "1.5rem");
  await expect(image).toHaveJSProperty("naturalWidth", 2);

  await page.getByRole("button", {name:"File",exact:true}).click();
  await page.getByRole("menuitem", {name:/^Export…/}).click();
  const exported = page.getByRole("dialog", {name:"Export as…",exact:true});
  await exported.getByRole("radio", {name:/^Static HTML/}).check();
  await exported.getByRole("button", {name:"Export",exact:true}).click();
  await expect(exported.locator("code", {hasText:"divider-center-art-html-site-0.1.0.zip"})).toBeVisible();

  const visitorContext = await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const visitor = await visitorContext.newPage();
    await visitor.goto("/__e2e__/divider-center-export/");
    const published = visitor.locator(".divider-kind-image");
    for (const width of [390,1280]) {
      await visitor.setViewportSize({width,height:840});
      await expect(published).toHaveClass(/divider-align-end/);
      await expect(published).toHaveAttribute("aria-hidden","true");
      await expect(published).toHaveCSS("--divider-gap","1.5rem");
      await expect(published.locator("img")).toHaveAttribute("alt","");
      await expect(published.locator("img")).toHaveJSProperty("naturalWidth",2);
    }
    await expect(visitor.locator("[data-studiora]")).toHaveCount(0);
  } finally {
    await visitorContext.close();
  }
});

test("a fading divider respects authored thickness in its draft and exported line", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({width:1366,height:900});
  await page.goto("/");
  await createProject(page, "Fade rule thickness");
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  let writes = 0;
  page.on("request", request => {
    if (request.method() === "POST" && new URL(request.url()).pathname.endsWith("/call/2022586983")) writes++;
  });
  await page.getByRole("tab", {name:"Elements",exact:true}).click();
  await page.locator('[data-command="divider-gallery"]').press("Enter");
  const gallery = page.getByRole("dialog", {name:"Dividers gallery",exact:true});
  await gallery.getByRole("combobox", {name:"Divider family",exact:true}).selectOption("lines");
  await gallery.getByRole("button", {name:"Fading rule",exact:true}).press("Enter");
  const light = gallery.locator('[data-divider-preview="light"] hr');
  const dark = gallery.locator('[data-divider-preview="dark"] hr');
  const height = (element: Locator) => element.evaluate(el => el.getBoundingClientRect().height);
  await expect.poll(() => height(light)).toBe(2);
  await gallery.getByRole("textbox", {name:"Thickness",exact:true}).fill("11px");
  await gallery.getByRole("textbox", {name:"Width",exact:true}).fill("63%");
  await gallery.getByRole("combobox", {name:"Colour",exact:true}).selectOption("accent");
  await gallery.getByRole("combobox", {name:"Alignment",exact:true}).selectOption("end");
  await expect.poll(() => height(light)).toBe(11);
  await expect.poll(() => height(dark)).toBe(11);
  // The right height is not enough: the rule once had no painted pixel at all.
  const shot = (await light.screenshot()).toString("base64");
  expect(await page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext("2d")!;
    context.drawImage(image, 0, 0);
    const at = (x: number) => [...context.getImageData(Math.floor(x), Math.floor(image.height / 2), 1, 1).data].slice(0, 3);
    const middle = at(image.width / 2), edge = at(1);
    return Math.max(...middle.map((value, index) => Math.abs(value - edge[index])));
  }, shot)).toBeGreaterThan(60);
  const authored = page.frameLocator("iframe.canvas:not(.template-preview-frame)").locator('hr[data-divider-style="fade"]');
  await expect(authored).toHaveCount(0);
  expect(writes).toBe(0);
  await gallery.getByRole("button", {name:"Insert divider",exact:true}).press("Enter");
  await expect.poll(() => height(authored)).toBe(11);
  await expect(authored).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByText("All changes saved", {exact:true})).toBeVisible();
  expect(writes).toBe(1);
  await page.reload();
  await expect.poll(() => height(authored)).toBe(11);
  await expect(authored).toHaveClass(/divider-align-end/);
  await expect(authored).toHaveCSS("color", "rgb(56, 88, 233)");
  await expect.poll(() => authored.evaluate(el => el.getBoundingClientRect().width / el.parentElement!.clientWidth)).toBeCloseTo(0.63, 2);

  await page.getByRole("button", {name:"File",exact:true}).click();
  await page.getByRole("menuitem", {name:/^Export…/}).click();
  const exported = page.getByRole("dialog", {name:"Export as…",exact:true});
  await exported.getByRole("radio", {name:/^Static HTML/}).check();
  await exported.getByRole("button", {name:"Export",exact:true}).click();
  await expect(exported.locator("code", {hasText:"fade-rule-thickness-html-site-0.1.0.zip"})).toBeVisible();
  const context = await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const visitor = await context.newPage();
    await visitor.goto("/__e2e__/fade-rule-export/");
    const published = visitor.locator('hr[data-divider-style="fade"]');
    for (const width of [390,1280]) {
      await visitor.setViewportSize({width,height:840});
      await expect.poll(() => height(published)).toBe(11);
      await expect(published).toHaveCSS("background-image", /linear-gradient/);
    }
    await expect(visitor.locator("[data-studiora]")).toHaveCount(0);
    await visitor.emulateMedia({forcedColors:"active"});
    await expect.poll(() => height(published)).toBe(11);
    await expect(published).toHaveCSS("background-image","none");
    await expect(published).toHaveCSS("border-block-start-style","solid");
    await expect(published).not.toHaveCSS("border-block-start-color","rgba(0, 0, 0, 0)");
    await expect(published).toHaveAttribute("aria-hidden","true");
  } finally {
    await context.close();
  }
});

test("keeps a fixed divider line colour separate from a changed palette", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({width:1366,height:900});
  await page.goto("/");
  await createProject(page, "Fixed divider colour");
  const dir = new URL(page.url()).searchParams.get("studio");
  const call = async (method: string, ...args: unknown[]) => {
    const id = [...`studiora/internal/presentation/desktop.API.${method}`]
      .reduce((h,c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
    const response = await page.request.post(`/call/${id}`, { data: args });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  const { design } = await call("LoadWorkspace", dir);
  design.tokens.colors.push({slug:"divider-linked-proof",name:"Linked test colour",value:"#247651"});
  design.pages[0].nodes.push({type:"separator",props:{dividerKind:"line",dividerStyle:"dashed",color:"divider-linked-proof",anchor:"divider-linked-proof"}});
  expect((await call("SaveDesign",dir,design)).saved).toBe(true);
  await page.reload();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const linked = canvas.locator("#divider-linked-proof");
  await expect(linked).toHaveCSS("border-top-color","rgb(36, 118, 81)");
  const open = async () => {
    await page.getByRole("tab",{name:"Elements",exact:true}).click();
    await page.locator('[data-command="divider-gallery"]').press("Enter");
    const picker=page.getByRole("dialog",{name:"Dividers gallery",exact:true});
    await picker.getByRole("combobox",{name:"Divider family",exact:true}).selectOption("lines");
    await picker.getByRole("button",{name:"Double rule",exact:true}).press("Enter");
    await picker.getByRole("combobox",{name:"Colour",exact:true}).selectOption({label:"Fixed colour"});
    return picker;
  };
  const old = (await call("LoadWorkspace",dir)).design.revision;
  let picker = await open();
  await picker.getByRole("button", { name: "Custom colour: Colour", exact: true }).click();
  await picker.getByRole("textbox", { name: "Hex code", exact: true }).fill("#2c3c76");
  await picker.getByRole("button", { name: "Apply colour", exact: true }).click();
  await expect(picker.getByRole("textbox",{name:"Hex colour",exact:true})).toHaveValue("#2c3c76");
  await expect(picker.locator('[data-divider-preview="light"] hr')).toHaveCSS("border-top-color","rgb(44, 60, 118)");
  await page.keyboard.press("Escape");
  expect((await call("LoadWorkspace",dir)).design.revision).toBe(old);
  picker = await open();
  const hex = picker.getByRole("textbox",{name:"Hex colour",exact:true});
  const insert=picker.getByRole("button",{name:"Insert divider",exact:true});
  await hex.fill("#abc");
  await expect(insert).toBeDisabled();
  await hex.fill("#2c3c76");
  await insert.press("Enter");
  await expect(page.getByText("All changes saved",{exact:true})).toBeVisible();
  const fixed = canvas.locator('hr[data-divider-style="double"]');
  await expect(fixed).toHaveCSS("border-top-color","rgb(44, 60, 118)");
  const changed = (await call("LoadWorkspace",dir)).design;
  expect(changed.schema).toBe(17);
  expect(changed.pages[0].nodes.some(n => n.props?.dividerFixedColor==="#2c3c76")).toBe(true);
  changed.tokens.colors.find(c => c.slug==="divider-linked-proof").value="#b44c36";
  expect((await call("SaveDesign",dir,changed)).saved).toBe(true);
  await page.reload();
  await expect(linked).toHaveCSS("border-top-color","rgb(180, 76, 54)");
  await expect(fixed).toHaveCSS("border-top-color","rgb(44, 60, 118)");

  await page.getByRole("button",{name:"File",exact:true}).click();
  await page.getByRole("menuitem",{name:/^Export…/}).click();
  const exported = page.getByRole("dialog",{name:"Export as…",exact:true});
  await exported.getByRole("radio",{name:/^Static HTML/}).check();
  await exported.getByRole("button",{name:"Export",exact:true}).click();
  await expect(exported.locator("code",{hasText:"fixed-divider-colour-html-site-0.1.0.zip"})).toBeVisible();
  const guest = await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const visitor = await guest.newPage();
    for (const width of [390,1280]) {
      await visitor.setViewportSize({width,height:850});
      await visitor.goto("/__e2e__/fixed-divider-export/");
      await expect(visitor.locator("#divider-linked-proof")).toHaveCSS("border-top-color","rgb(180, 76, 54)");
      await expect(visitor.locator('hr[data-divider-style="double"]')).toHaveCSS("border-top-color","rgb(44, 60, 118)");
    }
    await expect(visitor.locator("[data-studiora]")).toHaveCount(0);
  } finally { await guest.close(); }
});

test("stages a custom colour on a text divider and only creates its token on insert", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/");
  await createProject(page, "Custom text divider colour");
  const project = new URL(page.url()).searchParams.get("studio");
  const read = async () => (await (await page.request.post("/call/1548551897", { data: [project] })).json()).design;
  const before = await read();
  const canvas = page.frameLocator("iframe.canvas:not(.template-preview-frame)");
  const marker = canvas.getByText("Chapter I", { exact: true });
  const picker = page.getByRole("dialog", { name: "Dividers gallery", exact: true });
  async function preview() {
    await page.getByRole("tab", { name: "Elements", exact: true }).click();
    await page.locator('[data-command="divider-gallery"]').press("Enter");
    await picker.getByRole("combobox", { name: "Divider family", exact: true }).selectOption("text");
    await picker.getByRole("button", { name: "Chapter marker", exact: true }).press("Enter");
    await picker.getByRole("button", { name: "Custom colour: Colour", exact: true }).click();
    await picker.getByRole("textbox", { name: "Hex code", exact: true }).fill("#a83659");
    await picker.getByRole("button", { name: "Apply colour", exact: true }).press("Enter");
    await expect(picker.locator('[data-divider-preview="light"]')).toHaveCSS("color", "rgb(168, 54, 89)");
    await expect(marker).toHaveCount(0);
    expect(await read()).toEqual(before);
  }
  await preview();
  await page.keyboard.press("Escape");
  await expect(picker).toBeHidden();
  expect(await read()).toEqual(before);

  await preview();
  await picker.getByRole("button", { name: "Insert divider", exact: true }).press("Enter");
  await expect(marker).toHaveCSS("color", "rgb(168, 54, 89)");
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect((await read()).tokens.colors.filter((item: {value: string}) => item.value === "#a83659")).toHaveLength(1);
  await page.getByRole("button", { name: "Undo", exact: true }).press("Enter");
  await expect(marker).toHaveCount(0);
  await expect(page.getByText("All changes saved", { exact: true })).toBeVisible();
  expect((await read()).tokens.colors).toEqual(before.tokens.colors);
});
