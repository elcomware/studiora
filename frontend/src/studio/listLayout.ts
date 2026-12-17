import type { DNode } from "./doc";
import { hasListItemDetails } from "./listItemDetails";

export const allowsInlineList = (node: DNode) => node.type === "list" &&
  node.props?.ordered !== "true" && !node.children?.some(item => item.children?.length || hasListItemDetails(item));
