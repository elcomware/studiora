import type { DNode, Doc } from "./doc";
import { makeSection, sameSectionContent } from "./sectionCatalog";

export type CtaComposition = "standard" | "short";

const slot = (children: DNode[], role: string) => children.filter(node => node.props?.sectionSlot === role);
const stockBody = (doc: Doc, pageId: string) => slot(makeSection(doc, pageId, "cta", "stack").children ?? [], "body")[0];

export function ctaCompositionState(doc: Doc, pageId: string, node: DNode) {
  if (node.type !== "group" || node.props?.sectionCategory !== "cta") return;
  const children = node.children ?? [];
  const leads = slot(children, "lead"), bodies = slot(children, "body"), actions = slot(children, "action");
  if (leads.length !== 1 || bodies.length > 1 || actions.length > 1 ||
      [...leads, ...bodies, ...actions].some(child => child.type !== "group")) return;
  const composition: CtaComposition = bodies.length ? "standard" : "short";
  return { composition, authoredBody: bodies.length === 1 && !sameSectionContent(bodies[0], stockBody(doc, pageId)) };
}

// Lead and action are matched by their existing role, never by node type or
// position. Keep their authored nodes unchanged; unknown children don't move.
export function changeCtaComposition(doc: Doc, pageId: string, node: DNode, choice: CtaComposition): DNode | null {
  const state = ctaCompositionState(doc, pageId, node);
  if (!state) return null;
  if (state.composition === choice) return node;
  const children = [...(node.children ?? [])];
  const at = children.findIndex(child => child.props?.sectionSlot === (choice === "short" ? "body" : "lead"));
  if (choice === "standard") {
    children.splice(at + 1, 0, stockBody(doc, pageId));
  } else if (state.authoredBody) {
    const body = children[at], props = { ...body.props };
    delete props.sectionSlot;
    children[at] = { ...body, props };
  } else {
    children.splice(at, 1);
  }
  return { ...node, children };
}
