import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { clickRibbonCommand } from "./fixtures/ribbon";
import { withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

// WebKit's window sends no events from the canvas, so clicks take another way in.
for (const [engine, userAgent] of [
  ["Chromium", undefined],
  ["WebKit", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15"],
] as const) test.describe(engine, () => {
  test.setTimeout(25_000);
  test.use(userAgent ? { userAgent } : {});
  test("builds a form, writes on the page and says where answers go", async ({ page }) => {
    await page.goto("/");
    await createProject(page, `Form ${engine}`);
    await page.getByRole("tab", { name: "Elements", exact: true }).click();
    await clickRibbonCommand(page, "insert-form", "Text");
    const canvas = page.frameLocator("iframe").first();
    const inspector = page.locator(".inspector");
    const questions = canvas.locator(".studiora-form .studiora-field-label");
    const before = await questions.count();
    expect(before).toBeGreaterThan(0);

    const kinds = inspector.getByRole("group", { name: "Kind of the new question" });
    await inspector.getByRole("button", { name: "Add question", exact: true }).click();
    await kinds.getByRole("button", { name: "Phone number" }).click();
    await expect(kinds).toHaveCount(0);
    await expect(questions).toHaveCount(before + 1);
    await expect(canvas.locator(".is-field-phone input")).toHaveAttribute("type", "tel");
    // The new question is open, and passes the one above as easily as a closed one.
    const grip = inspector.getByRole("button", { name: "Reorder Phone" });
    await expect(inspector.getByLabel(`Text of question ${before + 1}`, { exact: true })).toBeVisible();
    const drag = async (by: number) => {
      await grip.scrollIntoViewIfNeeded();
      const box = (await grip.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + by, { steps: 5 });
      await page.mouse.up();
    };
    await drag(-26);
    await expect(questions.nth(before - 1)).toHaveText("Phone");
    await drag(26);
    await expect(questions.nth(before)).toHaveText("Phone");
    await inspector.getByRole("button", { name: "Move Phone earlier" }).click();
    await expect(questions.nth(before - 1)).toHaveText("Phone");
    // The moved question is still the open one, with all its settings.
    await expect(inspector.getByLabel(`Text of question ${before}`, { exact: true })).toHaveValue("Phone");
    await inspector.getByLabel("Help below the field", { exact: true }).fill("With the country code");
    await expect(canvas.locator(".is-field-phone")).toContainText("With the country code");
    await inspector.getByLabel("Kind of answer", { exact: true }).selectOption({ label: "Number" });
    await expect(canvas.locator(".is-field-number input")).toHaveCount(1);
    await inspector.getByLabel("Kind of answer", { exact: true }).selectOption({ label: "Phone number" });

    await inspector.locator('[data-row="0"] [data-part="name"]').click();
    await inspector.getByLabel("Text of question 1", { exact: true }).fill("Your full name");
    await expect(questions.first()).toHaveText("Your full name");
    await inspector.getByRole("button", { name: "Add question", exact: true }).click();
    await kinds.getByRole("button", { name: "Choice of options" }).click();
    await expect(canvas.locator(".studiora-form .studiora-option")).toHaveCount(2);

    // Both destinations are explained, and a wrong address stays out of the design.
    await expect(inspector.getByText("stores nothing")).toBeVisible();
    const email = inspector.getByLabel("Your email address", { exact: true });
    await email.fill("hello@");
    await expect(inspector.getByRole("alert")).toContainText("name@example.org");
    await email.fill("hello@example.org");
    await expect(email).toHaveAttribute("aria-invalid", "false");

    // Words are written where they stand, and a question has its own settings.
    const label = canvas.locator(".is-field-phone .studiora-field-label");
    await label.click();
    await expect(inspector.getByRole("checkbox", { name: "An answer is required" })).not.toBeChecked();
    await inspector.getByRole("checkbox", { name: "An answer is required" }).check();
    await expect(canvas.locator(".is-field-phone")).toHaveClass(/is-required/);
    await label.click();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("Mobile");
    await page.keyboard.press("Enter");
    await expect(label).toHaveText("Mobile");
    await inspector.getByRole("button", { name: "All questions and delivery…" }).click();
    await expect(email).toHaveValue("hello@example.org");
    await expect(page.getByText("All changes saved")).toBeVisible();
  });
});

test("puts the answers of a static form in the visitor's email", async ({ page }) => {
  const response = await page.request.get("/__e2e__/form.js");
  expect(response.ok()).toBe(true);
  // The address is only written down: a browser has no page for it.
  const js = (await response.text()).replace("location.href =", "window.sent =");
  expect(js).toContain("window.sent =");
  const html = `<form class="studiora-form-body" action="mailto:hello@example.org" data-subject="Sign up & more">
    <div class="studiora-field"><label class="studiora-field-label" for="f1">Name</label><input id="f1" required></div>
    <div class="studiora-field"><label class="studiora-field-label" for="f2">Message</label><textarea id="f2"></textarea></div>
    <div class="studiora-field"><input type="checkbox" id="f3"><label class="studiora-field-label" for="f3">I agree</label></div>
    <div class="studiora-field"><label class="studiora-field-label" for="f4">Phone</label><input id="f4" type="tel"></div>
    <fieldset class="studiora-choice"><legend class="studiora-choice-label">How often?</legend>
      <label><input type="radio" name="c" value="Once">Once</label><label><input type="radio" name="c" value="Monthly">Monthly</label></fieldset>
    <button>Send</button></form>`;
  await page.route("**/visitor", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><meta charset="utf-8">${html}<script>${js}</script>` }));
  await page.goto("/visitor");
  const sent = () => page.evaluate(() => (window as unknown as { sent?: string }).sent);
  await page.getByRole("button", { name: "Send" }).click();
  expect(await sent()).toBeUndefined();
  await page.getByLabel("Name").fill("Ada & Co");
  await page.getByLabel("Message").fill("One\nTwo");
  await page.getByLabel("I agree").check();
  await page.getByLabel("Monthly").check();
  await page.getByRole("button", { name: "Send" }).click();
  const link = new URL((await sent())!);
  expect(link.pathname).toBe("hello@example.org");
  expect(link.searchParams.get("subject")).toBe("Sign up & more");
  expect(link.searchParams.get("body")).toBe("Name: Ada & Co\r\nMessage:\r\nOne\r\nTwo\r\n\r\nI agree: ✓\r\nPhone: –\r\nHow often? Monthly");
});
