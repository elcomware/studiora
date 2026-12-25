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

    await inspector.getByLabel("Kind of the new question").selectOption({ label: "Phone number" });
    await inspector.getByRole("button", { name: "Add question", exact: true }).click();
    await expect(questions).toHaveCount(before + 1);
    await expect(canvas.locator(".is-field-phone input")).toHaveAttribute("type", "tel");
    await inspector.getByRole("button", { name: "Move Phone earlier" }).click();
    await expect(questions.nth(before - 1)).toHaveText("Phone");
    await inspector.getByLabel("Text of question 1", { exact: true }).fill("Your full name");
    await expect(questions.first()).toHaveText("Your full name");
    await inspector.getByLabel("Kind of the new question").selectOption({ label: "Choice of options" });
    await inspector.getByRole("button", { name: "Add question", exact: true }).click();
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
