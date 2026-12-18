import { getNode, updateNode, type DNode, type Doc, type SharedDividerStyle, type Props } from "./doc";
import { dividerStyles } from "./dividerCatalog";

type Use = { path: string; node: DNode };
const schema = 19;
const fields = { style: "dividerStyle", thickness: "borderWidth", token: "color", fixedColor: "dividerFixedColor" } as const;
const appearanceFields = Object.entries(fields) as [keyof typeof fields, typeof fields[keyof typeof fields]][];
const validLength = /^(?:0|\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|ch))$/;

export function lineAppearance(node: DNode) {
  return Object.fromEntries(appearanceFields.map(([k,p]) => [k, node.props?.[p] || undefined])) as
    Pick<SharedDividerStyle, keyof typeof fields>;
}

export function shareableLine(node?: DNode): node is DNode {
  return node?.type === "separator" && node.props?.dividerKind === "line" && !node.children?.length &&
    !Object.entries(node.props).some(([key,value]) => {
      const [base, device] = key.split("@");
      return value && (base === "borderColor" || base === "advancedCss" ||
        (device && appearanceFields.some(([, prop]) => prop === base)));
    });
}

function traverse(doc: Doc, visit: (n: DNode, path: string) => DNode): Doc {
  const walk = (nodes: DNode[] | null | undefined, owner: string): typeof nodes => {
    if (!nodes) return nodes;
    let changed = false;
    const next = nodes.map((node, i) => {
      const path = owner + "/" + i;
      const updated = visit(node, path);
      const children = walk(updated.children, path);
      const result = children === updated.children ? updated : { ...updated, children };
      changed ||= result !== node;
      return result;
    });
    return changed ? next : nodes;
  };
  function owners<T extends { id: string; nodes: DNode[] | null }>(items: T[] | null, scope: string): T[] | null {
    if (!items) return items;
    let changed = false;
    const next = items.map(owner => {
      const nodes = walk(owner.nodes, scope + ":" + owner.id) ?? null;
      changed ||= nodes !== owner.nodes;
      return nodes === owner.nodes ? owner : { ...owner, nodes };
    });
    return changed ? next : items;
  }
  let heldChanged = false;
  const held = doc.editorTray?.map(entry => {
    const [body] = walk([entry.body], "held:" + entry.id)!;
    heldChanged ||= body !== entry.body;
    return body === entry.body ? entry : { ...entry, body };
  });
  const pages = owners(doc.pages, "page"), parts = owners(doc.parts, "part"), templates = owners(doc.templates, "template");
  return pages !== doc.pages || parts !== doc.parts || templates !== doc.templates || heldChanged ?
    {...doc, pages, parts, templates, editorTray: heldChanged ? held : doc.editorTray} : doc;
}

export function dividerStyleUses(doc: Doc, id: string): Use[] {
  const uses: Use[] = [];
  traverse(doc, (node, path) => {
    if (node.props?.dividerStyleRef === id) uses.push({path,node});
    return node;
  });
  return uses;
}

function validStyle(doc: Doc, style: SharedDividerStyle) {
  const name = style.name.trim();
  if (name !== style.name || !name || Array.from(name).length > 64 || /\p{Cc}/u.test(name) ||
    !/^[a-z][a-z0-9-]{0,59}$/.test(style.id)) return false;
  if (doc.dividerStyles?.some(x => x.id !== style.id && x.name.toLowerCase() === name.toLowerCase())) return false;
  if (style.style && !dividerStyles.some(v => v === style.style)) return false;
  if (style.thickness && !validLength.test(style.thickness)) return false;
  if (style.token && (style.fixedColor || !doc.tokens.colors?.some(c => c.slug === style.token))) return false;
  return !style.fixedColor || /^#[0-9a-f]{6}$/i.test(style.fixedColor);
}

function hasAppearance(node: DNode, style: SharedDividerStyle) {
  return appearanceFields.every(([k,p]) => (node.props?.[p] || "") === (style[k] || ""));
}

function withLink(node: DNode, style: SharedDividerStyle): DNode {
  const props: Props = {...node.props, dividerStyleRef: style.id};
  for (const [k,p] of appearanceFields) {
    const value = style[k];
    if (value) props[p] = value;
    else delete props[p];
  }
  return {...node, props};
}

export function createDividerStyle(doc: Doc, path: string, node: DNode, id: string, name: string): Doc | null {
  if (getNode(doc,path) !== node || !shareableLine(node) || node.props?.dividerStyleRef) return null;
  const style = { id, name:name.trim(), ...lineAppearance(node) };
  const styles = doc.dividerStyles ?? [];
  if (styles.length >= 24 || styles.some(x => x.id === id) || !validStyle(doc,style)) return null;
  return {...updateNode(doc,path,()=>withLink(node,style)),schema:Math.max(doc.schema,schema),dividerStyles:[...styles,style]};
}

export function attachDividerStyle(doc: Doc, path: string, node: DNode, style: SharedDividerStyle): Doc | null {
  if (getNode(doc,path) !== node || !shareableLine(node) || node.props?.dividerStyleRef ||
    !doc.dividerStyles?.includes(style) || !validStyle(doc, style)) return null;
  return {...updateNode(doc,path,()=>withLink(node,style)),schema:Math.max(doc.schema,schema)};
}

export function detachDividerStyle(doc: Doc, path: string, node: DNode): Doc | null {
  if (getNode(doc,path) !== node || !node.props?.dividerStyleRef) return null;
  const props={...node.props};
  delete props.dividerStyleRef;
  return updateNode(doc,path,()=>({...node,props}));
}

export function editDividerStyle(doc: Doc, style: SharedDividerStyle, uses: Use[], next: SharedDividerStyle): Doc | null {
  if (!doc.dividerStyles?.includes(style) || next.id !== style.id || !validStyle(doc,next)) return null;
  const current = dividerStyleUses(doc,style.id);
  if (current.length !== uses.length || current.some(({node,path},i) =>
    uses[i].path !== path || uses[i].node !== node || !shareableLine(node) || !hasAppearance(node,style))) return null;
  const proposal = traverse(doc, node => node.props?.dividerStyleRef === style.id ? withLink(node,next) : node);
  return {...proposal,dividerStyles:doc.dividerStyles.map(entry => entry === style ? next : entry)};
}
