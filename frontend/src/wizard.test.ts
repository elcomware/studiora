import { describe, expect, it } from "vitest";
import { canAdvance, initialWizard, wizardReducer, type WizardState } from "./wizard";

const run = (s: WizardState, ...actions: Parameters<typeof wizardReducer>[1][]) =>
  actions.reduce(wizardReducer, s);

describe("new project wizard", () => {
  const atName = run(initialWizard, { type: "next" });

  it("starts by asking what you are building", () => {
    expect(initialWizard.step).toBe("kind");
    expect(atName.step).toBe("name");
  });

  it("does not advance past an empty name", () => {
    expect(run(atName, { type: "next" }).step).toBe("name");
    expect(run(atName, { type: "setName", name: "   " }, { type: "next" }).step).toBe("name");
  });

  it("switching to a plugin picks the plugin starter, and back again", () => {
    const plugin = run(initialWizard, { type: "setKind", kind: "plugin" });
    expect(plugin.starterId).toBe("wp-block-plugin");
    expect(run(plugin, { type: "setKind", kind: "theme" }).starterId).toBe("blank");
    const custom = run(initialWizard, { type: "setStarter", starterId: "simple" }, { type: "setKind", kind: "site" });
    expect(custom.starterId).toBe("simple");
  });

  it("walks kind -> name -> target -> starter -> folder and back", () => {
    const s = run(
      atName,
      { type: "setName", name: "Acme" },
      { type: "next" },
      { type: "next" },
      { type: "setStarter", starterId: "simple" },
      { type: "next" },
    );
    expect(s.step).toBe("folder");
    expect(canAdvance(s)).toBe(false);
    expect(canAdvance(run(s, { type: "setFolder", parentDir: "/sites" }))).toBe(true);
    expect(run(s, { type: "next" }).step).toBe("folder");
    expect(run(s, { type: "back" }).step).toBe("starter");
    expect(run(s, { type: "reset" })).toEqual(initialWizard);
  });

  it("needs a target to continue", () => {
    const s = run(atName, { type: "setName", name: "Acme" }, { type: "next" }, { type: "setTarget", target: "" });
    expect(s.step).toBe("target");
    expect(canAdvance(s)).toBe(false);
    expect(canAdvance(run(s, { type: "setTarget", target: "html" }))).toBe(true);
  });
});
