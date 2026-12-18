import { describe, expect, it } from "vitest";
import { copyNode, readClipboard } from "./clipboard";

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe("clipboard", () => {
  it("keeps a copied element with its children", () => {
    const s = memory();
    expect(readClipboard(s)).toBeNull();
    const node = { type: "group", props: { layout: "row" }, children: [{ type: "heading", props: { text: "Hi" } }] };
    copyNode(node, s);
    expect(readClipboard(s)).toEqual(node);
  });
  it("refuses anything that is not an element", () => {
    const s = memory();
    for (const bad of [
      "{",
      "null",
      '{"v":2,"node":{"type":"x"}}',
      '{"v":1,"node":{"props":{}}}',
      '{"v":1,"node":{"type":"g","children":[1]}}',
    ])
      (s.m.set("studiora.clipboard", bad), expect(readClipboard(s), bad).toBeNull());
  });
});

it("copies linked divider appearance without carrying its project-private style link or colour slug", () => {
  const s=memory();
  const original={type:"group",children:[{type:"separator",props:{
    dividerKind:"line",dividerStyleRef:"local-only",color:"source-color",borderWidth:"7px",anchor:"still-here",
  }}]};
  copyNode(original,s,[{slug:"source-color",name:"Source colour",value:"#2c3c76"}]);
  expect(readClipboard(s)?.children?.[0]?.props).toEqual({
    dividerKind:"line",dividerFixedColor:"#2c3c76",borderWidth:"7px",anchor:"still-here",
  });
  expect(original.children[0].props.dividerStyleRef).toBe("local-only");
});
