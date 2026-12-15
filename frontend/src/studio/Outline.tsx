import { useId, useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { spec, type DNode, type Page } from "./doc";
import { Icon, type IconName } from "./icons";
import "./editor-panels.css";
import type { DragMove } from "./dragMove";

const blockIcons = new Map<string, IconName>([
  ["group", "group"], ["columns", "columns"], ["column", "sidebar"],
  ["heading", "heading"], ["paragraph", "paragraph"], ["list", "list"], ["details", "disclosure"],
  ["image", "image"], ["gallery", "image"], ["video", "video"],
  ["button", "button"], ["spacer", "spacer"], ["menu", "menu"],
  ["site-title", "title"], ["page-title", "title"], ["site-logo", "logo"],
  ["part", "part"], ["post-list", "posts"], ["breadcrumbs", "breadcrumbs"],
]);

export const structureIcon = (node: DNode): IconName =>
  blockIcons.get(node.type) ?? (spec(node.type)?.container ? "group" : "part");

function OutlineLabel({ icon, label }: { icon: IconName; label: string }) {
  return <span className="outline-label">
    <Icon name={icon} size={16} />
    <span className="outline-clip"><bdi>{label}</bdi></span>
  </span>;
}

export function PageOutline({ pages, activeId, filter, onFind, onPage, onAdd, onRegions }: {
  pages: Page[] | null | undefined;
  activeId: string | undefined;
  filter: string;
  onFind: (filter: string) => void;
  onPage: (id: string) => void;
  onAdd: () => void;
  onRegions?: () => void;
}) {
  const { text } = useText();
  const metaPrefix = useId();
  const query = filter.trim().toLowerCase();
  const matches = (pages ?? []).filter((p) => p.title.toLowerCase().includes(query));
  return (
    <section className="editor-outline-pages" aria-label={text("studio.outlinePages")}>
      <input className="page-find" type="search" placeholder={text("studio.findPage")} aria-label={text("studio.findPage")}
        value={filter} onChange={(e) => onFind(e.target.value)} />
      <div className="outline-page-actions">
        <button className="outline-add" type="button" onClick={onAdd}>
          <OutlineLabel icon="pageAdd" label={text("studio.addPage")} />
        </button>
        {!query && onRegions && <button type="button" className="outline-regions" onClick={onRegions}>
          <OutlineLabel icon="part" label={text("studio.outlineRegions")} />
        </button>}
      </div>
      <ul className="tree">
        {matches.map((p, index) => (
          <li key={p.id}>
            <button className={p.id === activeId ? "row active outline-page" : "row outline-page"}
              aria-current={p.id === activeId ? "page" : undefined} aria-label={p.title}
              aria-describedby={`${metaPrefix}-${index}`} title={p.title} onClick={() => onPage(p.id)}>
              <OutlineLabel icon="page" label={p.title} />
              <small className="outline-page-meta" id={`${metaPrefix}-${index}`}>
                {p.home && <span>{text("studio.home")}</span>}
                <span data-state={p.status}>{text(p.status === "draft" ? "studio.outlineDraft" : "studio.outlinePublished")}</span>
              </small>
            </button>
          </li>
        ))}
      </ul>
      {!matches.length && <div className="outline-empty">
        <p role="status">{text(query ? "studio.outlineNoMatches" : "studio.outlineNoPages")}</p>
        {query && <button className="link" onClick={() => onFind("")}>{text("studio.outlineClear")}</button>}
      </div>}
    </section>
  );
}

type NodeOutlineProps = {
  nodes: DNode[] | null;
  scope: string;
  selected: string;
  onSelect: (path: string) => void;
  renderNodeDetails?: (node: DNode) => ReactNode;
  dragMove?: DragMove;
  onMove?: (path: string) => void;
};

export function NodeOutline({ nodes, scope, selected, onSelect, renderNodeDetails, dragMove, onMove }: NodeOutlineProps) {
  if (!nodes?.length) return null;
  return <ul className="tree outline-nodes">{nodes.map((node, index) => {
    const path = `${scope}/${index}`;
    return <OutlineNode key={path} node={node} path={path} selected={selected} onSelect={onSelect} renderNodeDetails={renderNodeDetails} dragMove={dragMove} onMove={onMove} />;
  })}</ul>;
}

function OutlineNode({ node, path, selected, onSelect, renderNodeDetails, dragMove, onMove }: Omit<NodeOutlineProps, "nodes" | "scope"> & {
  node: DNode; path: string;
}) {
  const { text, caption } = useText();
  const [choice, setChoice] = useState<{ selection: string; open: boolean }>();
  const hasChildren = Boolean(node.children?.length);
  const activeDescendant = selected.startsWith(`${path}/`);
  const open = choice?.selection === selected ? choice.open : activeDescendant;
  const kind = caption(spec(node.type)?.label ?? node.type);
  const content = (node.type === "details" ? node.props?.summary : node.props?.text)?.trim().replace(/\s+/g, " ");
  const label = content ? `${kind}: ${content.slice(0, 100)}` : kind;
  const details = renderNodeDetails?.(node);
  const detailsId = useId();
  return <li>
    <div className="outline-node-line" data-descendant={activeDescendant || undefined}
      onDragOver={dragMove && ((event) => dragMove.hover(event.nativeEvent, path, event.currentTarget))}
      onDragLeave={dragMove && ((event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) dragMove.clearTarget(); })}
      onDrop={dragMove && ((event) => dragMove.drop(event.nativeEvent, path, event.currentTarget))}>
      {hasChildren ? <button className="outline-disclosure" type="button" aria-expanded={open}
        aria-label={text(open ? "studio.outlineCollapse" : "studio.outlineExpand", { name: label })}
        onClick={() => setChoice({ selection: selected, open: !open })}>
        <Icon name="forward" size={12} />
      </button> : <span className="outline-disclosure-spacer" aria-hidden="true" />}
      <button className={selected === path ? "row active" : "row"} type="button"
        aria-current={selected === path ? "true" : undefined} data-outline-path={path}
        aria-label={label} aria-describedby={details != null ? detailsId : undefined}
        title={label} onClick={() => onSelect(path)}>
        <OutlineLabel icon={structureIcon(node)} label={content || kind} />
        {details != null && <small id={detailsId} className="outline-node-meta">{details}</small>}
      </button>
      {selected === path && onMove && <button type="button" className="outline-move-handle"
        aria-label={text("move.title")} title={text("move.handle")} draggable={!!dragMove}
        onDragStart={dragMove && ((event) => dragMove.begin(event.nativeEvent, path))}
        onDragEnd={dragMove?.end} onClick={() => onMove(path)}>
        <span aria-hidden="true">↕</span>
      </button>}
    </div>
    {hasChildren && open && <NodeOutline nodes={node.children ?? null} scope={path} selected={selected} onSelect={onSelect} renderNodeDetails={renderNodeDetails} dragMove={dragMove} onMove={onMove} />}
  </li>;
}
