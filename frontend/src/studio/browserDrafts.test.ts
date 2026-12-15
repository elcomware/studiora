import { expect, it } from "vitest";
import { draftPrefix, readBrowserDrafts, writeBrowserDraft } from "./browserDrafts";
import type { Doc } from "./doc";

const design = { schema: 1, revision: 7, meta: {}, tokens: {}, pages: null } as Doc;

function memory() {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    key: (i: number) => [...data.keys()][i] ?? null,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

it("keeps separate drafts for each project and each browser tab", () => {
  const storage = memory();
  const first = draftPrefix("/one", "same-id");
  const second = draftPrefix("/two", "same-id");
  writeBrowserDraft(storage, first + "first-tab", design);
  writeBrowserDraft(storage, first + "second-tab", { ...design, revision: 8 });
  writeBrowserDraft(storage, second + "first-tab", design);
  expect(readBrowserDrafts(storage, first).map((draft) => draft.doc.revision).sort()).toEqual([7, 8]);
  expect(readBrowserDrafts(storage, second)).toHaveLength(1);
});

it("leaves malformed draft records untouched", () => {
  const storage = memory();
  const prefix = draftPrefix("/one", "project");
  storage.setItem(prefix + "unreadable", "{");
  writeBrowserDraft(storage, prefix + "readable", design);
  expect(readBrowserDrafts(storage, prefix).map((draft) => draft.key)).toEqual([prefix + "readable"]);
  expect(storage.getItem(prefix + "unreadable")).toBe("{");
});
