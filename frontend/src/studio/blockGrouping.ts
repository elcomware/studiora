import { formatPath, formAround, getNode, insertable, parentOf, parsePath, updateNode, type DNode, type Doc } from "./doc";

type Capture = { paths: readonly string[]; nodes: readonly DNode[] };
type Result = { doc: Doc; path: string };
type Layout = "stack" | "row";

function protectedStructure(node: DNode): boolean {
  const p = node.props;
  return p?.layout === "grid" || p?.layout === "adaptive-grid" || !!(p?.gridCell || p?.sectionCategory || p?.sectionFrame ||
    p?.sectionSlot || p?.imageTextSequence || p?.imageTextLayout || p?.imageTextRole ||
    p?.faqMode || p?.galleryLayout || p?.pricingData || p?.gridFollowParentColumns) ||
    node.type === "post-list";
}

function protectedBranch(node: DNode): boolean {
  return protectedStructure(node) || (node.children ?? []).some(protectedBranch);
}

function siblingSite(doc: Doc, path: string) {
  const pos = parsePath(path);
  if (pos?.scope !== "page" || !pos.indexes.length || formatPath(pos) !== path) return null;
  const owner = doc.pages?.find(page => page.id === pos.id);
  if (!owner) return null;
  const parent = parentOf(path);
  const node = getNode(doc, parent);
  for (let at = parent; at.includes("/"); at = parentOf(at)) {
    const ancestor = getNode(doc, at);
    if (!ancestor || protectedStructure(ancestor)) return null;
  }
  if (node && node.type !== "group" &&
      !(node.type === "column" && getNode(doc, parentOf(parent))?.type === "columns")) return null;
  const siblings = node ? node.children : owner.nodes;
  const start = pos.indexes[pos.indexes.length - 1];
  return siblings?.[start] ? { id: pos.id, parent, node, siblings, start } : null;
}

export function captureGrouping(doc: Doc, paths: readonly string[]): Capture | null {
  if (!paths.length) return null;
  const site = siblingSite(doc, paths[0]);
  if (!site || !insertable(doc, "page", site.node?.type).some(s => s.type === "group")) return null;
  const allInside = new Set(insertable(doc, "page", "group", formAround(doc, site.parent) !== "").map(s => s.type));
  const ordered = paths.map(path => {
    const pos = parsePath(path);
    return pos && formatPath(pos) === path && parentOf(path) === site.parent
      ? pos.indexes[pos.indexes.length - 1] : -1;
  }).sort((a, b) => a - b);
  const start = ordered[0];
  if (start < 0 || ordered.some((index, offset) => index !== start + offset)) return null;
  const nodes = site.siblings.slice(start, start + ordered.length);
  if (nodes.length !== ordered.length || nodes.some(node => !allInside.has(node.type) || protectedBranch(node))) return null;
  return { paths: ordered.map(index => `${site.parent}/${index}`), nodes };
}

export function captureGroupingRange(doc: Doc, anchor: string, end: string): Capture | null {
  const from = siblingSite(doc, anchor), to = siblingSite(doc, end);
  if (!from || !to || from.parent !== to.parent) return null;
  const lo = Math.min(from.start, to.start), hi = Math.max(from.start, to.start);
  // Both endpoints name existing children in this exact parent before generating the range.
  return captureGrouping(doc, Array.from({ length: hi - lo + 1 }, (_, offset) => `${from.parent}/${lo + offset}`));
}

function replaceSiblings(doc: Doc, site: NonNullable<ReturnType<typeof siblingSite>>, nodes: DNode[]): Doc {
  return site.node
    ? updateNode(doc, site.parent, node => ({ ...node, children: nodes }))
    : { ...doc, pages: doc.pages!.map(page => page.id === site.id ? { ...page, nodes } : page) };
}

export function groupCaptured(doc: Doc, captured: Capture, layout: Layout = "stack"): Result | null {
  if (layout !== "stack" && layout !== "row") return null;
  const live = captureGrouping(doc, captured.paths);
  if (!live || live.nodes.length !== captured.nodes.length || live.nodes.some((node, i) => node !== captured.nodes[i])) return null;
  const path = live.paths[0];
  const site = siblingSite(doc, path);
  if (!site) return null;
  const wrapper: DNode = { type: "group", props: { layout }, children: [...live.nodes] };
  const nodes = site.siblings.slice();
  nodes.splice(site.start, live.nodes.length, wrapper);
  return { doc: replaceSiblings(doc, site, nodes), path };
}

// Explicitly removing a plain stack or row discards only the chosen layout,
// not additional authored styling, links or semantics.
function ungroupSite(doc: Doc, path: string, original: DNode) {
  if (original.type !== "group" || !original.children?.length) return null;
  if (Object.entries(original.props ?? {}).some(([key, value]) => value !== "" &&
      !(key === "layout" && (value === "stack" || value === "row")) && !(key === "tag" && value === "div"))) return null;
  const site = siblingSite(doc, path);
  if (!site || site.siblings[site.start] !== original || protectedBranch(original)) return null;
  const allowed = new Set(insertable(doc, "page", site.node?.type, formAround(doc, site.parent) !== "").map(s => s.type));
  return original.children.some(node => !allowed.has(node.type)) ? null : { site, children: original.children };
}

export function canUngroupBlock(doc: Doc, path: string, original: DNode): boolean {
  return ungroupSite(doc, path, original) !== null;
}

export function ungroupBlock(doc: Doc, path: string, original: DNode): Result | null {
  const plan = ungroupSite(doc, path, original);
  if (!plan) return null;
  const { site, children } = plan;
  const nodes = site.siblings.slice();
  nodes.splice(site.start, 1, ...children);
  return { doc: replaceSiblings(doc, site, nodes), path };
}
