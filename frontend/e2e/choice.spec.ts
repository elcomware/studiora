import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { clickRibbonCommand } from "./fixtures/ribbon";

// WebKit's window sends no events from the canvas, so clicks take another way in.
for (const [engine, userAgent] of [
  ["Chromium", undefined],
  ["WebKit", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"],
] as const) test.describe(engine, () => {
  test.setTimeout(25_000);
  test.use(userAgent ? { userAgent } : {});
  test("adds a choice, writes on the page and lets a button send it", async ({ page }) => {
    await page.goto("/");
    await createProject(page, `Choice ${engine}`);
    await page.getByRole("tab", { name: "Elements", exact: true }).click();
    await clickRibbonCommand(page, "insert-choice", "Text");
    const canvas = page.frameLocator("iframe").first();
    const inspector = page.locator(".inspector");
    const options = canvas.locator(".studiora-option");
    await expect(options).toHaveText(["First option", "Second option"]);
    const row = (name: string) => inspector.locator('[data-part="name"]').filter({ hasText: name });
    await row("First option").click();
    await expect(inspector.getByRole("button", { name: "Remove First option" })).toBeDisabled();
    await inspector.getByLabel("Name of option 1", { exact: true }).fill("One-off");
    await inspector.getByRole("button", { name: "Add option", exact: true }).click();
    await inspector.getByRole("button", { name: "Move New option earlier" }).click();
    await row("Second option").click();
    await inspector.getByRole("button", { name: "Remove Second option" }).click();
    await expect(options).toHaveText(["One-off", "New option"]);
    await inspector.getByLabel("Picked at first", { exact: true }).selectOption({ label: "New option" });
    await expect(options.nth(1).locator("input")).toBeChecked();

    // A word that no link can carry stays in the field and out of the design.
    const name = inspector.getByLabel("Name in links", { exact: true });
    await name.fill("how often");
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await name.fill("year");
    await expect(inspector.getByRole("alert")).toContainText("Websites use this word");
    await name.fill("frequency");
    await expect(inspector.getByText("The link then ends with ?frequency=New+option")).toBeVisible();

    // The question and the options are written where they stand.
    await options.nth(1).click();
    await inspector.getByLabel("Value in links", { exact: true }).fill("monthly");
    await options.nth(1).locator("span").click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Monthly");
    await page.keyboard.press("Enter");
    await expect(options.nth(1)).toHaveText("Monthly");
    await expect(options.nth(1).locator("input")).toHaveValue("monthly");
    const question = canvas.locator(".studiora-choice-label");
    await question.click();
    await question.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("How often?");
    await page.keyboard.press("Enter");
    await expect(question).toHaveText("How often?");
    await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
    await inspector.getByLabel("Option style", { exact: true }).selectOption({ label: "Separate buttons" });
    await expect(canvas.locator(".studiora-choice")).toHaveClass(/is-choice-separate/);

    await canvas.getByText("Get in touch", { exact: true }).first().click();
    await inspector.getByRole("tab", { name: "Content", exact: true }).click();
    await inspector.getByRole("checkbox", { name: "Send the choices made" }).check();
    await expect(canvas.locator("a.studiora-sends-choices")).toHaveText("Get in touch");
    await expect(page.getByText("All changes saved")).toBeVisible();
  });
});

test("carries what visitors pick, from both kinds of markup", async ({ page }) => {
  const runtime = async (file: string) => {
    const response = await page.request.get(`/__e2e__/${file}`);
    expect(response.ok()).toBe(true);
    return response.text();
  };
  const [css, js] = [await runtime("choice.css"), await runtime("choice.js")];
  const html = `<section><fieldset class="studiora-choice" data-choice="frequency"><legend class="studiora-choice-label">How often?</legend><div class="studiora-options">
      <label class="studiora-option"><input type="radio" name="c1" value="once" checked><span>One-off</span></label>
      <label class="studiora-option"><input type="radio" name="c1" value="monthly"><span>Monthly</span></label></div></fieldset>
    <div class="wp-block-group studiora-choice studiora-name-amount" id="much"><p class="studiora-choice-label">How much?</p><ul class="wp-block-list studiora-options">
      <li class="studiora-value-10">£10</li><li>Other sum</li></ul></div>
    <p><a class="studiora-sends-choices" href="/give?lang=en#form">Give</a></p></section>
    <p><a class="studiora-sends-choices" href="mailto:a@example.com">Write</a><a href="/plain">Plain</a></p>`;
  await page.route("**/visitor*", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><style>${css}</style>${html}<script>${js}</script>` }));
  await page.goto("/visitor");
  const give = page.getByRole("link", { name: "Give" });
  const sent = async () => new URL((await give.getAttribute("href"))!).search + new URL((await give.getAttribute("href"))!).hash;
  expect(await sent()).toBe("?lang=en&frequency=once#form");
  const much = page.getByRole("group", { name: "How much?" });
  await expect(much).toHaveAttribute("id", "much");
  await much.getByRole("radio", { name: "Other sum" }).check();
  await page.getByRole("radio", { name: "One-off" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Monthly" })).toBeChecked();
  expect(await sent()).toBe("?lang=en&frequency=monthly&amount=Other+sum#form");
  await much.locator("label").first().click();
  expect(await sent()).toBe("?lang=en&frequency=monthly&amount=10#form");
  await expect(page.getByRole("link", { name: "Write" })).toHaveAttribute("href", "mailto:a@example.com");
  await expect(page.getByRole("link", { name: "Plain" })).toHaveAttribute("href", "/plain");

  // The page the link opens starts from the answers it carries.
  await page.goto("/visitor?frequency=monthly&amount=10");
  await expect(page.getByRole("radio", { name: "Monthly" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "£10" })).toBeChecked();
});
