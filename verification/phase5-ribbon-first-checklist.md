# Phase 5 first slice: authoring ribbon Implementation Plan

> Execute the ordered owner plan in place, with a red actual browser test before production code.

Goal: An author sees three independent permanent authoring tabs without losing selection or command shortcuts. Spec: docs/adr/0016-tool-led-ribbon.md and verification/phase5-owner-wishes-start.md on the implementation-log branch.

- [x] Confirm existing role surface: the Studio application's Ribbon tablist uses named tabs, one fixed tabpanel, responsive groups, shared roving keys and current translated labels. Container already exists. Components currently reads Insert. Existing Wave divider is a native separator but appears beside a decorative shape gallery.
- [x] Reuse existing tab, compact group/overflow, keyboard and Inspector patterns from Ribbon.tsx and fixtures/ribbon.ts; do not change styling or create new UI components for this change. Keep internal tab route insert and all stable command IDs. Components/Composants is the label. Components hosts prefab/structured content, Elements hosts the native divider, Container owns layout/nesting; no duplicate visible route.
- [ ] Write red in ribbon-taxonomy.spec.ts: no Insert tab, Components has table/Form/shape/prefab but no heading/Wave divider. Elements has native Wave; Container unchanged. Confirm expected failure before code.
- [ ] Move command group, labels and localized search captions in tabs.ts and i18n/ribbon.ts; preserve existing strict suites by updating only obsolete expected captions/locations and add 1024 French actual command reach. No new CSS tokens, commands, dependencies or serialized schema.
- [ ] Verify against checklist using actual browser entry point, full regression and exact native/stock gates. Confirm content, IDs, tabs, narrow overflow and captions; author self-check, no separate reviewer authorized. Stable controls still reach at 1366 and 1920 and contextual selection obeys ADR.


First test diff only; apply on exact verified branch:

diff --git a/frontend/e2e/ribbon-taxonomy.spec.ts b/frontend/e2e/ribbon-taxonomy.spec.ts
index dd30217..afe5868 100644
--- a/frontend/e2e/ribbon-taxonomy.spec.ts
+++ b/frontend/e2e/ribbon-taxonomy.spec.ts
@@ -2,7 +2,7 @@ import { expect, test } from "@playwright/test";
 import { clickRibbonCommand } from "./fixtures/ribbon";
 import { createProject } from "./fixtures/create-project";
 
-test("finds basic elements, ready-made inserts, and semantic layout boxes in separate tabs", async ({ page }) => {
+test("keeps individual elements, reusable components, and semantic layout in distinct tabs", async ({ page }) => {
   await page.goto("/");
   await createProject(page, "Ribbon Taxonomy");
   const tabs = page.getByRole("tablist", { name: "Ribbon" });
@@ -11,10 +11,12 @@ test("finds basic elements, ready-made inserts, and semantic layout boxes in sep
   await tabs.getByRole("tab", { name: "Elements", exact: true }).click();
   await expect(panel.getByRole("button", { name: "Add Heading", exact: true })).toBeVisible();
   await expect(panel.getByRole("button", { name: "Add Table", exact: true })).toHaveCount(0);
-  await tabs.getByRole("tab", { name: "Insert", exact: true }).click();
+  await expect(tabs.getByRole("tab", { name: "Insert", exact: true })).toHaveCount(0);
+  await tabs.getByRole("tab", { name: "Components", exact: true }).click();
   await expect(panel.getByRole("button", { name: "Add Table", exact: true })).toBeVisible();
   await expect(panel.getByRole("button", { name: "Hero patterns…", exact: true })).toBeVisible();
   await expect(panel.getByRole("button", { name: "Add Heading", exact: true })).toHaveCount(0);
+  await expect(panel.locator('[data-command="wave-divider"]')).toHaveCount(0);
   await panel.getByRole("button", { name: "Shapes…", exact: true }).click();
   const shapes = page.getByRole("dialog", { name: "Shapes" });
   await shapes.getByRole("button", { name: "Wave", exact: true }).click();
@@ -44,8 +46,8 @@ test("inserts a native Wave divider distinct from the decorative glyph", async (
   await createProject(page, "Wave Divider");
   const shell = page.locator("iframe.canvas");
   const canvas = shell.contentFrame();
-  await page.getByRole("tab", { name: "Insert", exact: true }).click();
-  await clickRibbonCommand(page, "wave-divider", "Shapes");
+  await page.getByRole("tab", { name: "Elements", exact: true }).click();
+  await clickRibbonCommand(page, "wave-divider", "Dividers");
   const wave = canvas.locator("hr.is-style-wave");
   await expect(wave).toHaveCSS("clip-path", /^polygon/);
   const inspector = page.getByRole("complementary", { name: "Inspector" });
