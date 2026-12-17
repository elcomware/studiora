import { expect, test } from "@playwright/test";

const root = "/__e2e__/visitor-list-runtime/";

test("published list filters preserve ordinals, other lists, and shareable history", async ({ page }) => {
  const navigation: string[] = [];
  const api: string[] = [];
  page.on("request", request => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigation.push(request.url());
    if (["fetch", "xhr"].includes(request.resourceType())) api.push(request.url());
  });
  await page.goto(root + "?campaign=journal#details");
  const list = page.locator("ol#guides");
  const rows = list.locator(":scope > li");
  const tools = page.locator('[data-list-tools="guides"]');
  const otherTools = page.locator('[data-list-tools="shops"]');
  const more = page.locator('[data-list-more="guides"]');
  await expect(tools.getByRole("searchbox")).toBeVisible({ timeout: 3500 });
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(0)).toHaveAttribute("value", "9");
  await expect(rows.nth(3)).toHaveAttribute("value", "6");
  await expect(rows.nth(2)).toBeHidden();
  await expect(list.getByRole("link", {name:"École et dessin"})).toBeVisible();
  await expect(list.getByText("Détail arqué")).toBeVisible();

  await more.focus();
  await page.keyboard.press("Enter");
  await expect(rows.nth(2)).toBeVisible();
  await expect(rows.nth(2)).toBeFocused();
  await expect(more).toBeHidden();
  await expect(page).toHaveURL(/guides-page=2/);

  await tools.getByRole("combobox", { name:"Catégorie" }).selectOption("courses");
  await expect(rows.nth(1)).toBeHidden();
  await expect(rows.nth(2)).toBeVisible();
  await expect(page).toHaveURL(/guides-category=courses/);
  await tools.getByRole("combobox", { name:"Initiale" }).selectOption("E");
  await expect(rows.nth(2)).toBeHidden();
  await expect(rows.nth(3)).toBeVisible();
  await page.goBack();
  await expect(rows.nth(2)).toBeVisible();
  await page.goForward();
  await expect(rows.nth(2)).toBeHidden();
  await tools.getByRole("searchbox").fill("ecole");
  await expect(rows.nth(0)).toBeVisible();
  await expect(rows.nth(3)).toBeHidden();
  await expect(otherTools.getByRole("searchbox")).toHaveValue("");
  await expect(page.locator("ol#shops > li").first()).toBeVisible();
  const share = new URL(page.url());
  expect(share.searchParams.get("campaign")).toBe("journal");
  expect(share.searchParams.get("guides-q")).toBe("ecole");
  expect(share.searchParams.get("guides-letter")).toBe("E");
  expect(share.hash).toBe("#details");
  expect(api).toEqual([]);
  expect(navigation).toHaveLength(1);
  const second = await page.context().newPage();
  try {
    await second.goto(share.href);
    await expect(second.locator('[data-list-tools="guides"]').getByRole("searchbox")).toHaveValue("ecole");
    await expect(second.locator("ol#guides > li").nth(3)).toBeHidden();
  } finally { await second.close(); }
});

test("Arabic, a narrow screen, and native no-script and duplicate fallbacks", async ({ page, browser, baseURL }) => {
  await page.setViewportSize({width:390,height:780});
  await page.goto(root + "ar-eg/");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const list = page.locator("ol#arabic-guides");
  const tools = page.locator('[data-list-tools="arabic-guides"]');
  const search = tools.getByRole("searchbox");
  await expect(search).toBeVisible({ timeout:3500 });
  await search.fill("البوم");
  await expect(list.locator(":scope > li").first()).toBeVisible();
  await expect(list.locator(":scope > li").nth(1)).toBeHidden();
  await search.fill("مواعيد");
  await expect(list.getByText("مـواعيد")).toBeVisible();
  await expect(page.locator("body").evaluate(el => el.scrollWidth)).resolves.toBeLessThanOrEqual(391);
  await page.goto(root + "contact/?repeat-q=DoesNotMatch");
  await expect(page.locator('[data-list-tools="repeat"]')).toHaveCount(0);
  await expect(page.locator("ol#repeat > li")).toHaveCount(3);
  await expect(page.locator("ol#repeat > li").last()).toBeVisible();

  const noScript = await browser.newContext({baseURL,javaScriptEnabled:false});
  try {
    const visitor = await noScript.newPage();
    await visitor.goto(root + "?guides-q=NotThere");
    await expect(visitor.locator('[data-list-tools="guides"]')).toHaveCount(0);
    await expect(visitor.locator("ol#guides > li")).toHaveCount(4);
    await expect(visitor.locator("ol#guides > li").last()).toBeVisible();
    await expect(visitor.locator("ol#guides")).toHaveAttribute("start", "9");
    await expect(visitor.locator("ol#guides")).toHaveAttribute("reversed", "");
    await expect(visitor.locator("ol#guides").getByRole("link", {name:"École et dessin"})).toBeVisible();
  } finally { await noScript.close(); }
});
