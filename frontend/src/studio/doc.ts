import { applyColumnTransfer, columnTransfer } from "./columnMove";
import { gridSizeOf } from "./gridShape";
import { hasGridPlacement, readGridPlacement } from "./gridPlacement";
import { maxColumns, weightedColumns } from "./columnWidths";
// Pure helpers over the design document (design/site.json). Every edit in
// Studio goes through here and returns a new document, so edits are easy to
// test and undo. The Go validator stays the authority: these helpers keep
// edits well-formed, the server rejects anything invalid on save.
//
// Node paths are "<scope>:<id>/<index>/<index>…" (scope part, template or
// page), the same paths preview output carries in data-studiora and the
// validator uses in issues.

import { ready } from "./ready";

export type Props = Record<string, string | undefined>;
/** What one language says instead of the original words, and which original
 * each word was written from. */
export interface Translation {
  words: Record<string, string>;
  from?: Record<string, string>;
}
export type Translations = Record<string, Translation>;
export interface DNode {
  type: string;
  props?: Props | null;
  children?: DNode[] | null;
  translations?: Translations | null; // schema 29
  languages?: string[] | null; // a section only for these (schema 30)
}
export interface PageSEO {
  title?: string;
  description?: string;
  shareImage?: string;
  noIndex?: boolean;
}
export interface SiteSEO {
  baseUrl?: string;
  shareImage?: string;
}
export interface ContentLocale {
  tag: string;
  label: string;
  direction?: "ltr" | "rtl";
  onPage?: boolean; // its words sit on the pages themselves (schema 29)
  hidden?: boolean; // still being prepared, so exports leave it out
  font?: string; // tokens.fonts slug for every text in this language
  headingLineHeight?: string; // for letters that need more room
}
export interface Page {
  id: string;
  slug: string;
  title: string;
  status: "draft" | "publish";
  template?: string;
  home?: boolean;
  seo?: PageSEO;
  language?: string;
  translationOf?: string;
  // The page whose menu item stands for this one in menus.
  belongsTo?: string;
  translations?: Translations | null;
  nodes: DNode[] | null;
}
export type OuterRegion = "before-header" | "after-footer";

export interface Part {
  id: string;
  name: string;
  area: "header" | "footer" | "general" | "sidebar" | OuterRegion;
  nodes: DNode[] | null;
  sticky?: boolean; // header parts only (S2)
  overlay?: boolean; // header parts only: lies over what follows (S5)
}
export interface Template {
  id: string;
  name: string;
  nodes: DNode[] | null;
  // S4: a sidebar part beside the content slot.
  sidebar?: { part: string; side: "left" | "right"; width?: string; height?: "" | "content" | "full" } | null;
}
export interface MenuPanel {
  title?: string;
  intro?: string;
  link?: string;
  caption?: string;
  captionPage?: string;
  captionUrl?: string;
}
export interface MenuItem {
  label: string;
  page?: string;
  anchor?: string;
  url?: string;
  icon?: string;
  // Decorative local raster art shown only on an open top-level mega panel.
  panelImage?: string;
  description?: string;
  // Starts a named column in a Mega panel with this link.
  groupTitle?: string;
  panel?: MenuPanel | null;
  translations?: Translations | null;
  items?: MenuItem[] | null;
}
export interface Menu {
  id: string;
  name: string;
  items: MenuItem[] | null;
}
export interface Color {
  slug: string;
  name: string;
  value: string;
}
export type StorefrontRole = "catalog" | "product" | "cart" | "checkout";
export const productFields = ["title", "gallery", "price", "summary", "rating", "sku", "purchase", "details"] as const;
export type ProductField = (typeof productFields)[number];
export interface SiteSettings {
  language?: string;
  locales?: ContentLocale[];
  direction?: "" | "ltr" | "rtl";
  icon?: string;
  thumbnail?: string;
  customCss?: string;
  customJs?: string;
  seo?: SiteSEO;
  storefront?: Partial<Record<StorefrontRole, string>> & { productFields?: ProductField[] };
  scrollbar?: { thumb?: string; track?: string };
}
export interface HeldSectionContent {
  id: string;
  pageId: string;
  body: DNode;
}
export interface ListStyleAppearance {
  marker?: string;
  color?: string;
  scale?: string;
  gap?: string;
  align?: string;
  numberStyle?: string;
}
export interface ListStyleLevel {
  bullets?: ListStyleAppearance;
  numbers?: ListStyleAppearance;
}
export interface SavedListStyle {
  id: string;
  name: string;
  levels: ListStyleLevel[];
}
export interface SharedDividerStyle {
  id: string;
  name: string;
  style?: string;
  thickness?: string;
  token?: string;
  fixedColor?: string;
}
// Mirrors Go’s MaxReadableSchemaVersion for frontend edit and recovery guards.
export const maxReadableDesignSchema = 30;

export interface Doc {
  dividerStyles?: SharedDividerStyle[] | null;
  editorTray?: HeldSectionContent[] | null;
  listStyles?: SavedListStyle[] | null;
  listStyleDefaults?: { bullets?: string; numbers?: string } | null;
  schema: number;
  revision: number;
  meta: { name: string; version: string; description: string; author: string };
  tokens: {
    colors: Color[] | null;
    fonts: { slug: string; name: string; stack: string; source?: string }[] | null;
    fontSizes: { slug: string; name: string; value: string }[] | null;
    contentWidth: string;
    wideWidth: string;
    regionGap?: string; // schema 28
    base: { background: string; text: string; font: string; headingFont?: string; lineHeight: string };
    // Batch S1 (optional): spacing scale, page body style, element defaults.
    spacing?: { slug: string; name: string; value: string }[] | null;
    body?: Record<string, string> | null;
    scrollToTop?: boolean;
    scrollToTopStyle?: "rounded-square" | "outline";
    elements?: Record<string, Record<string, string>> | null;
  };
  parts: Part[] | null;
  templates: Template[] | null;
  pages: Page[] | null;
  menus: Menu[] | null;
  // S5: website settings (all optional).
  site?: SiteSettings | null;
}

export type Scope = "part" | "template" | "page";
export interface Path {
  scope: Scope;
  id: string;
  indexes: number[];
}

export function parsePath(p: string): Path | null {
  const [head, ...rest] = p.split("/");
  const m = /^(part|template|page):(.+)$/.exec(head);
  if (!m) return null;
  const indexes = rest.map(Number);
  if (indexes.some((n) => !Number.isInteger(n) || n < 0)) return null;
  return { scope: m[1] as Scope, id: m[2], indexes };
}

export function formatPath(p: Path): string {
  return [`${p.scope}:${p.id}`, ...p.indexes].join("/");
}

export function scopeLabel(doc: Doc, p: Path): string {
  if (p.scope === "page") return doc.pages?.find((x) => x.id === p.id)?.title ?? p.id;
  if (p.scope === "part") return doc.parts?.find((x) => x.id === p.id)?.name ?? p.id;
  return doc.templates?.find((x) => x.id === p.id)?.name ?? p.id;
}

export function nodesInScope(doc: Doc, { scope, id }: Path): DNode[] {
  const list = scope === "page" ? doc.pages : scope === "part" ? doc.parts : doc.templates;
  return list?.find((owner) => owner.id === id)?.nodes ?? [];
}

// rootOf returns the node list a scope owns (mutable: use on a clone).
function rootOf(doc: Doc, scope: Scope, id: string): DNode[] | null {
  const list = scope === "page" ? doc.pages : scope === "part" ? doc.parts : doc.templates;
  const owner = list?.find((x) => x.id === id) as { nodes: DNode[] | null } | undefined;
  if (!owner) return null;
  if (!owner.nodes) owner.nodes = [];
  return owner.nodes;
}

export function getNode(doc: Doc, path: string): DNode | undefined {
  const p = parsePath(path);
  if (!p || p.indexes.length === 0) return undefined;
  let list: DNode[] | null = nodesInScope(doc, p);
  let node: DNode | undefined;
  for (const i of p.indexes) {
    node = list?.[i];
    if (!node) return undefined;
    list = node.children ?? null;
  }
  return node;
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// listAt returns the child list a path's node lives in, on doc (mutable).
function siblingsOf(doc: Doc, p: Path): DNode[] | null {
  const list = rootOf(doc, p.scope, p.id);
  if (!list) return null;
  if (p.indexes.length === 1) return list;
  const parent = getNode(doc, formatPath({ ...p, indexes: p.indexes.slice(0, -1) }));
  if (!parent) return null;
  if (!parent.children) parent.children = [];
  return parent.children;
}

// A property edit is on the typing hot path. Copy only the owner, ancestors
// and edited leaf so undo snapshots remain immutable without cloning the site.
function updateNodeOwners<T extends { id: string; nodes: DNode[] | null }>(
  owners: T[] | null, where: Path, update: (node: DNode) => DNode,
): T[] | null {
  const ownerIndex = owners?.findIndex((owner) => owner.id === where.id) ?? -1;
  if (!owners || ownerIndex < 0) return null;
  const patchPath = (nodes: DNode[] | null | undefined, depth: number): DNode[] | null => {
    const index = where.indexes[depth];
    const node = nodes?.[index];
    if (!node || !nodes) return null;
    let next: DNode;
    if (depth + 1 === where.indexes.length) next = update(node);
    else {
      const children = patchPath(node.children, depth + 1);
      if (!children) return null;
      next = { ...node, children };
    }
    const siblings = nodes.slice();
    siblings[index] = next;
    return siblings;
  };
  const owner = owners[ownerIndex];
  const nodes = patchPath(owner.nodes, 0);
  if (!nodes) return null;
  const next = owners.slice();
  next[ownerIndex] = { ...owner, nodes };
  return next;
}

export function updateNode(doc: Doc, path: string, update: (node: DNode) => DNode): Doc {
  const where = parsePath(path);
  if (!where?.indexes.length) return doc;
  switch (where.scope) {
    case "page": {
      const pages = updateNodeOwners(doc.pages, where, update);
      return pages ? { ...doc, pages } : doc;
    }
    case "part": {
      const parts = updateNodeOwners(doc.parts, where, update);
      return parts ? { ...doc, parts } : doc;
    }
    case "template": {
      const templates = updateNodeOwners(doc.templates, where, update);
      return templates ? { ...doc, templates } : doc;
    }
  }
}

export function setProp(doc: Doc, path: string, key: string, value: string): Doc {
  if (key === "gridColumnSpan" || key === "gridRowSpan" || blockedGridDestination(doc, path)) return doc;
  if (value && (key === "imageTextLayout" || key === "galleryLayout" || key === "pricingData") &&
      hasGridPlacement(getNode(doc, path))) return doc;
  return updateNode(doc, path, node => {
    if (key === "layout" && gridSizeOf(node)) return node;
    const props: Props = { ...node.props };
    if (key === "imageTextLayout" && value !== "left" && value !== "right") delete props.imageTextSequence;
    // An attributed sample quote has two fields to review. Replacing its body
    // must not approve a citation that the author has not reviewed.
    if ((key === "text" || key === "summary") && !props.cite && (props[key] || "") !== value) delete props.sectionSample;
    if (key === "labelIcon" && value === "") for (const part of ["labelIconPosition", "labelIconGap", "labelIconSize"]) delete props[part];
    // Only the card grid has a smallest card width, and it needs one.
    if (key === "layout" && node.type === "group") {
      if (value === "adaptive-grid") props.gridMinCardWidth ??= "240";
      else delete props.gridMinCardWidth;
    }
    if (value === "") delete props[key];
    else {
      props[key] = value;
      // The button always links to one destination.
      if (node.type === "button") for (const other of buttonLinks) if (other !== key && buttonLinks.includes(key)) delete props[other];
    }
    if (node.type === "button" && !props.download) delete props.downloadOpen;
    return { ...node, props };
  });
}

const buttonLinks = ["page", "url", "download"];

export const MAX_LIST_LEVELS = 6;

export function listHeight(node: DNode): number {
  return (node.type === "list" ? 1 : 0) + Math.max(0, ...(node.children ?? []).map(listHeight));
}

export function listDepthAt(doc: Doc, path: string): number {
  let depth = 0;
  for (let cursor = path; cursor.includes("/"); cursor = parentOf(cursor)) {
    if (getNode(doc, cursor)?.type === "list") depth++;
  }
  return depth;
}

// Reusing or relocating a subtree must not carry a page-local editor run.
function detachImageTextSequence(node: DNode): DNode {
  if (node.props) delete node.props.imageTextSequence;
  node.children?.forEach(detachImageTextSequence);
  return node;
}

// Generic mutations may edit an actual cell, but never a covered slot.
function blockedGridDestination(doc: Doc, path: string): boolean {
  const cell = getNode(doc, path);
  if (cell?.props?.gridCell !== "true") return false;
  const owner = getNode(doc, parentOf(path));
  if (!owner || !hasGridPlacement(owner)) return false;
  const indexes = parsePath(path)?.indexes;
  const at = indexes?.[indexes.length - 1];
  const placement = readGridPlacement(owner);
  return !placement || at === undefined || placement.covered.has(at);
}

// insert adds node into a container (path of a node) or a scope root
// ("page:home") at index (default: end). Returns the new doc and the
// inserted node's path, or null when the target cannot hold children.
export function insert(doc: Doc, into: string, node: DNode, index?: number): { doc: Doc; path: string } | null {
  const p = parsePath(into);
  if (!p || node.props?.gridCell === "true" || blockedGridDestination(doc, into)) return null;
  if (p.scope !== "page" && hasType([node], "published-page-list")) return null;
  const target = getNode(doc, into);
  if (node.type === "list-item" && target?.type !== "list") return null;
  if (node.type === "description-item" && target?.type !== "description-list") return null;
  if (target?.type === "list" && listDepthAt(doc, into) + listHeight(node) > MAX_LIST_LEVELS) return null;
  if (gridSizeOf(target)) return insert(doc, into + "/0", node);
  if (!fitsForm(node, formAround(doc, into) !== "")) return null;
  const next = clone(doc);
  let list: DNode[] | null;
  if (p.indexes.length === 0) {
    list = rootOf(next, p.scope, p.id);
  } else {
    const parent = getNode(next, into);
    if (!parent || !spec(parent.type)?.container || parent.type === "list-item" || parent.type === "description-item") return null;
    const only = specs.find((s) => s.parent === parent.type)?.type;
    if (only && node.type !== only) return null;
    if (!parent.children) parent.children = [];
    list = parent.children;
  }
  if (!list) return null;
  const at = index === undefined ? list.length : Math.max(0, Math.min(index, list.length));
  const added = detachImageTextSequence(clone(node));
  dropAnchors(added, anchorsIn(doc, into));
  list.splice(at, 0, added);
  return { doc: next, path: formatPath({ ...p, indexes: [...p.indexes, at] }) };
}

// Some elements mean nothing without a slide, a tab, or two options.
const least: Record<string, number> = { slideshow: 1, tabs: 1, choice: 2 };
const keepsAll = (parent?: DNode) => !!parent && (parent.children?.length ?? 0) <= (least[parent.type] ?? 0);

const formTypes = new Set(["form", "contact-form"]);

/** The form a place is in, or "". */
export function formAround(doc: Doc, path: string): string {
  for (let at = path; at.includes("/"); at = parentOf(at)) if (getNode(doc, at)?.type === "form") return at;
  return "";
}

// Fields only mean something in a form, and a form cannot hold another.
function fitsForm(node: DNode, inForm: boolean): boolean {
  if (inForm ? formTypes.has(node.type) : node.type === "form-field") return false;
  return (node.children ?? []).every((child) => fitsForm(child, inForm || node.type === "form"));
}

/** What the design's choices call their answers in links. */
export function choiceNames(doc: Doc): Set<string> {
  const names = new Set<string>();
  const visit = (nodes?: DNode[] | null) => nodes?.forEach((node) => {
    if (node.type === "choice") names.add(node.props?.choiceName ?? "");
    visit(node.children);
  });
  for (const holder of [...(doc.pages ?? []), ...(doc.templates ?? []), ...(doc.parts ?? [])]) visit(holder.nodes);
  return names;
}

export function remove(doc: Doc, path: string): Doc {
  const p = parsePath(path);
  if (!p || p.indexes.length === 0 || getNode(doc, path)?.props?.gridCell === "true" || getNode(doc, parentOf(path))?.type === "description-item") return doc;
  const parent = getNode(doc, parentOf(path));
  if (keepsAll(parent)) return doc;
  const next = clone(doc);
  const list = siblingsOf(next, p);
  const i = p.indexes[p.indexes.length - 1];
  if (!list || i >= list.length) return doc;
  list.splice(i, 1);
  return next;
}

export type MovePosition = "before" | "inside" | "after";
export type MoveDestination = { path: string; position: MovePosition };

function movePath(raw: string): Path | null {
  const p = parsePath(raw);
  return p && formatPath(p) === raw ? p : null;
}

const movePostFields = new Set(["post-title", "post-date", "post-author", "post-categories", "post-excerpt", "post-image", "post-read-more"]);

function movePlan(doc: Doc, source: string, target: string, position: MovePosition) {
  const from = movePath(source), to = movePath(target);
  if (!from?.indexes.length || !to || from.scope !== to.scope || from.id !== to.id) return null;
  if (target === source || target.startsWith(source + "/")) return null;
  const node = getNode(doc, source);
  const anchor = to.indexes.length ? getNode(doc, target) : undefined;
  if (!node || (to.indexes.length && !anchor) || (!anchor && position !== "inside")) return null;
  const fromParent = parentOf(source);
  const into = position === "inside" ? target : parentOf(target);
  const parent = getNode(doc, into);
  if (blockedGridDestination(doc, into) || (node.props?.gridCell === "true" && hasGridPlacement(parent))) return null;
  if (parent && !spec(parent.type)?.container) return null;
  if (parent?.type === "list" && listDepthAt(doc, into) + listHeight(node) > MAX_LIST_LEVELS) return null;
  if (node.props?.gridCell === "true" && into !== fromParent) return null;
  if (gridSizeOf(parent) && node.props?.gridCell !== "true") return null;
  const inForm = formAround(doc, into) !== "";
  if (!fitsForm(node, inForm) || !insertable(doc, from.scope, parent?.type, inForm).some((item) => item.type === node.type)) return null;
  const sourceParent = getNode(doc, fromParent);
  if (sourceParent?.type === "description-item") return null;
  if (into !== fromParent && keepsAll(sourceParent)) return null;
  // Keep a rectangular table intact. Moving rows preserves their cells;
  // individual cells can be reordered within their own row.
  if (into !== fromParent && node.type === "table-cell") return null;
  if (into !== fromParent && node.type === "table-row" &&
    parent?.children?.some((row) => (row.children?.length ?? 0) !== (node.children?.length ?? 0))) return null;

  let inPostList = false;
  for (let path = into; path.includes("/"); path = parentOf(path)) {
    if (getNode(doc, path)?.type === "post-list") inPostList = true;
  }
  const isSingle = from.scope === "template" && from.id === "single";
  function compatible(n: DNode, inside: boolean): boolean {
    if (inside && n.type === "post-list") return false;
    if (!inside && !isSingle && movePostFields.has(n.type)) return false;
    return (n.children ?? []).every((c) => compatible(c, inside || n.type === "post-list"));
  }
  if (!compatible(node, inPostList)) return null;

  const parentPath = movePath(into)!;
  const list = parent?.children ?? (parent ? [] : nodesInScope(doc, from));
  const index = position === "inside" ? list.length : to.indexes[to.indexes.length - 1] + (position === "after" ? 1 : 0);
  const fromIndex = from.indexes[from.indexes.length - 1];
  const adjusted = index - (fromParent === into && fromIndex < index ? 1 : 0);
  if (fromParent === into && adjusted === fromIndex) return null;
  const fit = node.type === "column" && fromParent !== into
    ? columnTransfer(sourceParent, parent, fromIndex,
      position === "inside" ? -1 : to.indexes[to.indexes.length - 1],
      from.scope === "page" && !doc.site?.customCss?.trim())
    : undefined;
  if (fit === null) return null;
  return { from, fromIndex, into, parentPath, adjusted, fit };
}

// Plan against the same structural rules used for the final command.
export const canMoveTo = (doc: Doc, source: string, target: string, position: MovePosition) =>
  movePlan(doc, source, target, position) !== null;

// Move within one explicit owner. Retain child subtrees and input identity on
// rejection, and return the moved node's path in the new document.
export function moveTo(doc: Doc, source: string, target: string, position: MovePosition): { doc: Doc; path: string } | null {
  const plan = movePlan(doc, source, target, position);
  if (!plan) return null;
  const { from, fromIndex, into, parentPath, adjusted } = plan;
  const next = clone(doc);
  const fromList = siblingsOf(next, from)!;
  const parent = getNode(next, into);
  const toList = parent ? (parent.children ??= []) : rootOf(next, parentPath.scope, parentPath.id)!;
  const [node] = fromList.splice(fromIndex, 1);
  if (plan.fit) applyColumnTransfer(plan.fit, fromList, toList, node);
  toList.splice(adjusted, 0, detachImageTextSequence(node));
  const parentIndexes = [...parentPath.indexes];
  const level = from.indexes.length - 1;
  // The destination branch may have been a later sibling of the source.
  if (parentIndexes.length > level && from.indexes.slice(0, level).every((i, d) => parentIndexes[d] === i) &&
    parentIndexes[level] > fromIndex) parentIndexes[level]--;
  return { doc: next, path: formatPath({ ...parentPath, indexes: [...parentIndexes, adjusted] }) };
}

export function move(doc: Doc, path: string, delta: number): { doc: Doc; path: string } {
  const p = movePath(path);
  if (!p?.indexes.length || !delta) return { doc, path };
  const indexes = [...p.indexes];
  indexes[indexes.length - 1] += delta;
  return moveTo(doc, path, formatPath({ ...p, indexes }), delta < 0 ? "before" : "after") ?? { doc, path };
}

export function moveDestinations(doc: Doc, source: string): MoveDestination[] {
  const p = movePath(source);
  if (!p?.indexes.length || !getNode(doc, source)) return [];
  const root = formatPath({ ...p, indexes: [] });
  const out: MoveDestination[] = [];
  function offer(path: string, position: MovePosition) {
    if (canMoveTo(doc, source, path, position)) out.push({ path, position });
  }
  function walk(list: DNode[], parent: string) {
    list.forEach((node, i) => {
      const path = `${parent}/${i}`;
      if (path === source) return;
      offer(path, "before");
      offer(path, "inside");
      walk(node.children ?? [], path);
      offer(path, "after");
    });
  }
  walk(nodesInScope(doc, p), root);
  offer(root, "inside");
  return out;
}

// parentOf returns the path of a node's container: the parent node, or
// the scope root ("page:home") for a top-level node.
export function parentOf(path: string): string {
  const p = parsePath(path);
  if (!p || p.indexes.length === 0) return path;
  return formatPath({ ...p, indexes: p.indexes.slice(0, -1) });
}

// dropAnchors removes the anchors of a copy, all or only those `taken` in
// the place it goes to: an anchor names one element of a page.
function dropAnchors(node: DNode, taken?: Set<string>) {
  const anchor = node.props?.anchor;
  if (anchor && (!taken || taken.has(anchor))) {
    delete node.props!.anchor;
    if (node.type === "list") for (const key in node.props) if (key.startsWith("visitor")) delete node.props[key];
  }
  node.children?.forEach(child => dropAnchors(child, taken));
}

/** The anchors one page, part or template uses, without the element at `except`. */
export function anchorsIn(doc: Doc, path: string, except = ""): Set<string> {
  const p = parsePath(path), out = new Set<string>();
  if (!p) return out;
  const own = except ? getNode(doc, except) : undefined;
  const walk = (nodes: DNode[] | null | undefined) => nodes?.forEach(node => {
    if (node.props?.anchor && node !== own) out.add(node.props.anchor);
    walk(node.children);
  });
  walk(nodesInScope(doc, p));
  return out;
}

// duplicate inserts a copy of a node right after it.
export function duplicate(doc: Doc, path: string, emptyRow = false): { doc: Doc; path: string } | null {
  const p = movePath(path);
  const n = getNode(doc, path);
  if (!p?.indexes.length || !n) return null;
  if (emptyRow && (n.type !== "columns" || !n.children?.length ||
      n.children.some(cell => cell.type !== "column" || cell.props?.gridCell === "true"))) return null;
  const copy = clone(n);
  if (emptyRow) copy.children?.forEach(cell => { cell.children = []; });
  // A link keeps pointing to the original. Copied list items retain category
  // labels, but their controls stay off until the author assigns a new anchor.
  dropAnchors(copy);
  return insert(doc, parentOf(path), copy, p.indexes[p.indexes.length - 1] + 1);
}

// findFirst returns the path of the first node of a type in a scope
// ("part:header"), depth first, or "".
export function findFirst(doc: Doc, scope: string, type: string): string {
  const p = parsePath(scope);
  if (!p) return "";
  const walk = (nodes: DNode[] | null | undefined, at: number[]): string => {
    for (const [i, n] of (nodes ?? []).entries()) {
      const here = [...at, i];
      if (n.type === type) return formatPath({ ...p, indexes: here });
      const inner = walk(n.children, here);
      if (inner) return inner;
    }
    return "";
  };
  const list = p.scope === "page" ? doc.pages : p.scope === "part" ? doc.parts : doc.templates;
  return walk((list?.find((x) => x.id === p.id) as { nodes: DNode[] | null } | undefined)?.nodes, []);
}

// insertNear adds a new node where the user is working: inside the
// selected container, else after the selected node, else at the end of
// the fallback scope (the current page). Nodes go only where the
// vocabulary allows them.
export function insertNear(doc: Doc, selected: string, fallback: string, node: DNode): { doc: Doc; path: string } | null {
  const p = parsePath(selected);
  const sel = selected ? getNode(doc, selected) : undefined;
  if (p && sel) {
    const allowed = (into: string, parentType?: string) =>
      insertable(doc, p.scope, parentType, formAround(doc, into) !== "").some((s) => s.type === node.type);
    if (spec(sel.type)?.container && allowed(selected, sel.type)) return insert(doc, selected, node);
    const parent = parentOf(selected);
    const parentType = p.indexes.length > 1 ? getNode(doc, parent)?.type : undefined;
    if (allowed(parent, parentType)) return insert(doc, parent, node, p.indexes[p.indexes.length - 1] + 1);
  }
  return insert(doc, fallback, node);
}

// insertAfter adds a node beside the selected element, or beside the nearest
// element around it that may have such a neighbour.
export function insertAfter(doc: Doc, selected: string, node: DNode): { doc: Doc; path: string } | null {
  for (let path = selected; path.includes("/"); path = parentOf(path)) {
    const p = parsePath(path);
    if (!p?.indexes.length || !getNode(doc, path)) return null;
    const parent = parentOf(path), type = getNode(doc, parent)?.type;
    if (!insertable(doc, p.scope, type, formAround(doc, parent) !== "").some(s => s.type === node.type)) continue;
    const added = insert(doc, parent, node, p.indexes[p.indexes.length - 1] + 1);
    if (added) return added;
  }
  return null;
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/œ/g, "oe").replace(/æ/g, "ae").replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function unique(base: string, taken: Set<string>): string {
  let s = base || "page";
  if (!/^[a-z0-9]/.test(s)) s = "p-" + s;
  let n = 2;
  let out = s;
  while (taken.has(out)) out = `${s}-${n++}`;
  return out;
}

export function addPage(doc: Doc, title: string): { doc: Doc; id: string } {
  const next = clone(doc);
  const pages = next.pages ?? (next.pages = []);
  const base = slugify(title);
  const id = unique(base, new Set(pages.map((p) => p.id)));
  const slug = unique(base, new Set(pages.map((p) => p.slug)));
  pages.push({
    id,
    slug,
    title: title.trim() || "Untitled",
    status: "draft",
    nodes: [{ type: "paragraph", props: { text: "Start writing…" } }],
  });
  return { doc: next, id };
}

export function updatePage(
  doc: Doc,
  id: string,
  patch: Partial<Pick<Page, "title" | "slug" | "status" | "template" | "seo" | "language" | "translationOf" | "belongsTo" | "translations">>,
): Doc {
  const next = clone(doc);
  const page = next.pages?.find((p) => p.id === id);
  if (!page) return doc;
  Object.assign(page, patch);
  if (page.template === "") delete page.template; // "" means automatic
  if (page.language === "") delete page.language;
  if (page.translationOf === "") delete page.translationOf;
  if (!page.belongsTo) delete page.belongsTo;
  if (page.seo && !Object.values(page.seo).some(Boolean)) delete page.seo;
  return next;
}

// removePage refuses the home page and unlinks menus and buttons that
// pointed at the removed page, so the document stays valid.
export function removePage(doc: Doc, id: string): Doc {
  const page = doc.pages?.find((p) => p.id === id);
  if (!page || page.home) return doc;
  const next = clone(doc);
  next.pages = (next.pages ?? []).filter((p) => p.id !== id);
  for (const remaining of next.pages) {
    if (remaining.translationOf === id) delete remaining.translationOf;
    if (remaining.belongsTo === id) delete remaining.belongsTo;
  }
  const unlinkItems = (items: MenuItem[] | null | undefined): MenuItem[] =>
    (items ?? []).filter((it) => it.page !== id).map((it) => ({ ...it, items: unlinkItems(it.items),
      ...(it.panel?.captionPage === id && { panel: { ...it.panel, captionPage: undefined } }) }));
  for (const m of next.menus ?? []) m.items = unlinkItems(m.items);
  const unlinkNodes = (nodes: DNode[] | null | undefined) => {
    for (const n of nodes ?? []) {
      if (n.type === "button" && n.props?.page === id) {
        n.props = { ...n.props, page: undefined, url: "/" };
        delete n.props.page;
      }
      if (n.type === "contact-form" && n.props?.privacyPage === id) delete n.props.privacyPage;
      unlinkNodes(n.children);
    }
  };
  for (const s of [...(next.parts ?? []), ...(next.templates ?? []), ...(next.pages ?? [])]) unlinkNodes(s.nodes);
  return next;
}

// previewPath is a page's file under /preview/<project>/.
export function previewPath(page: Page): string {
  return page.home ? "" : `${page.slug}/`;
}

export function setColor(doc: Doc, slug: string, value: string): Doc {
  const next = clone(doc);
  const c = next.tokens.colors?.find((x) => x.slug === slug);
  if (!c) return doc;
  c.value = value;
  return next;
}

// updatePart changes a part's settings (sticky); false removes the flag.
export function updatePart(doc: Doc, id: string, patch: { sticky?: boolean; overlay?: boolean }): Doc {
  const next = clone(doc);
  const part = next.parts?.find((p) => p.id === id);
  if (!part) return doc;
  for (const k of ["sticky", "overlay"] as const) {
    if (patch[k] === undefined) continue;
    if (patch[k]) part[k] = true;
    else delete part[k];
  }
  return next;
}

// updateSite sets website settings (S5); an empty value removes the
// field, and an empty site object is removed.
export function updateSite(doc: Doc, patch: Partial<SiteSettings>): Doc {
  const next = clone(doc);
  const site: SiteSettings = { ...next.site, ...patch };
  if (site.seo && !Object.values(site.seo).some(Boolean)) delete site.seo;
  if (!site.locales?.length) delete site.locales;
  for (const key of Object.keys(site) as (keyof SiteSettings)[]) {
    if (!site[key]) delete site[key];
  }
  if (Object.keys(site).length) next.site = site;
  else delete next.site;
  return next;
}

// Public languages are independent of the editor interface.
export const languageTag = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
export const primaryLanguage = (doc: Doc): string => doc.site?.language || "en";
export function alternateLanguage(doc: Doc, page: Page): string {
  const key = (page.language ?? "").toLowerCase();
  return doc.site?.locales?.find((locale) => locale.tag.toLowerCase() === key)?.tag ?? "";
}
export function translationParents(doc: Doc, page: Page): Page[] {
  const language = alternateLanguage(doc, page).toLowerCase();
  if (!language) return [];
  const pages = doc.pages ?? [];
  const used = new Set(pages.filter((p) => p.id !== page.id && alternateLanguage(doc, p).toLowerCase() === language).map((p) => p.translationOf));
  return pages.filter((p) => p.id !== page.id && !p.translationOf && !alternateLanguage(doc, p) && !used.has(p.id) &&
    (page.status === "draft" || p.status === "publish" || p.id === page.translationOf));
}

// templateFor is the template a page renders with (design.TemplateFor).
// Retain the reusable part when hidden so it can be restored without losing its content.
export function showOuterRegion(doc: Doc, area: OuterRegion, show: boolean): { doc: Doc; path: string } {
  const next = clone(doc);
  const parts = next.parts ??= [];
  let part = parts.find((part) => part.area === area);
  if (show && !part) {
    let id: string = area;
    for (let n = 2; parts.some((candidate) => candidate.id === id); n++) id = `${area}-${n}`;
    const fr = primaryLanguage(doc).toLowerCase().startsWith("fr");
    const name = area === "before-header" ? (fr ? "Avant l’en-tête" : "Before header") :
      (fr ? "Après le pied de page" : "After footer");
    part = { id, name, area, nodes: [{ type: "group", props: { layout: "row", padding: "0.5rem 1rem" } }] };
    parts.push(part);
  }
  if (!part) return { doc, path: "" };
  if (show && !part.nodes?.length) {
    part.nodes = [{ type: "group", props: { layout: "row", padding: "0.5rem 1rem" } }];
  }
  const wanted = part.id;
  for (const template of next.templates ?? []) {
    const nodes = (template.nodes ?? []).filter((node) => node.type !== "part" || node.props?.ref !== wanted);
    const reference: DNode = { type: "part", props: { ref: wanted } };
    template.nodes = !show ? nodes : area === "before-header" ? [reference, ...nodes] : [...nodes, reference];
  }
  return { doc: next, path: show ? `part:${wanted}/0` : "" };
}

export function templateFor(doc: Doc, page: Page | undefined): Template | undefined {
  const front = page?.home || (!!page?.translationOf && doc.pages?.some((p) => p.id === page.translationOf && p.home));
  const tries = [page?.template ?? "", ...(front ? ["front-page"] : []), "page", "index"];
  for (const id of tries) {
    const t = id ? doc.templates?.find((x) => x.id === id) : undefined;
    if (t) return t;
  }
  return undefined;
}

// The parts a layout shows, in page order.
export const partRefs = (nodes: DNode[] | null | undefined): string[] =>
  (nodes ?? []).flatMap((node) => [...(node.type === "part" && node.props?.ref ? [node.props.ref] : []), ...partRefs(node.children)]);

// Copy a shared template before editing one page's layout. Template
// parts remain shared; the page's content and other page assignments do not change.
export function copyPageLayout(doc: Doc, pageId: string, name?: string): { doc: Doc; id: string } | null {
  const next = clone(doc);
  const page = next.pages?.find((item) => item.id === pageId);
  if (!page) return null;
  const source = templateFor(next, page);
  if (!source) return null;
  const templates = next.templates ??= [];
  const id = unique(`layout-${page.id.slice(0, 42)}`, new Set(templates.map((item) => item.id)));
  templates.push({ ...clone(source), id, name: name ?? `${page.title} layout` });
  page.template = id;
  return { doc: next, id };
}

const hasType = (nodes: DNode[] | null | undefined, type: string): boolean =>
  (nodes ?? []).some((n) => n.type === type || hasType(n.children, type));

// Check toolbar availability without cloning the document.
export function canAddSidebar(doc: Doc, templateId: string): boolean {
  const template = doc.templates?.find((item) => item.id === templateId);
  return !!template && !template.sidebar && hasType(template.nodes, "content");
}

// addSidebar gives a template a sidebar on the right, making a sidebar
// part first when the design has none. null when the template has no
// content slot to sit beside.
export function addSidebar(doc: Doc, templateId: string): Doc | null {
  const next = clone(doc);
  const tpl = next.templates?.find((t) => t.id === templateId);
  if (!tpl || !hasType(tpl.nodes, "content")) return null;
  let part = next.parts?.find((p) => p.area === "sidebar");
  if (!part) {
    const taken = new Set((next.parts ?? []).map((p) => p.id));
    let id = "sidebar";
    for (let n = 2; taken.has(id); n++) id = `sidebar-${n}`;
    part = {
      id,
      name: "Sidebar",
      area: "sidebar",
      nodes: [
        { type: "heading", props: { text: "About us", level: "3" } },
        { type: "paragraph", props: { text: "A few words about the site, its opening hours or its latest news." } },
      ],
    };
    next.parts = [...(next.parts ?? []), part];
  }
  tpl.sidebar = { part: part.id, side: "right" };
  return next;
}

// setSidebar changes a template's sidebar; null removes it.
export function setSidebar(
  doc: Doc,
  templateId: string,
  patch: { side?: "left" | "right"; width?: string; height?: "" | "content" | "full" } | null,
): Doc {
  const next = clone(doc);
  const tpl = next.templates?.find((t) => t.id === templateId);
  if (!tpl?.sidebar) return doc;
  if (patch === null) {
    delete tpl.sidebar;
    return next;
  }
  if (patch.side) tpl.sidebar.side = patch.side;
  if (patch.width !== undefined) {
    if (patch.width) tpl.sidebar.width = patch.width;
    else delete tpl.sidebar.width;
  }
  if (patch.height !== undefined) {
    if (patch.height === "full") tpl.sidebar.height = "full";
    else delete tpl.sidebar.height;
  }
  return next;
}

// columnLayouts are the cell layouts of a row (a columns node). An empty
// width shares the row equally.
export const columnLayouts: { id: string; label: string; widths: string[] }[] = [
  { id: "1", label: "One cell", widths: [""] },
  { id: "2", label: "Two equal cells", widths: ["", ""] },
  { id: "3", label: "Three equal cells", widths: ["", "", ""] },
  { id: "4", label: "Four equal cells", widths: ["", "", "", ""] },
  { id: "67-33", label: "Wide and narrow", widths: ["66.66%", "33.33%"] },
  { id: "33-67", label: "Narrow and wide", widths: ["33.33%", "66.66%"] },
  { id: "75-25", label: "Three quarters and one", widths: ["75%", "25%"] },
  { id: "25-50-25", label: "Wide centre", widths: ["25%", "50%", "25%"] },
];

// columnWidths also resolves editor-only custom layout choices. Only the
// resulting widths are stored, so all exports keep using native columns.
export function columnWidths(layout: string): string[] | null {
  const preset = columnLayouts.find((candidate) => candidate.id === layout);
  if (preset) return preset.widths;
  if (layout.startsWith("ratio:")) return weightedColumns(layout.slice(6));
  const count = /^equal:([1-9]|1[0-2])$/.exec(layout)?.[1];
  return count && Number(count) <= maxColumns ? Array.from({ length: Number(count) }, () => "") : null;
}

// layoutOf names a row's current layout, or "" when it matches none.
export function layoutOf(row: DNode): string {
  const widths = (row.children ?? []).map((c) => c.props?.width ?? "");
  return columnLayouts.find((l) => l.widths.join("|") === widths.join("|"))?.id ?? "";
}

// Empty cells are authoring targets. Demo text is optional for fixtures.
export function makeRow(layout: string, empty = false): DNode {
  const widths = columnWidths(layout) ?? columnLayouts[1].widths;
  return {
    type: "columns",
    children: widths.map((w, i) => ({
      type: "column",
      ...(w ? { props: { width: w } } : {}),
      children: empty ? [] : [{ type: "paragraph", props: { text: `Cell ${i + 1}` } }],
    })),
  };
}

// setRowLayout gives the row at path a layout's cells. Cells it drops
// hand their elements to the last cell kept, so no content is lost.
export function setRowLayout(doc: Doc, path: string, layout: string): Doc {
  const widths = columnWidths(layout);
  const next = clone(doc);
  const row = getNode(next, path);
  if (!widths || row?.type !== "columns") return doc;
  const cells = row.children ?? [];
  const keep = cells.slice(0, widths.length);
  for (const dropped of cells.slice(widths.length)) {
    const last = keep[keep.length - 1];
    last.children = [...(last.children ?? []), ...(dropped.children ?? [])];
  }
  while (keep.length < widths.length) keep.push({ type: "column", children: [] });
  keep.forEach((c, i) => {
    const props: Props = { ...c.props };
    if (widths[i]) props.width = widths[i];
    else delete props.width;
    if (Object.keys(props).length) c.props = props;
    else delete c.props;
  });
  row.children = keep;
  return next;
}

// rowOf is the path of the row (columns) at or around a path, or "".
export function rowOf(doc: Doc, path: string): string {
  for (let at = path; at;) {
    if (getNode(doc, at)?.type === "columns") return at;
    const p = parsePath(at);
    if (!p || p.indexes.length <= 1) return "";
    at = parentOf(at);
  }
  return "";
}

// pageTitleOf is the path of a template's page title, or "".
export function pageTitleOf(doc: Doc, templateId: string): string {
  return findFirst(doc, `template:${templateId}`, "page-title");
}

// togglePageTitle shows the page title above a template's content slot
// (at its top when it has none), or removes it when it is there.
export function togglePageTitle(doc: Doc, templateId: string): { doc: Doc; path: string } | null {
  const tpl = doc.templates?.find((t) => t.id === templateId);
  if (!tpl) return null;
  const at = pageTitleOf(doc, templateId);
  if (at) return { doc: remove(doc, at), path: "" };
  const content = findFirst(doc, `template:${templateId}`, "content");
  const p = parsePath(content);
  if (!content || !p) return insert(doc, `template:${templateId}`, { type: "page-title" }, 0);
  return insert(doc, parentOf(content), { type: "page-title" }, p.indexes[p.indexes.length - 1]);
}

// Header and footer presets (R4, R7) rebuild a part from the site pieces
// it already has (logo or title, menu, tagline, social links, copyright),
// so a preset never loses a customised menu or link. Any other element
// stays, after the preset. The part's wrapper keeps its colours and
// spacing; only its layout changes.
type Pieces = {
  brand: DNode;
  menu?: DNode;
  tagline: DNode;
  social: DNode;
  copyright: DNode;
};
type Wrapper = Partial<Record<"layout" | "justify" | "textAlign", string>>;
// uses lists the pieces a preset places; the others keep their place
// among the remaining elements when the part already had them.
export type PartPreset = { id: string; label: string; uses: (keyof Pieces)[]; wrapper: Wrapper; build: (p: Pieces) => DNode[] };

const row = (justify: string, children: DNode[]): DNode => ({ type: "group", props: { layout: "row", justify }, children });
const centred = (n: DNode): DNode => ({ ...n, props: { ...n.props, justify: "center" } });
const opt = (n: DNode | undefined): DNode[] => (n ? [n] : []);

export const headerPresets: PartPreset[] = [
  {
    id: "classic",
    label: "Logo left, menu right",
    uses: ["brand", "menu"],
    wrapper: { layout: "row", justify: "space-between" },
    build: (p) => [p.brand, ...opt(p.menu)],
  },
  {
    id: "centred",
    label: "Centred",
    uses: ["brand", "tagline", "menu"],
    wrapper: { layout: "stack", textAlign: "center" },
    build: (p) => [
      p.brand,
      { ...p.tagline, props: { ...p.tagline.props, align: "center" } },
      ...(p.menu ? [row("center", [p.menu])] : []),
    ],
  },
  {
    id: "tagline",
    label: "Title and tagline, menu right",
    uses: ["brand", "tagline", "menu"],
    wrapper: { layout: "row", justify: "space-between" },
    build: (p) => [{ type: "group", props: { layout: "stack" }, children: [p.brand, p.tagline] }, ...opt(p.menu)],
  },
  {
    id: "social",
    label: "Logo, menu and social icons",
    uses: ["brand", "menu", "social"],
    wrapper: { layout: "row", justify: "space-between" },
    build: (p) => [p.brand, ...opt(p.menu), p.social],
  },
];

export const footerPresets: PartPreset[] = [
  {
    id: "simple",
    label: "Title and copyright",
    uses: ["brand", "copyright"],
    wrapper: { layout: "constrained" },
    build: (p) => [p.brand, p.copyright],
  },
  {
    id: "centred",
    label: "Centred",
    uses: ["social", "menu", "copyright"],
    wrapper: { layout: "stack", textAlign: "center" },
    build: (p) => [centred(p.social), ...(p.menu ? [row("center", [p.menu])] : []), p.copyright],
  },
  {
    id: "columns",
    label: "Three columns",
    uses: ["brand", "tagline", "menu", "social", "copyright"],
    wrapper: { layout: "constrained" },
    build: (p) => [
      {
        type: "columns",
        children: [
          { type: "column", children: [p.brand, p.tagline] },
          {
            type: "column",
            children: p.menu ? [{ ...p.menu, props: { ...p.menu.props, orientation: "vertical" } }] : [],
          },
          { type: "column", children: [p.social] },
        ],
      },
      p.copyright,
    ],
  },
  {
    id: "bar",
    label: "One bar",
    uses: ["copyright", "menu", "social"],
    wrapper: { layout: "row", justify: "space-between" },
    build: (p) => [p.copyright, ...opt(p.menu), p.social],
  },
];

const layoutTypes = new Set(["group", "columns", "column"]);

// applyPartPreset rebuilds the header or footer part with a preset.
export function applyPartPreset(doc: Doc, area: "header" | "footer", presetId: string, partId?: string): Doc {
  const preset = (area === "header" ? headerPresets : footerPresets).find((x) => x.id === presetId);
  const next = clone(doc);
  const part = next.parts?.find((x) => x.area === area && (partId === undefined || x.id === partId));
  if (!preset || !part) return doc;
  // Flatten the part to its elements: layout containers dissolve.
  const items: DNode[] = [];
  const walk = (ns: DNode[] | null | undefined) => {
    for (const n of ns ?? []) {
      if (layoutTypes.has(n.type)) walk(n.children);
      else items.push(n);
    }
  };
  walk(part.nodes);
  const had = new Set<DNode>();
  const take = (type: string): DNode | undefined => {
    const i = items.findIndex((n) => n.type === type);
    if (i < 0) return undefined;
    const [n] = items.splice(i, 1);
    had.add(n);
    return n;
  };
  const logo = take("site-logo");
  const title = take("site-title");
  // A logo wins; a title the logo replaces stays among the other elements.
  if (logo && title) items.unshift(title);
  const brand = logo ?? title ?? { type: "site-title", ...(area === "footer" ? { props: { level: "0" } } : {}) };
  const menuId = next.menus?.[0]?.id;
  const pieces: Pieces = {
    brand,
    menu: take("menu") ?? (menuId ? { type: "menu", props: { menu: menuId } } : undefined),
    tagline: take("site-tagline") ?? { type: "site-tagline" },
    social: take("social-links") ?? spec("social-links")!.make(next),
    copyright: take("copyright") ?? { type: "copyright" },
  };
  const built = preset.build(pieces);
  // Pieces the preset leaves out keep their place among the other
  // elements, if the part had them; made-up ones are dropped.
  for (const k of Object.keys(pieces) as (keyof Pieces)[]) {
    const n = pieces[k];
    if (n && !preset.uses.includes(k) && had.has(n)) items.push(n);
  }
  const old = part.nodes?.find((n) => n.type === "group" && n.props?.tag === area);
  const props: Props = { ...(old?.props ?? { tag: area, padding: "1.5rem" }) };
  delete props.layout;
  delete props.justify;
  delete props.textAlign;
  for (const [k, v] of Object.entries(preset.wrapper)) if (v) props[k] = v;
  part.nodes = [{ type: "group", props, children: built }, ...items];
  return next;
}

// stable is JSON with sorted keys, so equal values compare equal.
const stable = (v: unknown): string =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)))
      : x,
  );

// A save may recreate the node object without changing its contents.
export const sameNode = (a: DNode | undefined, b: DNode | undefined): boolean =>
  a === b || (!!a && !!b && stable(a) === stable(b));

// presetOf names the preset a part matches, or "".
export function presetOf(doc: Doc, area: "header" | "footer", partId?: string): string {
  const list = area === "header" ? headerPresets : footerPresets;
  for (const p of list) {
    const again = applyPartPreset(doc, area, p.id, partId);
    if (stable(again.parts) === stable(doc.parts)) return p.id;
  }
  return "";
}

// placeSlideshow moves a slideshow to the top of a page, or into the
// header part (below its row, so on every page). R17, atlas screen 7.
export type SlideshowPlace = "page" | "header";
export function slideshowPlace(doc: Doc, path: string, pageId: string, headerId?: string): SlideshowPlace | undefined {
  const location = parsePath(path);
  if (!location || location.indexes.length !== 1) return undefined;
  if (location.scope === "page" && location.id === pageId && location.indexes[0] === 0) return "page";
  const header = doc.parts?.find((p) => p.area === "header" && (headerId === undefined || p.id === headerId));
  if (location.scope === "part" && location.id === header?.id) return "header";
  return undefined;
}
export function placeSlideshow(doc: Doc, path: string, where: SlideshowPlace, pageId: string, headerId?: string): { doc: Doc; path: string } | null {
  const node = getNode(doc, path);
  const header = doc.parts?.find((p) => p.area === "header" && (headerId === undefined || p.id === headerId));
  if (node?.type !== "slideshow" || (where === "header" && !header) || (where === "page" && !pageId)) return null;
  if (slideshowPlace(doc, path, pageId, headerId) === where) return { doc, path };
  const without = remove(doc, path);
  return where === "header"
    ? insert(without, `part:${header!.id}`, node, header!.nodes?.length ?? 0)
    : insert(without, `page:${pageId}`, node, 0);
}

// Menu presets (R17, atlas screen 8): looks for the whole menu, set as
// the menu's element defaults (tokens.elements.menu), so every target draws
// them. Colours come from the base text and background, which every design
// has. Applying one replaces the menu defaults; Plain clears them.
export type MenuPreset = { id: string; label: string; props: (doc: Doc) => Record<string, string> };
export const menuPresets: MenuPreset[] = [
  { id: "plain", label: "Plain", props: () => ({}) },
  {
    id: "caps",
    label: "Capitals",
    props: () => ({ textTransform: "uppercase", letterSpacing: "0.08em", fontWeight: "600" }),
  },
  {
    id: "bar",
    label: "Bar",
    props: (doc) => ({
      background: doc.tokens.base.text,
      color: doc.tokens.base.background,
      padding: "0.5rem 1rem",
      borderRadius: "4px",
    }),
  },
  {
    id: "outline",
    label: "Outline",
    props: (doc) => ({
      borderWidth: "1px",
      borderStyle: "solid",
      borderColor: doc.tokens.base.text,
      borderRadius: "999px",
      padding: "0.25rem 1rem",
    }),
  },
];

export function applyMenuPreset(doc: Doc, id: string): Doc {
  const p = menuPresets.find((x) => x.id === id);
  if (!p) return doc;
  const props = p.props(doc);
  return updateTokens(doc, (t) => {
    const elements = { ...t.elements };
    if (Object.keys(props).length) elements.menu = props;
    else delete elements.menu;
    if (Object.keys(elements).length) t.elements = elements;
    else delete t.elements;
  });
}

// menuPresetOf names the preset the menu defaults match, or "".
export function menuPresetOf(doc: Doc): string {
  const cur = stable(doc.tokens.elements?.menu ?? {});
  return menuPresets.find((p) => stable(p.props(doc)) === cur)?.id ?? "";
}

// uniqueAreaName is a widget area name not yet used in the design.
export function uniqueAreaName(doc: Doc): string {
  return uniqueAreaNames(doc, 1)[0];
}

// uniqueAreaNames gives count names, none used in the design nor repeated.
export function uniqueAreaNames(doc: Doc, count: number): string[] {
  const used = new Set<string>();
  const walk = (nodes: DNode[] | null | undefined) => {
    for (const n of nodes ?? []) {
      if (n.type === "area" && n.props?.name) used.add(n.props.name);
      walk(n.children);
    }
  };
  for (const o of [...(doc.parts ?? []), ...(doc.templates ?? [])]) walk(o.nodes);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    let name = "widgets";
    for (let n = 2; used.has(name); n++) name = `widgets-${n}`;
    used.add(name);
    out.push(name);
  }
  return out;
}

// areaRow is a row of widget areas, one per cell (atlas: Add Row, Add
// Cell, Widget Areas as one control).
export function areaRow(doc: Doc, cells: number): DNode {
  const width = `${Math.round(10000 / cells) / 100}%`;
  return {
    type: "columns",
    children: uniqueAreaNames(doc, cells).map((name, i) => ({
      type: "column",
      props: { width },
      children: [{ type: "area", props: { name, label: `Widgets ${i + 1}` } }],
    })),
  };
}

// anchorsOf includes the stable page ID so identical anchors on different
// pages, and page title or route changes, cannot change the chosen target.
export function anchorsOf(pages: Doc["pages"]): { anchor: string; pageId: string; page: string }[] {
  const out: { anchor: string; pageId: string; page: string }[] = [];
  const walk = (nodes: DNode[] | null | undefined, page: Page) => {
    for (const n of nodes ?? []) {
      if (n.props?.anchor) out.push({ anchor: n.props.anchor, pageId: page.id, page: page.title });
      walk(n.children, page);
    }
  };
  for (const p of pages ?? []) walk(p.nodes, p);
  return out;
}

// setSiteTitle changes the name visitors see. The project, its folder and
// its theme keep their own name.
export function setSiteTitle(doc: Doc, title: string): Doc {
  const next = clone(doc);
  next.meta.name = title;
  return next;
}

// setMeta changes the design's description (the site tagline).
export function setDescription(doc: Doc, description: string): Doc {
  const next = clone(doc);
  next.meta.description = description;
  return next;
}

// setThemeDetail changes who made the design, or its version, as a CMS lists
// them with the exported theme.
export function setThemeDetail(doc: Doc, detail: "author" | "version", value: string): Doc {
  const next = clone(doc);
  next.meta[detail] = value;
  return next;
}

// s7Specs are the S7 node types (ADR 0015), template-only and pending
// until ready.s7.
function s7Specs(): Spec[] {
  const pending = {
    get pending() {
      return ready.s7 ? undefined : "R19 · S7";
    },
  };
  const yesNo = (key: string, label: string): Field => ({
    key,
    label,
    kind: "select",
    options: [
      { value: "", label: "No" },
      { value: "true", label: "Yes" },
    ],
  });
  const simple = (type: string, label: string, fields: Field[] = []): Spec =>
    Object.defineProperties(
      { type, label, templateOnly: true, fields, make: () => ({ type }) } as Spec,
      Object.getOwnPropertyDescriptors(pending),
    );
  return [
    Object.defineProperties(
      {
        type: "post-list",
        label: "List of posts",
        container: true,
        templateOnly: true,
        fields: [
          { key: "count", label: "Posts", kind: "text" },
          {
            key: "layout",
            label: "Layout",
            kind: "select",
            options: [
              { value: "", label: "List" },
              { value: "grid", label: "Grid" },
            ],
          },
          { key: "columns", label: "Columns", kind: "select", options: ["2", "3", "4"].map((v) => ({ value: v, label: v })) },
        ],
        make: () => ({
          type: "post-list",
          props: { count: "6", layout: "grid", columns: "3" },
          children: [
            { type: "post-image", props: { link: "true" } },
            { type: "post-title", props: { level: "2", link: "true" } },
            { type: "post-excerpt" },
          ],
        }),
      } as Spec,
      Object.getOwnPropertyDescriptors(pending),
    ),
    simple("post-title", "Post title", [yesNo("link", "Link to the post")]),
    simple("post-date", "Post date"),
    simple("post-author", "Post author"),
    simple("post-excerpt", "Post excerpt", [{ key: "words", label: "Words (10–100)", kind: "text" }]),
    simple("post-image", "Featured image", [yesNo("link", "Link to the post")]),
    simple("post-categories", "Post categories"),
    simple("post-read-more", "Read more", [{ key: "text", label: "Text", kind: "text" }]),
    simple("pagination", "Pagination"),
    Object.defineProperties(
      {
        type: "breadcrumbs",
        label: "Breadcrumbs",
        notInPages: true,
        fields: [
          {
            key: "separator",
            label: "Separator",
            kind: "select",
            options: ["›", "/", "»", "|"].map((v) => ({ value: v, label: v })),
          },
          { key: "home", label: "Home label", kind: "text" },
        ],
        make: () => ({ type: "breadcrumbs" }),
      } as Spec,
      Object.getOwnPropertyDescriptors(pending),
    ),
  ];
}

// ---- Posts (S7, ADR 0015) ----------------------------------------------------

// PostView is the post template on the canvas: the list of posts
// (archive) or one post (single). "" shows the open page.
export type PostView = "" | "archive" | "single";

// previewPosts and firstSamplePost mirror design.PreviewPosts and the
// first of design.SamplePosts (samples.go; doc.test.ts reads it).
export const previewPosts = "_posts";
export const firstSamplePost = "a-new-season";

// postPreviewPath is the canvas address that draws a post template with
// the sample posts (contract §2.8).
export function postPreviewPath(view: Exclude<PostView, "">): string {
  return view === "archive" ? `${previewPosts}/` : `${previewPosts}/${firstSamplePost}/`;
}

// postTemplate is the template that draws a post view: single or archive,
// else index (design.TemplateFor for posts).
export function postTemplate(doc: Doc, view: Exclude<PostView, "">): Template | undefined {
  return doc.templates?.find((t) => t.id === view) ?? doc.templates?.find((t) => t.id === "index");
}

// postTemplateNodes are what a new single or archive template holds in
// place of the page's content: breadcrumbs, the title, date, author and
// categories, the featured image and the text for one post; a grid of
// posts and page numbers for a list.
function postTemplateNodes(view: Exclude<PostView, "">): DNode[] {
  if (view === "single")
    return [
      { type: "breadcrumbs", props: { separator: "›" } },
      { type: "post-title", props: { level: "1" } },
      {
        type: "group",
        props: { layout: "row" },
        children: [{ type: "post-date" }, { type: "post-author" }, { type: "post-categories" }],
      },
      { type: "post-image", props: { ratio: "16:9" } },
      { type: "content" },
    ];
  return [
    { type: "page-title" },
    spec("post-list")!.make(undefined as unknown as Doc),
    { type: "pagination", props: { style: "numbers" } },
  ];
}

const postTemplateBase = (doc: Doc) =>
  doc.templates?.find((t) => t.id === "index") ?? doc.templates?.find((t) => t.id === "page");
const missingPostTemplates = (doc: Doc) =>
  (["single", "archive"] as const).filter((id) => !doc.templates?.some((t) => t.id === id));

// Only inspect template IDs while building the ribbon. Clone the design on click.
export function canAddPostTemplates(doc: Doc): boolean {
  return !!postTemplateBase(doc) && missingPostTemplates(doc).length > 0;
}

// addPostTemplates adds the single and archive templates the design lacks,
// built from the index template (else the page template) so they share its
// header, footer and sidebar: its content node becomes the post nodes.
// null when both exist or there is no template to start from.
export function addPostTemplates(doc: Doc): Doc | null {
  const base = postTemplateBase(doc);
  const missing = missingPostTemplates(doc);
  if (!base || !missing.length) return null;
  const next = clone(doc);
  for (const id of missing) {
    const tpl = clone(base);
    tpl.id = id;
    tpl.name = id === "single" ? "Post" : "Posts";
    const post = postTemplateNodes(id);
    let replacement = post;
    // An archive has a query instead of a content slot. Keep the shared
    // sidebar next to that query using ordinary columns and a part reference;
    // Template.sidebar itself requires a content slot.
    if (id === "archive" && tpl.sidebar) {
      const { part, side, width, height } = tpl.sidebar;
      const content: DNode = { type: "column", children: post };
      const sidebar: DNode = {
        type: "column",
        props: { width: width || "30%", ...(height === "full" ? { minHeight: "100vh" } : {}) },
        children: [{ type: "part", props: { ref: part } }],
      };
      replacement = [{ type: "columns", children: side === "left" ? [sidebar, content] : [content, sidebar] }];
      delete tpl.sidebar;
    }
    const swap = (nodes: DNode[] | null | undefined): [DNode[], boolean] => {
      let done = false;
      const out: DNode[] = [];
      for (const n of nodes ?? []) {
        if (!done && n.type === "content") {
          out.push(...replacement);
          done = true;
          continue;
        }
        if (!done && n.children) {
          const [kids, found] = swap(n.children);
          if (found) {
            out.push({ ...n, children: kids });
            done = true;
            continue;
          }
        }
        out.push(n);
      }
      return [out, done];
    };
    const [nodes, found] = swap(tpl.nodes);
    // Drop a page-title the base already had next to its content: the
    // single template has the post title; the archive brings its own.
    tpl.nodes = found ? dropFirstOutsidePost(nodes, post) : [...(tpl.nodes ?? []), ...replacement];
    // Only copied template-owned areas get new names. The referenced
    // sidebar, header and footer parts are deliberately shared.
    const areas: DNode[] = [];
    const collectAreas = (list: DNode[] | null | undefined) => {
      for (const node of list ?? []) {
        if (node.type === "area") areas.push(node);
        collectAreas(node.children);
      }
    };
    collectAreas(tpl.nodes);
    const names = uniqueAreaNames(next, areas.length);
    for (let i = 0; i < areas.length; i++) areas[i].props = { ...areas[i].props, name: names[i] };
    next.templates = [...(next.templates ?? []), tpl];
  }
  return next;
}

// dropFirstOutsidePost removes the base template's own page-title (one not
// among the post nodes just placed).
function dropFirstOutsidePost(nodes: DNode[], post: DNode[]): DNode[] {
  let dropped = false;
  const walk = (list: DNode[]): DNode[] =>
    list.flatMap((n) => {
      if (!dropped && n.type === "page-title" && !post.includes(n)) {
        dropped = true;
        return [];
      }
      return n.children ? [{ ...n, children: walk(n.children) }] : [n];
    });
  return walk(nodes);
}

// ---- Tokens ------------------------------------------------------------------

export type Tokens = Doc["tokens"];
/** The tokens a run of words can use, for the writing tools. */
export const wordTokens = ({ tokens }: Doc) => ({
  colours: tokens.colors ?? [],
  fonts: (tokens.fonts ?? []).map(({ slug, name, stack }) => ({ slug, name, value: stack })),
  sizes: tokens.fontSizes ?? [],
});

export type TokenList = "colors" | "fonts" | "fontSizes" | "spacing";

// updateTokens edits a copy of the tokens.
export function updateTokens(doc: Doc, mutate: (t: Tokens) => void): Doc {
  const next = clone(doc);
  mutate(next.tokens);
  return next;
}

// ---- Vocabulary (mirrors internal/domain/design/vocabulary.go) ----------------

export type FieldKind =
  "text" | "longtext" | "select" | "color" | "length" | "page" | "menu" | "part" | "url" | "image" | "video" | "icon";
export interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  options?: { value: string; label: string }[];
  required?: boolean;
}
export interface Spec {
  type: string;
  label: string;
  container?: boolean;
  templateOnly?: boolean;
  // pending: in the schema, but not yet compiled (or reported) by every
  // target, so Studio does not offer it. The value names the plan item.
  pending?: string;
  // parent: the only container type this node may go in.
  parent?: string;
  // notInPages: allowed in templates and parts only (areas).
  notInPages?: boolean;
  fields: Field[];
  // make returns a valid new node of this type for doc.
  make: (doc: Doc) => DNode;
}

// "value" or "value:Label", for values whose own word would not help.
const opts = (...values: string[]) => values.map((v) => {
  const [value, label] = v.split(":");
  return { value, label: label ?? (value || "Default") };
});
const align: Field = { key: "align", label: "Alignment", kind: "select", options: opts("", "left", "center", "right") };
const length = (key: string, label: string): Field => ({ key, label, kind: "length" });

// Mirrors design.SocialServices.
export const socialServices = [
  "bluesky",
  "facebook",
  "github",
  "instagram",
  "linkedin",
  "mail",
  "mastodon",
  "pinterest",
  "threads",
  "tiktok",
  "whatsapp",
  "x",
  "youtube",
  "link",
];

// The targets and editor read the same static glyph catalogue.

// The video element's fields; ratio joins them with S6b.
const videoFields: Field[] = [
  { key: "src", label: "Video file (.mp4, .webm, .ogv)", kind: "video", required: true },
  { key: "poster", label: "Poster image", kind: "image" },
  {
    key: "loop",
    label: "Loop",
    kind: "select",
    options: [
      { value: "", label: "No" },
      { value: "true", label: "Yes" },
    ],
  },
  {
    key: "autoplay",
    label: "Autoplay (muted)",
    kind: "select",
    options: [
      { value: "", label: "No" },
      { value: "true", label: "Yes" },
    ],
  },
];
const ratioField: Field = {
  key: "ratio",
  label: "Shape",
  kind: "select",
  options: ["16:9", "4:3", "1:1", "9:16"].map((v) => ({ value: v, label: v })),
};

const descriptionPairs = (): DNode[] => [
  { type: "description-item", props: { text: "Term" }, children: [{ type: "paragraph", props: { text: "Definition" } }] },
];

export const specs: Spec[] = [
  {
    type: "contact-form",
    label: "Contact form",
    fields: [
      { key: "nameLabel", label: "Name field label", kind: "text" },
      { key: "emailLabel", label: "Email field label", kind: "text" },
      { key: "messageLabel", label: "Message field label", kind: "text" },
      { key: "submitLabel", label: "Send button label", kind: "text" },
      { key: "privacyPage", label: "Privacy policy page", kind: "page" },
    ],
    make: () => ({ type: "contact-form" }),
  },
  {
    type: "group",
    label: "Group",
    container: true,
    fields: [
      {
        key: "tag",
        label: "HTML element",
        kind: "select",
        options: opts("", "div:Plain box (div)", "header", "footer", "main", "section", "aside", "nav"),
      },
      { key: "layout", label: "Layout", kind: "select", options: opts("", "stack:One under the other", "row:Side by side", "constrained:Centred, text width", "wrap:Side by side, tops lined up", "adaptive-grid:Cards that fit the space") },
      { key: "justify", label: "Justify", kind: "select", options: opts("", "start", "center", "end", "space-between:Spread apart") },
      length("gap", "Gap"),
    ],
    make: () => ({ type: "group", props: { layout: "stack" }, children: [] }),
  },
  {
    type: "columns",
    label: "Columns",
    container: true,
    fields: [length("gap", "Gap")],
    make: () => makeRow("2", true),
  },
  {
    type: "column",
    label: "Column",
    container: true,
    parent: "columns",
    fields: [length("width", "Width")],
    make: () => ({ type: "column", children: [] }),
  },
  {
    type: "spacer",
    label: "Spacer",
    fields: [{ ...length("height", "Height"), required: true }],
    make: () => ({ type: "spacer", props: { height: "2rem" } }),
  },
  {
    type: "heading",
    label: "Heading",
    fields: [
      { key: "text", label: "Text", kind: "text", required: true },
      { key: "level", label: "Level", kind: "select", options: opts("", "1", "2", "3", "4", "5", "6") },
      align,
    ],
    make: () => ({ type: "heading", props: { text: "Heading" } }),
  },
  {
    type: "paragraph",
    label: "Paragraph",
    fields: [{ key: "text", label: "Text", kind: "longtext" }, align],
    make: () => ({ type: "paragraph", props: { text: "Write something…" } }),
  },
  {
    type: "button",
    label: "Button",
    fields: [
      { key: "text", label: "Label", kind: "text", required: true },
      { key: "page", label: "Links to page", kind: "page" },
      { key: "url", label: "…or URL", kind: "url" },
      { key: "download", label: "…or download", kind: "text" },
      { key: "style", label: "Style", kind: "select", options: opts("", "fill:Filled", "outline:Outline", "text:Text link") },
    ],
    make: () => ({ type: "button", props: { text: "Learn more", url: "#" } }),
  },
  {
    type: "image",
    label: "Image",
    fields: [
      { key: "src", label: "Image", kind: "image", required: true },
      { key: "alt", label: "Alternative text", kind: "text" },
      { key: "caption", label: "Caption", kind: "text" },
      { key: "captionPlacement", label: "Caption placement", kind: "select", options: [
        { value: "", label: "Below the photo" }, { value: "overlay", label: "On the photo" },
      ] },
      { key: "captionTone", label: "Label background", kind: "select", options: [
        { value: "", label: "Dark label" }, { value: "light", label: "Light label" }, { value: "blue", label: "Blue label" },
      ] },
      { key: "captionFixedBackground", label: "Label background", kind: "text" },
      length("width", "Width"),
    ],
    make: () => ({ type: "image", props: { src: "", alt: "" } }), // a source can be added after saving the draft
  },
  {
    type: "site-title",
    label: "Site title",
    fields: [{ key: "level", label: "Heading level", kind: "select", options: opts("", "0:Not a heading", "1", "2", "3") }],
    make: () => ({ type: "site-title" }),
  },
  {
    type: "menu",
    label: "Menu",
    fields: [
      { key: "menu", label: "Menu", kind: "menu", required: true },
      { key: "menuDisplay", label: "Menu display", kind: "select", options: [
        { value: "", label: "Navigation menu" }, { value: "resources", label: "Resource links" },
        { value: "rows", label: "Shortcut rows" }, { value: "tiles", label: "Shortcut tiles" },
      ] },
      {
        key: "orientation",
        label: "Orientation",
        kind: "select",
        options: [
          { value: "", label: "Horizontal" },
          { value: "vertical", label: "Vertical" },
        ],
      },
      {
        key: "overlay",
        label: "Collapse behind a menu button",
        kind: "select",
        options: [
          { value: "", label: "On phones" },
          { value: "tablet", label: "On phones and tablets" },
          { value: "always", label: "Always" },
          { value: "never", label: "Never" },
        ],
      },
      length("itemGap", "Space between items"),
      {
        key: "submenu",
        label: "Submenus open",
        kind: "select",
        // S7: mega opens a top-level item's submenu as a wide panel of
        // columns, offered once both targets compile it (ready.s7).
        get options() {
          return [
            { value: "", label: "On hover" },
            { value: "click", label: "On click" },
            ...(ready.s7 ? [{ value: "mega", label: "As a mega panel" }] : []),
          ];
        },
      },
      { key: "activeStyle", label: "Mark the active item", kind: "select", options: [
        { value: "", label: "Colour only" }, { value: "line", label: "Line underneath" }, { value: "bold", label: "Bold" },
      ] },
      { key: "activeColor", label: "Active item colour", kind: "color" },
      { key: "panelPlacement", label: "Mega panels open", kind: "select", options: [
        { value: "", label: "Under the menu words" }, { value: "header", label: "Under the header" }, { value: "window", label: "Under the header, full width" },
      ] },
      { key: "panelBackdrop", label: "Behind a Mega panel", kind: "select", options: [
        { value: "", label: "Unchanged" }, { value: "dim", label: "Dim the page" },
      ] },
    ],
    make: (doc) => ({ type: "menu", props: { menu: doc.menus?.[0]?.id ?? "" } }),
  },
  {
    type: "site-logo",
    label: "Site logo",
    fields: [
      { key: "src", label: "Image", kind: "image", required: true },
      { key: "alt", label: "Alternative text", kind: "text" },
      length("width", "Width"),
    ],
    make: () => ({ type: "site-logo", props: { src: "", alt: "" } }),
  },
  {
    type: "site-tagline",
    label: "Site tagline",
    fields: [align],
    make: () => ({ type: "site-tagline" }),
  },
  {
    type: "social-links",
    label: "Social links",
    container: true,
    fields: [
      { key: "justify", label: "Justify", kind: "select", options: opts("", "start", "center", "end") },
      { key: "size", label: "Icon size", kind: "select", options: opts("", "small", "normal", "large") },
    ],
    make: () => ({
      type: "social-links",
      children: [{ type: "social-link", props: { service: "instagram", url: "https://instagram.com/" } }],
    }),
  },
  {
    type: "social-link",
    label: "Social link",
    parent: "social-links",
    fields: [
      {
        key: "service",
        label: "Service",
        kind: "select",
        options: socialServices.map((v) => ({ value: v, label: v })),
        required: true,
      },
      { key: "url", label: "Address", kind: "url", required: true },
      { key: "label", label: "Label", kind: "text" },
    ],
    make: () => ({ type: "social-link", props: { service: "link", url: "" } }),
  },
  {
    type: "copyright",
    label: "Copyright",
    fields: [
      { key: "holder", label: "Holder (default: site name)", kind: "text" },
      { key: "from", label: "From year", kind: "text" },
    ],
    make: () => ({ type: "copyright" }),
  },
  {
    type: "list",
    label: "List",
    container: true,
    fields: [
      {
        key: "ordered",
        label: "Numbered",
        kind: "select",
        options: [
          { value: "", label: "No (bullets)" },
          { value: "true", label: "Yes" },
        ],
      },
      { key: "start", label: "Start at", kind: "text" },
      { key: "numberStyle", label: "Number style", kind: "select", options: [
        { value: "", label: "1, 2, 3" }, { value: "decimal-leading-zero", label: "01, 02, 03" },
        { value: "lower-alpha", label: "a, b, c" }, { value: "upper-alpha", label: "A, B, C" },
        { value: "lower-roman", label: "i, ii, iii" }, { value: "upper-roman", label: "I, II, III" },
      ] },
      { key: "reversed", label: "Reverse numbering", kind: "select", options: [{ value: "", label: "No" }, { value: "true", label: "Yes" }] },
      { key: "listColumns", label: "List columns", kind: "select", options: [
        { value: "", label: "1 column" }, { value: "2", label: "2 columns" },
        { value: "3", label: "3 columns" }, { value: "4", label: "4 columns" },
      ] },
    ],
    make: () => ({
      type: "list",
      children: [
        { type: "list-item", props: { text: "First point" } },
        { type: "list-item", props: { text: "Second point" } },
      ],
    }),
  },
  {
    type: "list-item",
    label: "List item",
    parent: "list",
    fields: [{ key: "text", label: "Text", kind: "text", required: true }],
    make: () => ({ type: "list-item", props: { text: "New point" } }),
  },
  { type: "published-page-list", label: "Published pages list", fields: [],
    make: () => ({ type: "published-page-list", props: { pageListLimit: "6" } }) },
  {
    type: "download-list", label: "Download list", fields: [],
    make: () => ({ type: "download-list" }),
  },
  {
    type: "description-list", label: "Description list", container: true,
    fields: [{ key: "descriptionLayout", label: "Description layout", kind: "select", options: [
      { value: "", label: "Stacked" }, { value: "columns", label: "Two columns" }, { value: "table", label: "Ruled rows" },
    ] }],
    make: () => ({ type: "description-list", children: descriptionPairs() }),
  },
  {
    type: "description-item", label: "Term and definition", container: true, parent: "description-list",
    fields: [{ key: "text", label: "Term", kind: "text", required: true }],
    make: () => descriptionPairs()[0],
  },
  {
    type: "details",
    label: "Expandable section",
    container: true,
    fields: [
      { key: "summary", label: "Toggle label", kind: "text", required: true },
      { key: "open", label: "Default state on the site", kind: "select", options: [
        { value: "", label: "Collapsed" }, { value: "true", label: "Expanded" },
      ] },
      { key: "toggleStyle", label: "Toggle looks like", kind: "select", options: [
        { value: "", label: "Plain words" }, { value: "fill", label: "Filled button" }, { value: "outline", label: "Outlined button" },
      ] },
      { key: "toggleMark", label: "Toggle mark", kind: "select", options: [
        { value: "", label: "Solid triangle" }, { value: "arrow", label: "Thin arrow" }, { value: "plus", label: "Plus and minus" },
        { value: "play", label: "Play sign" }, { value: "none", label: "None" },
      ] },
      { key: "toggleColor", label: "Toggle colour", kind: "color" },
    ],
    make: () => ({ type: "details", props: { summary: "More information" },
      children: [{ type: "paragraph", props: { text: "Add your expanded content here." } }] }),
  },
  {
    type: "quote",
    label: "Quote",
    fields: [
      { key: "text", label: "Quote", kind: "longtext", required: true },
      { key: "cite", label: "Source", kind: "text" },
      align,
    ],
    make: () => ({ type: "quote", props: { text: "A few words worth repeating." } }),
  },
  {
    type: "separator",
    label: "Separator",
    fields: [{ key: "style", label: "Style", kind: "select", options: opts("", "wide", "dots", "wave") }],
    make: () => ({ type: "separator" }),
  },
  {
    type: "video",
    label: "Video",
    get fields(): Field[] {
      return [...videoFields, ...(ready.s6b ? [ratioField] : [])];
    },
    make: () => ({ type: "video", props: { src: "" } }),
  },
  {
    type: "language-switcher",
    label: "Language switcher",
    fields: [
      { key: "languageNames", label: "Show languages as", kind: "select", options: [
        { value: "", label: "Names" }, { value: "code", label: "Short codes (EN, FR)" },
      ] },
      { key: "label", label: "Accessible label", kind: "text" },
    ],
    make: () => ({ type: "language-switcher" }),
  },
  // S7 (R19, ADR 0015): posts are designed in templates; their content
  // stays in the CMS. Pending until both targets compile them (ready.s7).
  ...s7Specs(),
  // S6b (R21): embeds that ask the visitor before loading anything from
  // another site. Pending until both targets compile them (ready.s6b).
  {
    type: "map",
    label: "Map",
    get pending() {
      return ready.s6b ? undefined : "R21 · S6b";
    },
    fields: [
      { key: "label", label: "Place name", kind: "text", required: true },
      { key: "lat", label: "Latitude", kind: "text", required: true },
      { key: "lng", label: "Longitude", kind: "text", required: true },
      { key: "zoom", label: "Zoom (1–19)", kind: "text" },
      length("height", "Height"),
    ],
    make: () => ({ type: "map", props: { label: "Our place", lat: "51.5074", lng: "-0.1278", zoom: "15" } }),
  },
  {
    type: "embed",
    label: "YouTube or Vimeo",
    get pending() {
      return ready.s6b ? undefined : "R21 · S6b";
    },
    fields: [
      {
        key: "provider",
        label: "Site",
        kind: "select",
        options: [
          { value: "youtube", label: "YouTube" },
          { value: "vimeo", label: "Vimeo" },
        ],
        required: true,
      },
      { key: "video", label: "Video ID", kind: "text", required: true },
      { key: "title", label: "Title (for screen readers)", kind: "text", required: true },
      {
        key: "ratio",
        label: "Shape",
        kind: "select",
        options: ["16:9", "4:3", "1:1", "9:16"].map((v) => ({ value: v, label: v })),
      },
      { key: "start", label: "Start at (seconds)", kind: "text" },
    ],
    make: () => ({ type: "embed", props: { provider: "youtube", video: "", title: "Video" } }),
  },
  {
    type: "icon",
    label: "Icon",
    fields: [
      { key: "name", label: "Icon", kind: "icon", required: true },
      length("size", "Size"),
      { key: "label", label: "Label (empty: decorative)", kind: "text" },
    ],
    make: () => ({ type: "icon", props: { name: "star" } }),
  },
  {
    type: "table",
    label: "Table",
    container: true,
    fields: [
      { key: "caption", label: "Caption", kind: "text" },
      {
        key: "header",
        label: "First row is a header",
        kind: "select",
        options: [
          { value: "", label: "No" },
          { value: "true", label: "Yes" },
        ],
      },
      {
        key: "rowHeaders",
        label: "First column is a header",
        kind: "select",
        options: [
          { value: "", label: "No" },
          { value: "true", label: "Yes" },
        ],
      },
      { key: "lines", label: "Lines", kind: "select", options: [
        { value: "", label: "Around every cell" }, { value: "rows", label: "Between rows only" }, { value: "none", label: "None" },
      ] },
      { key: "lineColor", label: "Line colour", kind: "color" },
      { key: "captionPlacement", label: "Caption placement", kind: "select", options: [
        { value: "", label: "Below the table" }, { value: "above", label: "Above the table" },
      ] },
      { key: "captionAlign", label: "Caption alignment", kind: "select", options: [
        { value: "", label: "Centre" }, { value: "left", label: "Left" }, { value: "right", label: "Right" },
      ] },
    ],
    make: () => ({
      type: "table",
      props: { header: "true" },
      children: [
        {
          type: "table-row",
          children: [
            { type: "table-cell", props: { text: "Day" } },
            { type: "table-cell", props: { text: "Hours" } },
          ],
        },
        {
          type: "table-row",
          children: [
            { type: "table-cell", props: { text: "Monday" } },
            { type: "table-cell", props: { text: "8–18" } },
          ],
        },
      ],
    }),
  },
  {
    type: "table-row",
    label: "Table row",
    container: true,
    parent: "table",
    fields: [],
    make: () => ({ type: "table-row", children: [{ type: "table-cell" }] }),
  },
  {
    type: "table-cell",
    label: "Table cell",
    parent: "table-row",
    fields: [{ key: "text", label: "Text", kind: "text" }, align],
    make: () => ({ type: "table-cell" }),
  },
  {
    type: "slideshow",
    label: "Slideshow",
    container: true,
    fields: [
      { key: "transition", label: "Transition", kind: "select", options: opts("", "slide", "fade") },
      { key: "interval", label: "Seconds per slide (2–30)", kind: "text" },
      {
        key: "autoplay",
        label: "Autoplay",
        kind: "select",
        options: [
          { value: "", label: "No" },
          { value: "true", label: "Yes" },
        ],
      },
      {
        key: "arrows",
        label: "Arrows",
        kind: "select",
        options: [
          { value: "", label: "Show" },
          { value: "hide", label: "Hide" },
        ],
      },
      {
        key: "dots",
        label: "Dots",
        kind: "select",
        options: [
          { value: "", label: "Show" },
          { value: "hide", label: "Hide" },
        ],
      },
    ],
    make: () => ({
      type: "slideshow",
      children: [
        { type: "slide", props: { minHeight: "50vh" }, children: [{ type: "heading", props: { text: "First slide" } }] },
        { type: "slide", props: { minHeight: "50vh" }, children: [{ type: "heading", props: { text: "Second slide" } }] },
      ],
    }),
  },
  {
    type: "slide",
    label: "Slide",
    container: true,
    parent: "slideshow",
    fields: [],
    make: () => ({ type: "slide", props: { minHeight: "50vh" }, children: [{ type: "heading", props: { text: "New slide" } }] }),
  },
  {
    type: "choice",
    label: "Choice",
    container: true,
    fields: [
      { key: "text", label: "Question", kind: "text", required: true },
      { key: "choiceLabel", label: "Show the question", kind: "select", options: [
        { value: "", label: "Above the options" }, { value: "hidden", label: "Only to screen readers" },
      ] },
      { key: "choiceStyle", label: "Option style", kind: "select", options: [
        { value: "", label: "Joined buttons" }, { value: "separate", label: "Separate buttons" }, { value: "marks", label: "List with round marks" },
      ] },
      { key: "choiceWidth", label: "Option width", kind: "select", options: [
        { value: "", label: "As wide as the words" }, { value: "full", label: "Across the full width" },
      ] },
      { key: "choiceColor", label: "Picked option colour", kind: "color" },
    ],
    make: (doc) => ({ type: "choice", props: { text: "Choose one", choiceName: unique("choice", choiceNames(doc)) }, children: [
      { type: "choice-option", props: { text: "First option", chosen: "true" } }, { type: "choice-option", props: { text: "Second option" } },
    ] }),
  },
  {
    type: "choice-option",
    label: "Option",
    parent: "choice",
    fields: [{ key: "text", label: "Option", kind: "text", required: true }],
    make: () => ({ type: "choice-option", props: { text: "New option" } }),
  },
  {
    type: "form",
    label: "Form",
    container: true,
    fields: [
      { key: "text", label: "Send button", kind: "text", required: true },
      { key: "formStyle", label: "Field style", kind: "select", options: [
        { value: "", label: "Outlined" }, { value: "filled", label: "Filled" }, { value: "line", label: "Line below" },
      ] },
    ],
    make: () => ({ type: "form", props: { text: "Send" }, children: [
      { type: "form-field", props: { text: "Name", fieldRequired: "true" } },
      { type: "form-field", props: { text: "Email", fieldType: "email", fieldRequired: "true" } },
      { type: "form-field", props: { text: "Message", fieldType: "long", fieldRequired: "true" } },
    ] }),
  },
  {
    type: "form-field",
    label: "Form field",
    fields: [
      { key: "text", label: "Question", kind: "text", required: true },
      { key: "fieldType", label: "Kind of answer", kind: "select", options: [
        { value: "", label: "One line of text" }, { value: "long", label: "Several lines of text" }, { value: "email", label: "Email address" },
        { value: "phone", label: "Phone number" }, { value: "number", label: "Number" }, { value: "date", label: "Date" }, { value: "agree", label: "Box to tick" },
      ] },
      { key: "fieldHelp", label: "Help below the field", kind: "text" },
    ],
    make: () => ({ type: "form-field", props: { text: "Your question" } }),
  },
  {
    type: "tabs",
    label: "Tabs",
    container: true,
    fields: [
      { key: "tabsStyle", label: "Tab style", kind: "select", options: [
        { value: "", label: "Underlined" }, { value: "pill", label: "Rounded buttons" }, { value: "box", label: "Folder tabs" },
      ] },
      { key: "tabsPlacement", label: "Tab placement", kind: "select", options: [
        { value: "", label: "At the start" }, { value: "center", label: "Centered" }, { value: "end", label: "At the end" },
        { value: "stretch", label: "Across the full width" }, { value: "side", label: "Beside the content" },
      ] },
      { key: "tabsColor", label: "Open tab colour", kind: "color" },
    ],
    make: () => ({ type: "tabs", children: ["First tab", "Second tab", "Third tab"].map((text) => ({
      type: "tab", props: { text }, children: [{ type: "paragraph", props: { text: "Add what this tab shows here." } }] })) }),
  },
  {
    type: "tab",
    label: "Tab",
    container: true,
    parent: "tabs",
    fields: [{ key: "text", label: "Tab name", kind: "text", required: true }],
    make: () => ({ type: "tab", props: { text: "New tab" }, children: [{ type: "paragraph", props: { text: "Add what this tab shows here." } }] }),
  },
  {
    type: "area",
    label: "Widget area",
    container: true,
    notInPages: true,
    fields: [
      { key: "name", label: "Name (slug)", kind: "text", required: true },
      { key: "label", label: "Label in the CMS", kind: "text" },
    ],
    make: (doc) => ({ type: "area", props: { name: uniqueAreaName(doc), label: "Widgets" } }),
  },
  {
    type: "part",
    label: "Part",
    templateOnly: true,
    fields: [{ key: "ref", label: "Part", kind: "part", required: true }],
    make: (doc) => ({ type: "part", props: { ref: doc.parts?.[0]?.id ?? "" } }),
  },
  { type: "content", label: "Page content", templateOnly: true, fields: [], make: () => ({ type: "content" }) },
  { type: "page-title", label: "Page title", templateOnly: true, fields: [], make: () => ({ type: "page-title" }) },
];

export function spec(type: string): Spec | undefined {
  return specs.find((s) => s.type === type);
}

// insertable lists node types a user may add in a scope. Menus need a menu
// to point at; column only goes inside columns.
export function insertable(doc: Doc, scope: Scope, parentType?: string, inForm = parentType === "form"): Spec[] {
  // Some containers hold only one child type (social-links: social-link).
  if (parentType === "list-item" || parentType === "description-item") return [];
  if (parentType && specs.some((s) => s.parent === parentType)) return specs.filter((s) => s.parent === parentType && !s.pending);
  return specs.filter((s) => {
    if (s.parent || s.pending) return false;
    if (inForm ? formTypes.has(s.type) : s.type === "form-field") return false;
    if (s.templateOnly && scope !== "template") return false;
    if (s.notInPages && scope === "page" || s.type === "published-page-list" && scope !== "page") return false;
    if (s.type === "menu" && !(doc.menus?.length ?? 0)) return false;
    if (s.type === "language-switcher" && !doc.site?.locales?.length) return false;
    return true;
  });
}

// issuesAt returns issues for a node path or any node under it.
export function issuesAt<T extends { path: string }>(issues: T[], path: string): T[] {
  return issues.filter((i) => i.path === path || i.path.startsWith(path + "/"));
}

// ---- Tables (R18, atlas Editor › Insert): rows and columns ----------------

// tableAt finds the table holding path (the table itself, a row or a
// cell) and the row and column of the selection (-1 when not in a cell
// or row).
export function tableAt(doc: Doc, path: string): { table: string; row: number; col: number } | null {
  const p = parsePath(path);
  if (!p) return null;
  for (let depth = p.indexes.length; depth >= 1; depth--) {
    const at = formatPath({ ...p, indexes: p.indexes.slice(0, depth) });
    if (getNode(doc, at)?.type !== "table") continue;
    const rest = p.indexes.slice(depth);
    return { table: at, row: rest[0] ?? -1, col: rest[1] ?? -1 };
  }
  return null;
}

const columnsOf = (t: DNode) => Math.max(1, ...(t.children ?? []).map((r) => r.children?.length ?? 0));

// insertTableRow adds an empty row at index at (cells for every column)
// and returns the path of its first cell.
export function insertTableRow(doc: Doc, table: string, at: number): { doc: Doc; path: string } | null {
  const t = getNode(doc, table);
  if (t?.type !== "table") return null;
  const cells: DNode[] = Array.from({ length: columnsOf(t) }, () => ({ type: "table-cell" }));
  const r = insert(doc, table, { type: "table-row", children: cells }, at);
  return r && { doc: r.doc, path: `${r.path}/0` };
}

// insertTableColumn adds an empty cell at column at in every row and
// returns the path of the new cell in row row (or the first row).
export function insertTableColumn(doc: Doc, table: string, at: number, row = 0): { doc: Doc; path: string } | null {
  const next = clone(doc);
  const t = getNode(next, table);
  if (t?.type !== "table" || !t.children?.length) return null;
  for (const r of t.children) {
    r.children = r.children ?? [];
    r.children.splice(Math.max(0, Math.min(at, r.children.length)), 0, { type: "table-cell" });
  }
  const rowAt = Math.max(0, Math.min(row, t.children.length - 1));
  return { doc: next, path: `${table}/${rowAt}/${Math.max(0, Math.min(at, (t.children[rowAt].children?.length ?? 1) - 1))}` };
}

// removeTableRow and removeTableColumn keep at least one row and one
// column: a table with no cells cannot be edited.
export function removeTableRow(doc: Doc, table: string, row: number): Doc | null {
  const t = getNode(doc, table);
  if (t?.type !== "table" || (t.children?.length ?? 0) < 2 || row < 0 || row >= t.children!.length) return null;
  return remove(doc, `${table}/${row}`);
}

export function removeTableColumn(doc: Doc, table: string, col: number): Doc | null {
  const next = clone(doc);
  const t = getNode(next, table);
  if (t?.type !== "table" || col < 0 || columnsOf(t) < 2) return null;
  for (const r of t.children ?? []) r.children?.splice(col, 1);
  return next;
}
