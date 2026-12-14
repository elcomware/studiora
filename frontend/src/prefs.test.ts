import { describe, expect, it } from "vitest";
import { defaultPrefs, getPrefs, parsePrefs, setPrefs } from "./prefs";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe("preferences", () => {
  it("start from the defaults", () => {
    expect(getPrefs(memory())).toEqual(defaultPrefs);
  });
  it("keep what is set and survive a reload", () => {
    const s = memory();
    setPrefs({ autosaveMs: 1500, rulers: false }, s);
    expect(getPrefs(s)).toEqual({ ...defaultPrefs, autosaveMs: 1500, rulers: false });
  });
  it("persists a supported interface locale without mutating other preferences", () => {
    const s = memory();
    setPrefs({ interfaceLocale: "fr" }, s);
    expect(getPrefs(s)).toEqual({ ...defaultPrefs, interfaceLocale: "fr" });
    expect(parsePrefs('{"interfaceLocale":"fr-CA"}').interfaceLocale).toBe("en");
  });
  it("persists the ribbon display without changing project or interface preferences", () => {
    const s = memory();
    setPrefs({ ribbonCollapsed: true }, s);
    expect(getPrefs(s)).toEqual({ ...defaultPrefs, ribbonCollapsed: true });
    expect(parsePrefs('{"ribbonCollapsed":"true"}').ribbonCollapsed).toBe(false);
  });
  it("ignore damaged, unknown and out-of-range values", () => {
    expect(parsePrefs("{not json")).toEqual(defaultPrefs);
    expect(parsePrefs(JSON.stringify({ autosaveMs: 5, rulers: "no", extra: 1 }))).toEqual(defaultPrefs);
    const s = memory();
    setPrefs({ autosaveMs: 42 }, s);
    expect(getPrefs(s).autosaveMs).toBe(defaultPrefs.autosaveMs);
  });
});
