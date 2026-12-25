import { getNode, maxReadableDesignSchema, parsePath, updateNode, type DNode, type Doc, type Page } from "./doc";
import { ctaCompositionState } from "./ctaComposition";
import { heroCompositionState, makeSection } from "./sectionCatalog";
import type { HeroComposition } from "./sectionModel";

const traySchema = 2;
const readableSchema = (schema: number) => Number.isInteger(schema) && schema >= 1 && schema <= maxReadableDesignSchema;

const entryID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const textTrayTypes = new Set([
  "group", "paragraph", "heading", "button", "quote", "details",
  "list", "list-item", "contact-form", "slideshow", "slide", "tabs", "tab", "choice", "choice-option", "form", "form-field",
]);
const bytes = new TextEncoder();

// The Go validator stays authoritative. Keep this planning check fail-closed:
// no media-bearing body can be offered as private while its assets are public.
function supportedBodyBytes(body: DNode): number | undefined {
  let total = 0, count = 0;
  const check = (node: DNode, depth: number): boolean => {
    if (++count > 256 || depth >= 16 || !textTrayTypes.has(node.type)) return false;
    for (const [key, value] of Object.entries(node.props ?? {})) {
      if (value === undefined) continue;
      const valueBytes = bytes.encode(value).length;
      total += bytes.encode(key).length + valueBytes;
      if (valueBytes > 48 * 1024 || total > 512 * 1024) return false;
      let canonical = value;
      try { canonical = decodeURIComponent(value); } catch { /* Check the unescaped value. */ }
      canonical = canonical.toLowerCase().replace(/\\/g, "/");
      if (canonical.includes("assets/") || canonical.includes("data:image/") ||
        (value !== "" && (key.startsWith("backgroundImage") || key.startsWith("backgroundVideo") ||
          ["src", "poster", "icon"].includes(key)))) return false;
    }
    return (node.children ?? []).every(child => check(child, depth + 1));
  };
  if (body.type !== "group" || body.props?.sectionSlot !== "body" || !check(body, 0)) return;
  return total;
}

// Propose both edits together. The UI must save the revision and verify the
// acknowledgement before treating this as a durable private move.
export function planParkHeroBody(doc: Doc, anchor: string, original: DNode, choice: HeroComposition, id: string): Doc | null {
  const path = parsePath(anchor);
  if (path?.scope !== "page") return null;
  const state = heroCompositionState(doc, path.id, original);
  if (!state.canKeepBody || state.composition === choice) return null;
  const nextBody = makeSection(doc, path.id, "hero", "stack", "multiple", choice)
    .children?.find(node => node.props?.sectionSlot === "body");
  return planParkPreviousBody(doc, anchor, original, id, nextBody);
}

export function planParkCtaBody(doc: Doc, anchor: string, original: DNode, id: string): Doc | null {
  const path = parsePath(anchor);
  if (path?.scope !== "page" || !ctaCompositionState(doc, path.id, original)?.authoredBody) return null;
  return planParkPreviousBody(doc, anchor, original, id);
}

function planParkPreviousBody(doc: Doc, anchor: string, original: DNode, id: string, nextBody?: DNode): Doc | null {
  const path = parsePath(anchor);
  if (!readableSchema(doc.schema) || path?.scope !== "page" || path.indexes.length !== 1 ||
      getNode(doc, anchor) !== original || !entryID.test(id)) return null;
  const tray = doc.editorTray ?? [];
  if (tray.length >= 16 || tray.some(entry => entry.id === id)) return null;

  const children = [...(original.children ?? [])];
  const bodyIndex = children.findIndex(node => node.props?.sectionSlot === "body");
  if (bodyIndex < 0) return null;
  const [body] = children.splice(bodyIndex, 1);
  const size = supportedBodyBytes(body);
  if (size === undefined) return null;
  let total = size;
  for (const entry of tray) {
    const heldSize = supportedBodyBytes(entry.body);
    if (heldSize === undefined) return null;
    total += heldSize;
  }
  if (total > 512 * 1024) return null;
  const lead = children.findIndex(node => node.props?.sectionSlot === "lead");
  if (lead < 0) return null;
  if (nextBody) children.splice(lead + 1, 0, nextBody);
  const next = updateNode(doc, anchor, () => ({ ...original, children }));
  return { ...next, schema: Math.max(doc.schema, traySchema), editorTray: [...tray, { id, pageId: path.id, body }] };
}

function collectAnchors(nodes: DNode[], found: Set<string>): boolean {
  for (const node of nodes) {
    const hook = node.props?.anchor;
    if (hook) {
      if (found.has(hook)) return false;
      found.add(hook);
    }
    if (!collectAnchors(node.children ?? [], found)) return false;
  }
  return true;
}

// The owning page and the entry are not mutated. As with parking, this
// proposal must not consume the durable entry on validation or save failure.
export function planRestoreHeldBody(doc: Doc, page: Page, id: string): Doc | null {
  const tray = doc.editorTray ?? [];
  const matches = tray.filter(entry => entry.id === id);
  if (!doc.pages?.includes(page) || !readableSchema(doc.schema) || doc.schema < traySchema || matches.length !== 1 || matches[0].pageId !== page.id) return null;
  const { body } = matches[0];
  if (supportedBodyBytes(body) === undefined) return null;
  const anchors = new Set<string>();
  if (!collectAnchors(page.nodes ?? [], anchors) || !collectAnchors([body], anchors)) return null;
  const props = { ...body.props };
  delete props.sectionSlot;
  const restored = { ...body, props: Object.keys(props).length ? props : undefined };
  return {
    ...doc,
    pages: doc.pages.map(p => p === page ? { ...p, nodes: [...(p.nodes ?? []), restored] } : p),
    editorTray: tray.filter(entry => entry !== matches[0]),
  };
}
