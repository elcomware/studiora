import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";
import { withDesigns, withTools } from "./fixtures/designs";

test.beforeEach(({ page }) => withTools(page));

test("a setting is found by name across the tabs, and changed settings can be shown alone", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "Find a setting");
  const canvas = page.locator("iframe.canvas").contentFrame();
  await canvas.getByRole("heading", { name: "What we do" }).click();
  const inspector = page.locator(".inspector");
  const find = inspector.getByRole("searchbox", { name: "Find a setting" });
  const status = inspector.locator(".inspector-body > [role=status]");
  const changed = inspector.getByRole("button", { name: "Only what is changed" });
  await inspector.getByRole("tab", { name: "Content", exact: true }).click();

  // Found in another tab, inside a folded section, whatever the capitals.
  await find.fill("LETTER sp");
  await expect(status).toHaveText("1 setting found");
  await expect(inspector.locator("#st-letterSpacing")).toBeVisible();
  await expect(inspector.locator("#st-fontWeight")).toBeHidden();
  await inspector.locator("#st-letterSpacing").fill("3");
  await inspector.locator("#st-letterSpacing").press("Enter");
  await expect(canvas.getByRole("heading", { name: "What we do" })).toHaveCSS("letter-spacing", "3px");

  // The search stays while another element is chosen.
  await canvas.locator("p").first().click();
  await expect(find).toHaveValue("LETTER sp");
  await expect(inspector.locator("#st-letterSpacing")).toBeVisible();
  await canvas.getByRole("heading", { name: "What we do" }).click();

  await find.fill("nothing is called this");
  await expect(status).toHaveText("No setting matches.");
  await expect(status).toBeVisible();
  await find.press("Escape");
  await expect(find).toHaveValue("");
  await expect(find).toBeFocused();
  await expect(inspector.getByRole("tab", { name: "Content", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(inspector.locator("#st-letterSpacing")).toBeHidden();

  await changed.click();
  await expect(changed).toHaveAttribute("aria-pressed", "true");
  await expect(inspector.locator("#st-letterSpacing")).toBeVisible();
  await expect(inspector.locator("#st-textTransform")).toBeHidden();
  // Putting it back takes the row away.
  await inspector.locator("#st-letterSpacing").fill("");
  await inspector.locator("#st-letterSpacing").press("Enter");
  await expect(inspector.locator("#st-letterSpacing")).toBeHidden();

  // Going to a tab ends the search and shows everything there again.
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  await expect(changed).toHaveAttribute("aria-pressed", "false");
  await expect(inspector.locator("[data-sifted-out]")).toHaveCount(0);
});

test("a section's picture is set in one place, and a folded section says what it holds", async ({ page }) => {
  await withDesigns(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await createProject(page, "One picture");
  await page.route("https://example.com/**", (route) => route.abort());
  await page.getByRole("tab", { name: "Components", exact: true }).click();
  await page.locator('[data-command="hero-patterns"]').click();
  await page.locator('[data-hero-pattern="cinematic"]').click();
  const inspector = page.locator(".inspector");
  await inspector.getByRole("tab", { name: "Appearance", exact: true }).click();
  const section = (name: string) => inspector.locator("details.property-section").filter({ has: page.locator("summary > span", { hasText: name }) });
  const open = async (name: string) => { if (await section(name).getAttribute("open") === null) await section(name).locator("summary").click(); };
  await open("Picture, slideshow or video");
  await open("Background");

  // Without a picture its size and place have nothing to act on.
  const choice = (name: string) => section("Picture, slideshow or video").getByRole("radio", { name, exact: true });
  await choice("Colour only").check();
  await expect(inspector.locator("#st-backgroundAttachment")).toHaveCount(0);
  await choice("Picture").check();
  const picture = inspector.locator('[id="st-backgroundImage"]');
  await expect(picture).toHaveCount(1);
  await picture.selectOption("__url");
  await section("Picture, slideshow or video").getByLabel("Image web address").fill("https://example.com/room.jpg");
  await expect(inspector.locator("#st-backgroundAttachment")).toBeVisible();
  await inspector.locator("#st-backgroundSize").selectOption("cover");
  await section("Background").locator("summary").click();
  await expect(section("Background").locator("summary em")).toContainText("Fill and crop");

  // One screen size can still have a picture of its own.
  await inspector.locator('[data-breakpoint="mobile"]').click();
  await open("Background");
  await expect(inspector.locator('[id="st-backgroundImage@mobile"]')).toHaveCount(1);
});
