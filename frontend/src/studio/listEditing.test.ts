import { expect, test } from "vitest";
import { getNode, type DNode, type Doc } from "./doc";
import { changeListLevel, nudgeListItem } from "./listEditing";

const item = (text: string, children?: DNode[]): DNode => ({ type: "list-item", props: { text }, children });
const list = (...children: DNode[]): DNode => ({ type: "list", children });
const doc = (...nodes: DNode[]) => ({ pages: [{ id: "home", nodes }] } as unknown as Doc);
function words(n: DNode): string[] {
  return [...(n.props?.text ? [n.props.text] : []), ...(n.children ?? []).flatMap(words)];
}

test("outdent retains following items and their links in reading order", () => {
  const linked = { type: "list-item", props: { text: "D", rich: '<a href="/d">D</a>' } };
  const d = doc(list(item("A", [list(item("B"), item("C", [list(item("c1"))]), linked)]), item("E")));
  const move = changeListLevel(d, "page:home/0/0/0/1", "outdent")!;
  expect(move.path).toBe("page:home/0/1");
  expect(words(getNode(move.doc, "page:home/0")!)).toEqual(["A", "B", "C", "c1", "D", "E"]);
  expect(getNode(move.doc, "page:home/0/1/1/0")?.props?.rich).toBe(linked.props.rich);
  expect(getNode(d, "page:home/0/0/0/1")?.props?.text).toBe("C");
});

test("indent creates a real list and refuses to exceed six levels", () => {
  const d = doc(list(item("one"), item("two", [list(item("three"))])));
  expect(changeListLevel(d, "page:home/0/0", "indent")).toBeNull();
  const move = changeListLevel(d, "page:home/0/1", "indent")!;
  expect(move.path).toBe("page:home/0/0/0/0");
  expect(words(getNode(move.doc, "page:home/0")!)).toEqual(["one", "two", "three"]);
  let deep = list(item("deepest"));
  for (let n = 0; n < 4; n++) deep = list(item("ancestor", [deep]));
  const full = doc(list(item("first"), item("second", [deep])));
  expect(changeListLevel(full, "page:home/0/1", "indent")).toBeNull();
});

test("nudges complete direct list items without cloning unrelated content or changing numbering", () => {
  const a=item("A"), b=item("B",[list(item("deep"))]), c=item("C"), outside=item("Unrelated");
  const rows={...list(a,b,c),props:{ordered:"true",start:"9",reversed:"true",listSteps:"circle"}};
  const source=doc(rows,outside);
  const result=nudgeListItem(source,"page:home/0/1",b,-1);
  expect(result?.path).toBe("page:home/0/0");
  expect(result?.doc.pages?.[0].nodes?.[1]).toBe(outside);
  const after=getNode(result!.doc,"page:home/0")!;
  expect(after.children).toEqual([b,a,c]);
  expect(after.children?.[0]).toBe(b);
  expect(after.props).toBe(rows.props);
  expect(rows.children).toEqual([a,b,c]);
  expect(nudgeListItem(result!.doc,"page:home/0/0",b,-1)).toBeNull();
  expect(nudgeListItem(result!.doc,"page:home/0/1",b,1)).toBeNull();
  expect(nudgeListItem(source,"page:home/0/01",b,1)).toBeNull();
  expect(nudgeListItem(source,"page:home/1",outside,1)).toBeNull();
});
