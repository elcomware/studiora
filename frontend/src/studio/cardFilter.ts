import { getNode, parentOf, setProp, type DNode, type Doc } from "./doc";

const maxLabels = 8;
const maxLength = 40;

// Labels are written with commas, as a person would list them.
export const filterLabels = (value?: string): string[] =>
  [...new Set((value ?? "").split(",").map(label => label.trim()).filter(Boolean))];

export const acceptsFilterLabels = (value: string): boolean => {
  const labels = filterLabels(value);
  return labels.length <= maxLabels && labels.every(label => [...label].length <= maxLength && !/[\p{Cc}\p{Cs}]/u.test(label));
};

// The labels of a group's elements, in the order visitors see the buttons.
export const usedFilterLabels = (group: DNode): string[] =>
  [...new Set((group.children ?? []).flatMap(child => filterLabels(child.props?.filterLabels)))];

// A drawn grid keeps every cell in its place and a ready-made section needs
// all of its parts, so neither can lose elements to a filter.
export const canFilterCards = (node: DNode): boolean => node.type === "group" && node.props?.layout !== "grid" && !node.props?.gridColumns &&
  !["imageTextLayout", "sectionFrame", "sectionCategory", "galleryLayout", "pricingData", "faqMode"].some(key => node.props?.[key]);

// The group whose visitors filter the element at path, if any.
export const filterGroupOf = (doc: Doc, path: string): DNode | undefined => {
  const parent = getNode(doc, parentOf(path));
  return parent?.type === "group" && parent.props?.filterCards === "true" ? parent : undefined;
};

export const setFilterLabels = (doc: Doc, path: string, value: string): Doc =>
  acceptsFilterLabels(value) ? setProp(doc, path, "filterLabels", filterLabels(value).join(", ")) : doc;

export const setCardFilter = (doc: Doc, path: string, on: boolean): Doc => on
  ? setProp(doc, path, "filterCards", "true")
  : setProp(setProp(doc, path, "filterCards", ""), path, "filterAll", "");

// What a person calls an element: its first words.
export function elementWords(node: DNode): string {
  const own = (node.props?.text || node.props?.alt || node.props?.summary || "").trim();
  if (own) return own;
  for (const child of node.children ?? []) {
    const words = elementWords(child);
    if (words) return words;
  }
  return "";
}
