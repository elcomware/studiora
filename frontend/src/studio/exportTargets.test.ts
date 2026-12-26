import { expect, it } from "vitest";
import simple from "../../../starters/designs/simple.json?raw";
import type { TargetChoice } from "../api";
import type { Doc } from "./doc";
import { exportArrivals, exportScope } from "./exportTargets";

const doc: Doc = JSON.parse(simple);
const target = (over: object) => ({ id: "drupal", name: "Drupal", description: "", status: "available", usable: true, live: false, home: false,
  capabilities: [{ feature: "tokens.colors", support: "emulated" }, { feature: "node.paragraph", support: "none" }, { feature: "node.menu", support: "none" }],
  ...over }) as unknown as TargetChoice;
const states = (rows: ReturnType<typeof exportArrivals>) => Object.fromEntries(rows.map(({ part, state }) => [part.slice(11), state]));

it("says what stays behind, from the features the exporter declares", () => {
  expect(states(exportArrivals(target({}), "site", doc))).toEqual({ Design: "in", Pages: "out", Menus: "out", Live: "nolive" });
});

it("never promises a part the exporter does not describe", () => {
  expect(states(exportArrivals(target({ capabilities: [] }), "site", doc))).toEqual({ Design: "out", Pages: "out", Menus: "out", Live: "nolive" });
});

it("names the add-on a form needs, and keeps a theme project's pages out", () => {
  const forms = { ...doc, pages: [{ ...doc.pages![0], nodes: [{ type: "form" }] }] } as Doc;
  const wordpress = target({ id: "wordpress", live: true, home: true, capabilities: [
    { feature: "tokens.colors", support: "native" }, { feature: "node.paragraph", support: "native" },
    { feature: "node.menu", support: "emulated" }, { feature: "node.form", support: "companion", companion: "Studiora Contact" }] });
  const rows = exportArrivals(wordpress, "theme", forms);
  expect(states(rows)).toEqual({ Design: "in", Pages: "out", Menus: "in", Forms: "addon", Live: "live" });
  expect(rows.find(({ state }) => state === "addon")?.addon).toBe("Studiora Contact");
});

it("calls a planned destination unavailable, whatever its own note says", () => {
  expect(exportScope(target({ id: "joomla", status: "planned", usable: false, reason: "Planned for M9" }), "site", (key) => key)).toBe("export.scopePlanned");
});
