import { getNode, type DNode, type Doc } from "./doc";
import { inheritedStyle, styleKey, type Device } from "./styles";

export const crossAlignments = ["start", "center", "end", "stretch"] as const;
export const itemAlignmentTypes = [
  "group", "columns", "column", "heading", "paragraph", "button", "image", "video", "list",
  "quote", "table", "icon", "separator", "spacer",
] as const;
export const supportsItemAlignment = (type: string) =>
  (itemAlignmentTypes as readonly string[]).includes(type);

export const scopeValue = (node: DNode, key: string, device: Device) =>
  node.props?.[styleKey(key, device)] ?? inheritedStyle(node, key, device);

export function arrangementOf(node: DNode, device: Device): "row" | "stack" | null {
  if (node.type === "columns" && device === "tablet" && node.props?.tabletColumns === "stack") return "stack";
  if (node.type === "columns") return device === "mobile" && node.props?.mobileColumns !== "keep" && node.props?.mobileColumns !== "pairs" && node.props?.mobileColumns !== "scroll" ? "stack" : "row";
  if (node.type !== "group") return null;
  const layout = scopeValue(node, "layout", device);
  return layout === "row" || layout === "stack" ? layout : null;
}

export function setSelectedAlignment(doc: Doc, parentPath: string, picked: readonly DNode[], device: Device, value: string): Doc {
  const parent = getNode(doc, parentPath);
  const list = parent?.children;
  if (!parent || !list || !picked.length || !arrangementOf(parent, device)) return doc;
  if (value !== "" && value !== "auto" && !(crossAlignments as readonly string[]).includes(value)) return doc;
  // Paths are indices: verify the exact objects selected still belong to this box.
  if (picked.some((node) => !list.includes(node) || !supportsItemAlignment(node.type))) return doc;
  const indices = new Set(picked.map((node) => list.indexOf(node)));
  const key = styleKey("alignSelf", device);
  if ([...indices].every((i) => (list[i].props?.[key] ?? "") === value)) return doc;
  const next = structuredClone(doc);
  const nextParent = getNode(next, parentPath)!;
  nextParent.children!.forEach((node, index) => {
    if (!indices.has(index)) return;
    const attrs = { ...node.props };
    if (value) attrs[key] = value;
    else delete attrs[key];
    node.props = attrs;
  });
  return next;
}
