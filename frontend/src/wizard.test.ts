import { describe, expect, it } from "vitest";
import { canCreateProject, initialWizard, projectChoices } from "./wizard";

const choices = [
  { id: "wordpress", status: "available", kinds: ["site", "theme", "plugin"] },
  { id: "html", status: "available", kinds: ["site"] },
  { id: "drupal", status: "available", kinds: ["theme"] },
  { id: "joomla", status: "planned", kinds: ["site"] },
];
const starters = [
  { id: "blank", kinds: ["site", "theme"] },
  { id: "simple", kinds: ["site", "theme"] },
  { id: "wp-block-plugin", kinds: ["plugin"], targets: ["wordpress"] },
];

describe("new project choices", () => {
  it("starts a blank website with WordPress as the preview platform", () => {
    const pick = projectChoices(initialWizard, choices, starters);
    expect(pick.target?.id).toBe("wordpress");
    expect(pick.starter?.id).toBe("blank");
    expect(pick.forKind.map((target) => target.id)).toEqual(["wordpress", "html", "joomla"]);
  });

  it("requires both a meaningful name and destination", () => {
    expect(canCreateProject(initialWizard)).toBe(false);
    expect(canCreateProject({ ...initialWizard, name: "   ", parentDir: "/sites" })).toBe(false);
    expect(canCreateProject({ ...initialWizard, name: "Northline", parentDir: "  " })).toBe(false);
    expect(canCreateProject({ ...initialWizard, name: "Northline", parentDir: "/sites" })).toBe(true);
    expect(canCreateProject({ ...initialWizard, name: "a".repeat(81), parentDir: "/sites" })).toBe(false);
  });

  it("resolves the target and starter together when switching to a plugin", () => {
    const pick = projectChoices({ ...initialWizard, kind: "plugin", target: "html", starterId: "simple" }, choices, starters);
    expect(pick.target?.id).toBe("wordpress");
    expect(pick.starter?.id).toBe("wp-block-plugin");
    expect(pick.fitting.map((item) => item.id)).toEqual(["wp-block-plugin"]);
  });

  it("never selects a planned target and keeps supported choices", () => {
    const planned = projectChoices({ ...initialWizard, target: "joomla" }, choices, starters);
    expect(planned.target?.id).toBe("wordpress");
    const portable = projectChoices({ ...initialWizard, target: "html", starterId: "simple" }, choices, starters);
    expect(portable.target?.id).toBe("html");
    expect(portable.starter?.id).toBe("simple");
  });

  it("has no valid defaults when the requested kind is unavailable", () => {
    const pick = projectChoices({ ...initialWizard, kind: "plugin" }, choices.filter((item) => item.id !== "wordpress"), starters);
    expect(pick.target).toBeUndefined();
    expect(pick.starter).toBeUndefined();
  });
});
