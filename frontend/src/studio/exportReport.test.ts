import { expect, it } from "vitest";
import simple from "../../../starters/designs/simple.json?raw";
import type { Doc } from "./doc";
import { buildExportReport } from "./exportReport";

const project: Doc = JSON.parse(simple);
project.site = { language: "fr", direction: "rtl" };
project.pages![0].nodes = [{ type: "image" }, { type: "image" }];

it("groups equal reports without losing the names and paths of affected content", () => {
  const report = buildExportReport(project, [], [
    { path: "page:home/0", message: "Choose a picture.", code: "missing-picture", blocking: true },
    { path: "page:home/1", message: "Choose a picture.", code: "missing-picture", blocking: true },
    { path: "page:about", message: "This page is not installed.", disposition: "omitted" },
    { path: "target:test", message: "Set up the destination." },
  ]);
  expect(report.setup).toHaveLength(2);
  expect(report.setup[0]).toMatchObject({
    count: 2,
    locations: [
      { owner: "Home", node: "image", path: "page:home/0", canJump: true },
      { owner: "Home", node: "image", path: "page:home/1", canJump: true },
    ],
  });
  expect(report.omitted[0].locations[0]).toMatchObject({ owner: "About", path: "page:about", canJump: true });
});

it("only calls authored native features working when the target has no related report", () => {
  const report = buildExportReport(project, [
    { feature: "site.language", support: "native" },
    { feature: "site.direction", support: "native" },
    { feature: "site.storefront", support: "native" },
    { feature: "node.image", support: "native" },
  ], [
    { path: "site.direction", message: "Set direction after installation." },
    { path: "page:home/0", message: "Choose a picture.", blocking: true },
  ]);
  expect(report.works).toEqual(["site.language"]);
});

it("keeps what only changes shape apart from what is left out and from tasks", () => {
  const report = buildExportReport(project, [], [
    { path: "page:home/0", message: "Shown as a list.", code: "tabs-theme-runtime", disposition: "fallback" },
    { path: "page:home/1", message: "Install the add-on.", code: "form-delivery-plugin" },
    { path: "page:about", message: "Not installed.", code: "theme-only", disposition: "omitted" },
  ]);
  expect([report.differs, report.setup, report.omitted].map((list) => list.map((entry) => entry.issue.message)))
    .toEqual([["Shown as a list."], ["Install the add-on."], ["Not installed."]]);
});
