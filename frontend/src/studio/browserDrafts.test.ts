import { expect, it } from "vitest";
import protectedSchemas from "../../../internal/domain/design/editor_tray.go?raw";
import { maxReadableDraftSchema, draftPrefix, readBrowserDrafts, writeBrowserDraft } from "./browserDrafts";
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

it("recovers supported versioned drafts without deleting future or malformed data", () => {
  const storage = memory(), p = draftPrefix("/one","versioned");
  for (const schema of [1,13,15,maxReadableDraftSchema,maxReadableDraftSchema + 1,0,1.5]) {
    writeBrowserDraft(storage,p+schema,{...design,schema});
  }
  expect(readBrowserDrafts(storage,p).map(entry => entry.doc.schema).sort((a,b)=>a-b)).toEqual([1,13,15,maxReadableDraftSchema]);
  expect(storage.length).toBe(7);
  expect(storage.getItem(p + (maxReadableDraftSchema + 1))).toContain(`"schema":${maxReadableDraftSchema + 1}`);
});


it("recovers schema 17 with the authored divider colour and leaves newer bytes alone", () => {
  const storage = memory();
  const prefix = draftPrefix("/one", "fixed-divider");
  const doc: Doc = { ...design, schema: 17, pages: [{
    id: "home", slug: "home", title: "Home", status: "publish",
    nodes: [{ type: "separator", props: { dividerKind: "line", dividerFixedColor: "#2c3c76" } }],
  }] };
  writeBrowserDraft(storage, prefix + "current", doc);
  writeBrowserDraft(storage, prefix + "future", { ...doc, schema: maxReadableDraftSchema + 1 });
  const future = storage.getItem(prefix + "future");
  expect(readBrowserDrafts(storage, prefix).map(draft => [draft.key, draft.doc])).toEqual([[prefix + "current", doc]]);
  expect(storage.getItem(prefix + "future")).toBe(future);
});

it("matches the Go readable schema ceiling", () => {
  const symbol = /^const MaxReadableSchemaVersion = (\w+)$/m.exec(protectedSchemas)?.[1];
  expect(symbol).toBeTruthy();
  const goCeiling = protectedSchemas.match(new RegExp(`^const ${symbol} = ([0-9]+)$`, "m"))?.[1];
  expect(maxReadableDraftSchema).toBe(Number(goCeiling));
});
