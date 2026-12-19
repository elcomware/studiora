import { getNode, setProp, type DNode, type Doc } from "./doc";

export const stepListKinds = ["", "circle", "square", "large"] as const;

export function stepListControl(n: DNode | undefined): "hidden" | "active" | "dormant" {
  if (n?.type !== "list") return "hidden";
  return n.props?.ordered === "true" ? "active" : n.props?.listSteps ? "dormant" : "hidden";
}

export function stepListStyle(n: DNode | undefined): string {
  return stepListControl(n) === "active" ? n?.props?.listSteps ?? "" : "";
}

export function updateStepList(doc: Doc, path: string, snapshot: DNode, value: string): Doc {
  const node = getNode(doc, path);
  if (node !== snapshot || node.type !== "list" || (node.props?.listSteps ?? "") === value ||
      !stepListKinds.some(k => k === value) || (value !== "" && stepListControl(node) !== "active")) return doc;
  return setProp(doc, path, "listSteps", value);
}

export function updateStepLayout(doc: Doc, path: string, snapshot: DNode, value: string): Doc {
  const node = getNode(doc, path);
  if (node !== snapshot || node.type !== "list" || (node.props?.stepLayout ?? "") === value ||
      (value !== "" && (value !== "horizontal" || !stepListStyle(node)))) return doc;
  return setProp(doc, path, "stepLayout", value);
}
