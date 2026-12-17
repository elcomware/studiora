import type { DNode } from "./doc";

export const allowsInlineList = (node: DNode) => node.type === "list" &&
  node.props?.ordered !== "true" && !node.children?.some(item => item.children?.length);
