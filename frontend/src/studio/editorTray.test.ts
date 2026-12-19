import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it } from "vitest";
import { getNode, insert, maxReadableDesignSchema, setProp, type DNode, type Doc } from "./doc";
import { makeSection } from "./sectionCatalog";
import { planParkHeroBody, planRestoreHeldBody } from "./editorTray";

function ready() {
  const doc = JSON.parse(simple) as Doc;
  const page = doc.pages![0];
  const hero = makeSection(doc, page.id, "hero", "stack", "multiple", "form");
  hero.children![1].props = { ...hero.children![1].props, anchor: "kept-form", background: "#204066" };
  hero.children![1].children![0].props!.submitLabel = "Our actual registration form";
  hero.children!.push({ type: "paragraph", props: { text: "Unrelated visible addition" } });
  return { ...insert(doc, `page:${page.id}`, hero)!, pageId: page.id };
}

describe("private text tray transaction planning", () => {
  it("parks a byte-equivalent authored body without publishing it or replacing other slots", () => {
    const { doc, path, pageId } = ready();
    const original = getNode(doc, path)!;
    const originalSnapshot = JSON.stringify(doc);
    const next = planParkHeroBody(doc, path, original, "slider", "held-a")!;
    expect(next.schema).toBe(2);
    expect(next.editorTray).toEqual([{ id: "held-a", pageId, body: original.children![1] }]);
    expect(next.editorTray![0].body).toBe(original.children![1]);
    expect(getNode(next, path)?.children?.[0]).toBe(original.children![0]);
    expect(getNode(next, path)?.children?.[1]?.children?.[0]?.type).toBe("slideshow");
    expect(getNode(next, path)?.children?.[2]).toBe(original.children![2]);
    expect(getNode(next, path)?.children?.[3]).toBe(original.children![3]);
    expect(JSON.stringify(next.pages)).not.toContain("Our actual registration form");
    expect(JSON.stringify(doc)).toBe(originalSnapshot);
  });

  it("keeps an existing readable schema when parking and restoring, but refuses unknown formats", () => {
    const { doc, path, pageId } = ready();
    const original = getNode(doc, path)!;
    for (const schema of [3, 17, maxReadableDesignSchema]) {
      const current = { ...doc, schema };
      const parked = planParkHeroBody(current, path, original, "text", "held-newer");
      expect(parked?.schema).toBe(schema);
      expect(parked?.editorTray?.map(entry => entry.body)).toEqual([original.children![1]]);
      const stored = JSON.parse(JSON.stringify(parked)) as Doc;
      const storedPage = stored.pages!.find(p => p.id === pageId)!;
      const restored = planRestoreHeldBody(stored, storedPage, "held-newer");
      expect(restored?.schema).toBe(schema);
      expect(restored?.editorTray).toEqual([]);
      expect(JSON.stringify(restored?.pages).match(/Our actual registration form/g)).toHaveLength(1);
      const future = { ...stored, schema: maxReadableDesignSchema + 1 };
      expect(planRestoreHeldBody(future, storedPage, "held-newer")).toBeNull();
    }
    expect(planParkHeroBody({ ...doc, schema: maxReadableDesignSchema + 1 }, path, original, "text", "held-newer")).toBeNull();
    expect(planParkHeroBody({ ...doc, schema: 0 }, path, original, "text", "held-newer")).toBeNull();
  });

  it("leaves stale, duplicate, media-bearing or unchanged variations untouched", () => {
    const { doc, path } = ready();
    const original = getNode(doc, path)!;
    expect(planParkHeroBody(setProp(doc,path,"sectionFrame","band"), path, original, "slider", "held-a")).toBeNull();
    expect(planParkHeroBody(doc,path,original,"form","held-a")).toBeNull();
    expect(planParkHeroBody(doc,path,original,"slider","invalid id")).toBeNull();
    const body = original.children![1];
    for (const media of [
      { type:"image", props:{ src:"assets/risk.webp" } },
      { type:"button", props:{ text:"A local file", url:"/asset%73/risk.webp" } },
    ]) {
      body.children!.push(media);
      expect(planParkHeroBody(doc,path,original,"text","held-a")).toBeNull();
      body.children!.pop();
    }
    original.children!.push(body);
    expect(planParkHeroBody(doc,path,original,"slider","held-a")).toBeNull();
  });

  it("restores on the owning page only, preserves the complete body and detects anchor conflicts", () => {
    const { doc, path, pageId } = ready();
    const original = getNode(doc, path)!;
    const next = planParkHeroBody(doc,path,original,"text","held-a")!;
    const page = next.pages!.find(p => p.id===pageId)!;
    const conflict = insert(next,`page:${pageId}`, { type:"paragraph", props:{ anchor:"kept-form", text:"New owner" } })!.doc;
    expect(planRestoreHeldBody(conflict, conflict.pages!.find(p=>p.id===pageId)!, "held-a")).toBeNull();
    expect(conflict.editorTray).toHaveLength(1);
    const other = next.pages!.find(p => p.id!==pageId);
    expect(other).toBeDefined();
    expect(planRestoreHeldBody(next, other!, "held-a")).toBeNull();
    expect(planRestoreHeldBody(next, { ...page }, "held-a")).toBeNull();
    const restored = planRestoreHeldBody(next,page,"held-a")!;
    expect(restored.schema).toBe(2);
    expect(restored.editorTray).toHaveLength(0);
    const restoredNodes = restored.pages!.find(p=>p.id===pageId)!.nodes!;
    const body: DNode = restoredNodes[restoredNodes.length - 1];
    expect(body.props?.sectionSlot).toBeUndefined();
    expect(body.props).toMatchObject({anchor:"kept-form",background:"#204066"});
    expect(body.children).toBe(original.children![1].children);
    expect(JSON.stringify(restored.pages).match(/Our actual registration form/g)).toHaveLength(1);
    expect(next.editorTray).toHaveLength(1);
  });
});
