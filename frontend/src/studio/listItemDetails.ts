import type { DNode } from "./doc";

export const listItemDetailKeys = ["richItemSummary", "richItemBadge", "richItemImage", "richItemAlt", "richItemAction", "richItemURL"] as const;
export type ListItemDetailKey = typeof listItemDetailKeys[number];
export type ListItemDetails = Record<ListItemDetailKey, string>;

// Paired descriptions/URLs cannot appear on accepted nodes without their
// owning image or action. Inspect only the four actual rendered details.
export function hasListItemDetails(node: DNode) {
  const p = node.props;
  return node.type === "list-item" && !!(p?.richItemSummary || p?.richItemBadge || p?.richItemImage || p?.richItemAction);
}

export function listItemDetails(node: DNode): ListItemDetails {
  const props = node.props;
  return {
    richItemSummary: props?.richItemSummary ?? "", richItemBadge: props?.richItemBadge ?? "",
    richItemImage: props?.richItemImage ?? "", richItemAlt: props?.richItemAlt ?? "",
    richItemAction: props?.richItemAction ?? "", richItemURL: props?.richItemURL ?? "",
  };
}
