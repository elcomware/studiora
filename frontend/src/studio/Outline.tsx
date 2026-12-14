import { useId, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { spec, type DNode, type Page } from "./doc";
import { Icon } from "./icons";
import "./editor-panels.css";

export function PageOutline({ pages, activeId, filter, onFind, onPage, onAdd }: {
  pages: Page[] | null | undefined;
  activeId: string | undefined;
  filter: string;
  onFind: (filter: string) => void;
  onPage: (id: string) => void;
  onAdd: () => void;
}) {
  const { text } = useText();
  const metaPrefix = useId();
  const query = filter.trim().toLowerCase();
  const matches = (pages ?? []).filter((p) => p.title.toLowerCase().includes(query));
  return (
    <section className="editor-outline-pages" aria-label={text("studio.outlinePages")}>
      <input className="page-find" type="search" placeholder={text("studio.findPage")} aria-label={text("studio.findPage")}
        value={filter} onChange={(e) => onFind(e.target.value)} />
      <ul className="tree">
        {matches.map((p, index) => (
          <li key={p.id}>
            <button className={p.id === activeId ? "row active outline-page" : "row outline-page"}
              aria-current={p.id === activeId ? "page" : undefined} aria-label={p.title}
              aria-describedby={`${metaPrefix}-${index}`} title={p.title} onClick={() => onPage(p.id)}>
              <Icon name="page" size={15} />
              <span className="outline-page-copy">
                <span className="outline-clip">{p.title}</span>
                <small className="outline-page-meta" id={`${metaPrefix}-${index}`}>
                  {p.home && <span>{text("studio.home")}</span>}
                  <span data-state={p.status}>{text(p.status === "draft" ? "studio.outlineDraft" : "studio.outlinePublished")}</span>
                </small>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!matches.length && <div className="outline-empty">
        <p role="status">{text(query ? "studio.outlineNoMatches" : "studio.outlineNoPages")}</p>
        {query && <button className="link" onClick={() => onFind("")}>{text("studio.outlineClear")}</button>}
      </div>}
      <button className="outline-add" onClick={onAdd}>+ {text("studio.addPage")}</button>
    </section>
  );
}

type NodeOutlineProps = {
  nodes: DNode[] | null;
  scope: string;
  selected: string;
  onSelect: (path: string) => void;
};

export function NodeOutline({ nodes, scope, selected, onSelect }: NodeOutlineProps) {
  if (!nodes?.length) return null;
  return <ul className="tree outline-nodes">{nodes.map((node, index) => {
    const path = `${scope}/${index}`;
    return <OutlineNode key={path} node={node} path={path} selected={selected} onSelect={onSelect} />;
  })}</ul>;
}

function OutlineNode({ node, path, selected, onSelect }: Omit<NodeOutlineProps, "nodes" | "scope"> & {
  node: DNode; path: string;
}) {
  const { text, caption } = useText();
  const [choice, setChoice] = useState<{ selection: string; open: boolean }>();
  const hasChildren = Boolean(node.children?.length);
  const activeDescendant = selected.startsWith(`${path}/`);
  const open = choice?.selection === selected ? choice.open : activeDescendant;
  const kind = caption(spec(node.type)?.label ?? node.type);
  const content = node.props?.text?.trim().replace(/\s+/g, " ");
  const label = content ? `${kind}: ${content.slice(0, 100)}` : kind;
  return <li>
    <div className="outline-node-line" data-descendant={activeDescendant || undefined}>
      {hasChildren ? <button className="outline-disclosure" type="button" aria-expanded={open}
        aria-label={text(open ? "studio.outlineCollapse" : "studio.outlineExpand", { name: label })}
        onClick={() => setChoice({ selection: selected, open: !open })}>
        <Icon name="forward" size={12} />
      </button> : <span className="outline-disclosure-spacer" aria-hidden="true" />}
      <button className={selected === path ? "row active" : "row"} type="button"
        aria-current={selected === path ? "true" : undefined} data-outline-path={path}
        title={label} onClick={() => onSelect(path)}>
        <span className="outline-clip">{label}</span>
      </button>
    </div>
    {hasChildren && open && <NodeOutline nodes={node.children ?? null} scope={path} selected={selected} onSelect={onSelect} />}
  </li>;
}
