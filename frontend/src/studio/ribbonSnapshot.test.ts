import { expect, it, vi } from "vitest";
import type { Command, Tab } from "./Ribbon";
import { reconcileRibbon, runRibbonCommand } from "./ribbonSnapshot";

const graph = (run: () => void, options: Partial<Command> = {}): Tab[] => [{
  id: "elements", label: "Elements", groups: [{
    label: "Text", commands: [{ id: "add-text", label: "Text", icon: "paragraph", run, ...options }],
  }],
}];

it("reuses command presentation on prose edits but dispatches against the latest committed document", () => {
  const stale = vi.fn(), latest = vi.fn();
  let actions = graph(stale);
  const dispatch = (route: Parameters<typeof runRibbonCommand>[1]) => runRibbonCommand(actions, route);
  const first = reconcileRibbon([], actions, dispatch);
  actions = graph(latest);
  const second = reconcileRibbon(first, actions, dispatch);
  expect(second).toBe(first);
  expect(second[0].groups[0].commands[0]).toBe(first[0].groups[0].commands[0]);
  second[0].groups[0].commands[0].run?.();
  expect(latest).toHaveBeenCalledOnce();
  expect(stale).not.toHaveBeenCalled();
  actions = graph(latest, { disabled: "Choose a page first" });
  const disabled = reconcileRibbon(second, actions, dispatch);
  expect(disabled).not.toBe(second);
  expect(disabled[0].groups[0].commands[0].disabled).toBe("Choose a page first");
  first[0].groups[0].commands[0].run?.();
  expect(latest).toHaveBeenCalledOnce();
});

it("drops reusability for new language captions, pressed state and capability changes", () => {
  const run = vi.fn(), dispatch = vi.fn();
  const before = reconcileRibbon([], graph(run, { capability: { target: "Test CMS", support: "none", note: "Original" } }), dispatch);
  const next = reconcileRibbon(before, graph(run, { capability: { target: "Test CMS", support: "none", note: "Original" } }), dispatch);
  expect(next).toBe(before);
  const changed = reconcileRibbon(next, graph(run, { label: "Translated caption", pressed: true, capability: { target: "Test CMS", support: "none", note: "Updated" } }), dispatch);
  expect(changed[0].groups[0].commands[0].capability?.note).toBe("Updated");
  expect(changed[0].groups[0].commands[0].pressed).toBe(true);
  expect(changed[0].groups[0].commands[0].label).toBe("Translated caption");
  expect(changed[0].groups[0]).not.toBe(next[0].groups[0]);
});
