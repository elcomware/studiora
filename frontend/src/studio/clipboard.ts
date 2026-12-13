import type { DNode } from "./doc";

// Studio's clipboard (R23, atlas screen 40): one copied element, with its
// children, kept in the window's storage so it can be pasted on another
// page or in another project. The system clipboard is left alone: what is
// copied here is design data, not text.

const KEY = "studiora.clipboard";
type Store = Pick<Storage, "getItem" | "setItem">;
const store = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

type Entry = { v: 1; node: DNode };

export const isNode = (n: unknown): n is DNode =>
  !!n &&
  typeof n === "object" &&
  typeof (n as DNode).type === "string" &&
  ((n as DNode).props === undefined || (typeof (n as DNode).props === "object" && (n as DNode).props !== null)) &&
  ((n as DNode).children === undefined || (Array.isArray((n as DNode).children) && (n as DNode).children!.every(isNode)));

export function copyNode(node: DNode, s: Store | null = store()) {
  s?.setItem(KEY, JSON.stringify({ v: 1, node } satisfies Entry));
}

// readClipboard returns the copied element, or null when there is none or
// what is stored is not an element (the server validates it again on save).
export function readClipboard(s: Store | null = store()): DNode | null {
  try {
    const e = JSON.parse(s?.getItem(KEY) ?? "null") as Entry | null;
    return e?.v === 1 && isNode(e.node) ? e.node : null;
  } catch {
    return null;
  }
}
