import { expect, test } from "@playwright/test";
import { createProject } from "./fixtures/create-project";

const check = "**/call/1838017786";
const start = "**/call/398169718";

test("reports missing preview software separately from complete runtime details", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Preview setup help");
  const details = 'node: found "v22"; docker: executable not found';
  await page.route(check, route => route.fulfill({ json: {
    ok: false,
    problem: { code: "runtime-required", details, tools: ["Node.js 24.18.0+", "Docker"] },
    message: details,
  } }));
  let starts = 0;
  await page.route(start, route => {
    starts++;
    return route.fulfill({ status: 500, json: { message: "Unexpected preview start" } });
  });
  await page.locator(".quickbar").getByRole("button", { name: "Live preview", exact: true }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Live preview needs setup");
  await expect(alert).toContainText("Install or start a supported preview tool");
  await expect(alert).toContainText("Supported tools: Node.js 24.18.0+ or Docker.");
  await expect(alert.getByText("Technical details", { exact: true })).toBeVisible();
  await alert.getByText("Technical details", { exact: true }).click();
  await expect(alert.locator("pre")).toHaveText(details);
  expect(starts).toBe(0);
});

test("a download that stopped points to the internet connection", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Preview without internet");
  await page.route(check, route => route.fulfill({ json: { ok: true } }));
  const details = "Prepare WordPress for the live preview: the first live preview needs an internet connection to download WordPress";
  await page.route(start, route => route.fulfill({ status: 422, json: { message: details } }));
  await page.locator(".quickbar").getByRole("button", { name: "Live preview", exact: true }).click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Check your internet connection and try again.");
  await alert.getByText("Technical details", { exact: true }).click();
  await expect(alert.locator("pre")).toContainText(details);
});

test("does not start a preview download until the author accepts; Later is safe", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Preview download consent");
  await page.route(check, route => route.fulfill({ json: {
    ok: true, preparation: { kind: "download", approximateBytes: 22_000_000 },
  } }));
  let starts = 0;
  await page.route(start, route => {
    starts++;
    return route.fulfill({ json: { state: "running", url: "http://127.0.0.1:9999/" } });
  });
  const run = page.locator(".quickbar").getByRole("button", { name: "Live preview", exact: true });
  const pending = page.getByRole("dialog", { name: "Download for live preview", exact: true });
  await run.click();
  await expect(pending).toContainText(/about 22 MB/i);
  expect(starts).toBe(0);
  await pending.getByRole("button", { name: "Later", exact: true }).click();
  await expect(pending).toBeHidden();
  await expect(run).toBeEnabled();
  expect(starts).toBe(0);
  await run.click();
  await expect(pending).toBeVisible();
  await pending.getByRole("button", { name: "Download now", exact: true }).click();
  await expect(pending).toBeHidden();
  await expect.poll(() => starts).toBe(1);
});

test("French localized guidance preserves diagnostics and never guesses an unknown download size", async ({ page }) => {
  await page.goto("/");
  await createProject(page, "Aperçu en français");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Preferences/ }).click();
  await page.getByLabel("Interface language").selectOption("fr");
  await page.getByRole("dialog", { name: "Préférences" }).getByRole("button", { name: "Fermer" }).click();
  const details = "node: executable not found; docker: not running";
  let prepared = false;
  await page.route(check, route => route.fulfill({ json: prepared
    ? { ok: true, preparation: { kind: "download" } }
    : { ok: false, problem: { code: "runtime-required", details } } }));
  const run = page.getByRole("button", { name: "Aperçu en direct", exact: true });
  await run.click();
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("L’aperçu en direct doit être configuré");
  await expect(alert).toContainText("Installez ou démarrez un outil d’aperçu pris en charge");
  await alert.getByText("Détails techniques", { exact: true }).click();
  await expect(alert.locator("pre")).toHaveText(details);
  prepared = true;
  await run.click();
  const pending = page.getByRole("dialog", { name: "Téléchargement pour l’aperçu en direct", exact: true });
  await expect(pending).toContainText("La taille totale du téléchargement est inconnue.");
  await pending.getByRole("button", { name: "Plus tard", exact: true }).click();
  await expect(pending).toHaveCount(0);
});
