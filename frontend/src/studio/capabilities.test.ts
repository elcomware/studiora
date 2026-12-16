import { expect, it } from "vitest";
import { capabilityRows } from "./capabilities";
import type { Doc } from "./doc";

const targets = [
  { id: "first", name: "First", usable: true, capabilities: [
    { feature: "site.language", support: "native" },
    { feature: "site.locales", support: "companion", companion: "Translator" },
    { feature: "site.storefront", support: "none" },
    { feature: "node.contact-form", support: "emulated" },
  ] },
  { id: "second", name: "Second", usable: true, capabilities: [
    { feature: "site.language", support: "none", note: "Set the language on the destination" },
    { feature: "site.storefront", support: "native" },
  ] },
  { id: "planned", name: "Planned", usable: false, capabilities: [
    { feature: "site.direction", support: "native" },
  ] },
];

const project: Doc = {
  schema: 1, revision: 0, meta: { name: "Comparison", version: "1.0.0", description: "", author: "" },
  site: { language: "fr", direction: "rtl", locales: [], storefront: { catalog: "", productFields: [] } },
  tokens: { colors: [], fonts: [], fontSizes: [], contentWidth: "", wideWidth: "", scrollToTop: false,
    base: { background: "", text: "", font: "", lineHeight: "" } },
  parts: null,
  templates: null,
  menus: [],
  pages: [{ id: "home", slug: "home", title: "Home", status: "publish",
    nodes: [{ type: "group", children: [{ type: "contact-form" }] }] }],
};

it("filters to authored settings and nested nodes without claiming missing capabilities are supported", () => {
  const comparison = capabilityRows(project, targets, true);
  expect(comparison.targets.map((target) => target.id)).toEqual(["first", "second"]);
  expect(comparison.rows.map((row) => row.feature)).toEqual(["site.language", "node.contact-form"]);
  expect(comparison.rows[0].cells.map((cell) => cell?.support)).toEqual(["native", "none"]);
  expect(comparison.rows[1].cells.map((cell) => cell?.support)).toEqual(["emulated", undefined]);
});

it("can show configured adapter capabilities even when the design does not use them", () => {
  const comparison = capabilityRows(project, targets, false);
  const languages = comparison.rows.find((row) => row.feature === "site.locales");
  expect(languages?.cells[0]?.companion).toBe("Translator");
  expect(comparison.rows.some((row) => row.feature === "site.direction")).toBe(false);
  expect(comparison.rows.some((row) => row.feature === "site.storefront")).toBe(true);
});

it("only shows the Gallery export row for an explicitly configured gallery", () => {
  const galleryTargets = [{ id: "html", name: "Static HTML", usable: true,
    capabilities: [{ feature: "section.gallery", support: "native" }] }];
  const withGallery: Doc = { ...project, pages: [{ ...project.pages![0],
    nodes: [{ type: "group", props: { sectionCategory: "gallery", sectionFrame: "stack" } }] }] };
  expect(capabilityRows(withGallery, galleryTargets, true).rows).toEqual([]);
  const configured: Doc = { ...withGallery, pages: [{ ...withGallery.pages![0],
    nodes: [{ type: "group", props: { sectionCategory: "gallery", sectionFrame: "stack", galleryLayout: "grid" } }] }] };
  expect(capabilityRows(configured, galleryTargets, true).rows.map(row => row.feature)).toEqual(["section.gallery"]);
});
