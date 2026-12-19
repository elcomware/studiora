import simple from "../../../starters/designs/simple.json?raw";
import { describe, expect, it, vi } from "vitest";
import type { Doc } from "./doc";
import { commitTrayPlan } from "./trayCommit";

function state() {
  const original = JSON.parse(simple) as Doc;
  const plan: Doc = { ...original, schema: 2, editorTray: [{ id:"held-a", pageId:"home",
    body:{type:"group",props:{sectionSlot:"body"},children:[{type:"paragraph",props:{text:"Keep my private words"}}]} }] };
  const stored = { ...plan, revision: original.revision+1 };
  return { original, plan, stored };
}

describe("durable tray proposal acknowledgement", () => {
  it("does not write a stale plan or a plan with an unrelated revision", async () => {
    const {original,plan}=state();
    const write=vi.fn(), read=vi.fn();
    expect(await commitTrayPlan(original,plan,{current:()=>({...original}),write,read})).toEqual({kind:"changed"});
    expect(await commitTrayPlan(original,{...plan,revision:99},{current:()=>original,write,read})).toEqual({kind:"changed"});
    expect(write).not.toHaveBeenCalled();
  });

  it("returns only the exact persisted revision and does not read when acknowledged", async () => {
    const {original,plan,stored}=state();
    const write=vi.fn(async()=>({saved:true,design:stored})), read=vi.fn();
    expect(await commitTrayPlan(original,plan,{current:()=>original,write,read})).toEqual({kind:"committed",doc:stored});
    expect(write).toHaveBeenCalledExactlyOnceWith(plan);
    expect(read).not.toHaveBeenCalled();
  });

  it("keeps the live preview warning on a confirmed durable save", async () => {
    const {original,plan,stored}=state();
    const liveError="Live preview could not refresh";
    const write=async()=>({saved:true,design:stored,liveError}), read=vi.fn();
    expect(await commitTrayPlan(original,plan,{current:()=>original,write,read})).toEqual({kind:"committed",doc:stored,liveError});
    expect(read).not.toHaveBeenCalled();
  });

  it("leaves a rejected candidate or a confirmed revision conflict for the editor to show", async () => {
    const {original,plan}=state();
    const issues=["That title is unavailable"];
    const read=vi.fn();
    expect(await commitTrayPlan(original,plan,{current:()=>original,write:async()=>({saved:false,issues}),read})).toEqual({kind:"rejected",issues});
    expect(await commitTrayPlan(original,plan,{current:()=>original,write:async()=>({saved:false,conflict:true}),read})).toEqual({kind:"conflict"});
    expect(read).not.toHaveBeenCalled();
    expect(original.editorTray).toBeUndefined();
  });

  it("checks an interrupted acknowledgement exactly once without retrying the write", async () => {
    const {original,plan,stored}=state();
    const write=vi.fn(async()=>{throw Error("acknowledgement lost")});
    const read=vi.fn(async()=>stored);
    expect(await commitTrayPlan(original,plan,{current:()=>original,write,read})).toEqual({kind:"committed",doc:stored});
    expect(write).toHaveBeenCalledTimes(1);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("requires the held contents too; an apparently successful revision alone is not enough", async () => {
    const {original,plan,stored}=state();
    const unrelated = {...stored,editorTray:[]};
    const read=vi.fn(async()=>unrelated);
    expect(await commitTrayPlan(original,plan,{current:()=>original,write:async()=>({saved:true,design:unrelated}),read})).toEqual({kind:"conflict"});
    expect(read).toHaveBeenCalledTimes(1);
  });

  it("does not apply an acknowledgement over a newer in-memory change", async () => {
    const {original,plan,stored}=state();
    let current = original;
    const result = await commitTrayPlan(original,plan,{current:()=>current,
      write:async()=>{current={...original,meta:{...original.meta,name:"A newer unsaved title"}};return {saved:true,design:stored}},
      read:async()=>{throw Error("should not reload over a new edit")}});
    expect(result).toEqual({kind:"changed"});
    expect(current.meta.name).toBe("A newer unsaved title");
  });
});
