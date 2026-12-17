import { getNode, parentOf, setProp, type DNode, type Doc } from "./doc";
import { allowsInlineList } from "./listLayout";

export const featureStates = ["", "included", "excluded", "partial"] as const;
type ListControl = "hidden" | "available" | "active" | "dormant";
export function featureListMode(list: DNode | undefined): ListControl {
  if (list?.type !== "list") return "hidden";
  const wanted = list.props?.featureList === "true";
  if (list.props?.ordered === "true" ||
      (allowsInlineList(list) && ["dot", "bar", "slash"].includes(list.props?.listInlineSeparator ?? ""))) {
    return wanted ? "dormant" : "hidden";
  }
  return wanted ? "active" : "available";
}

export function featureListControl(doc: Doc,path: string): ListControl {
  return featureListMode(getNode(doc,path));
}

export function featureStateControl(doc: Doc,path: string): "hidden" | "dormant" | "active" {
  const item = getNode(doc,path);
  if (item?.type !== "list-item") return "hidden";
  if (featureListControl(doc,parentOf(path)) === "active") return "active";
  return item.props?.featureState ? "dormant" : "hidden";
}

export function setFeatureChoice(doc: Doc, path: string, snapshot: DNode, field: "featureList" | "featureState", value: string): Doc {
  const node = getNode(doc,path);
  if (node !== snapshot || (node.props?.[field] ?? "") === value) return doc;
  if (field === "featureList") {
    if (node.type !== "list" || (value !== "" && (value !== "true" || featureListMode(node) !== "available"))) return doc;
  } else if (node.type !== "list-item" || !featureStates.some(option=>option===value) ||
      (value !== "" && featureStateControl(doc,path) !== "active")) {
    return doc;
  }
  return setProp(doc,path,field,value);
}
