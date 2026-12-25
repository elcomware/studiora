import { useId, useMemo, useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { adaptiveGridText } from "./adaptiveGridText";
import { getNode, spec, type DNode, type Doc } from "./doc";
import { canUngroupBlock } from "./blockGrouping";
import type { DragMove } from "./dragMove";
import { hasGridPlacement, readGridPlacement } from "./gridPlacement";
import { Icon, type IconName } from "./icons";
import { normalizeOutlineSearch, OutlineLabel } from "./Outline";
import { describeStructureNode, isRowStack } from "./structureDescription";

const blockIcons = new Map<string, IconName>([
  ["group", "group"], ["columns", "columns"], ["column", "sidebar"],
  ["heading", "heading"], ["paragraph", "paragraph"], ["list", "list"], ["published-page-list", "list"], ["download-list", "export"], ["details", "disclosure"],
  ["image", "image"], ["gallery", "image"], ["video", "video"],
  ["button", "button"], ["spacer", "spacer"], ["menu", "menu"],
  ["site-title", "title"], ["page-title", "title"], ["site-logo", "logo"],
  ["part", "part"], ["post-list", "posts"], ["breadcrumbs", "breadcrumbs"],
  ["separator", "separator"], ["table", "table"], ["quote", "quote"], ["icon", "star"],
  ["slideshow", "slides"], ["slide", "image"], ["choice", "choice"], ["choice-option", "choice"], ["form", "form"], ["form-field", "form"], ["tabs", "tabs"], ["tab", "part"], ["embed", "video"], ["map", "pin"],
  ["contact-form", "form"], ["social-links", "social"], ["copyright", "copyright"],
]);

export const structureIcon = (node: DNode): IconName =>
  blockIcons.get(node.type) ?? (spec(node.type)?.container ? "group" : "part");

function nodeContent(node: DNode): string {
  return (node.type === "details" ? node.props?.summary : node.type === "form" ? node.props?.formName : node.props?.text)?.trim().replace(/\s+/g, " ") ?? "";
}

export function matchingOutlinePaths(nodes: DNode[] | null, scope: string, query: string,
  caption: (text: string) => string, details?: (node: DNode) => ReactNode): Set<string> {
  const paths = new Set<string>();
  const visit = (entries: DNode[] | null | undefined, parent: string, covered?: ReadonlySet<number>): boolean => {
    let matched = false;
    entries?.forEach((node, index) => {
      if (covered?.has(index)) return;
      const path = `${parent}/${index}`;
      const childMatches = visit(node.children, path, coveredGridCells(node));
      const description = details?.(node);
      const words = [node.type, caption(isRowStack(node) ? "Stack of rows" : spec(node.type)?.label ?? node.type), nodeContent(node),
        node.props?.anchor ? `#${node.props.anchor}` : "", node.props?.alt,
        typeof description === "string" ? description : ""];
      if (childMatches || normalizeOutlineSearch(words.join(" ")).includes(query)) {
        paths.add(path);
        matched = true;
      }
    });
    return matched;
  };
  visit(nodes, scope);
  return paths;
}

type NodeOutlineProps = {
  nodes: DNode[] | null;
  scope: string;
  selected: string;
  onSelect: (path: string) => void;
  onExtend?: (path: string) => void;
  range?: ReadonlySet<string>;
  renderNodeDetails?: (node: DNode) => ReactNode;
  dragMove?: DragMove;
  onMove?: (path: string) => void;
  onNudge?: (path: string, item: DNode, delta: -1 | 1) => string | undefined;
};

export default function NodeOutline({ filter = "", grouping, ...props }: NodeOutlineProps & {
  filter?: string; grouping?: { doc: Doc; onUngroup: () => void };
}) {
  const labels = useText();
  const { caption, text, locale } = labels;
  const defaultDetails = useMemo(() => (node: DNode) => describeStructureNode(node, labels) || null, [labels]);
  const details = props.renderNodeDetails ?? defaultDetails;
  const query = normalizeOutlineSearch(filter);
  const paths = useMemo(() => query
    ? matchingOutlinePaths(props.nodes, props.scope, query, caption, details)
    : undefined, [query, props.nodes, props.scope, caption, details]);
  const groupingDoc = grouping?.doc;
  const showUngroup = useMemo(() => {
    const node = !query && groupingDoc ? getNode(groupingDoc, props.selected) : undefined;
    return !!node && !!groupingDoc && canUngroupBlock(groupingDoc, props.selected, node);
  }, [groupingDoc, props.selected, query]);
  return paths?.size === 0
    ? <p className="outline-empty" role="status">{text("studio.outlineNoElementsMatch")}</p>
    : <>
      {showUngroup && <button className="link small" type="button" onClick={grouping!.onUngroup}>
        {locale === "fr" ? "Dissocier" : "Ungroup"}
      </button>}
      <OutlineBranch {...props} renderNodeDetails={details} paths={paths} />
    </>;
}

function coveredGridCells(node: DNode): ReadonlySet<number> | undefined {
  return hasGridPlacement(node) ? readGridPlacement(node)?.covered : undefined;
}

type BranchProps = NodeOutlineProps & { paths?: ReadonlySet<string>; covered?: ReadonlySet<number> };

function OutlineBranch({ nodes, scope, paths, covered, ...props }: BranchProps) {
  if (!nodes?.length) return null;
  return <ul className="tree outline-nodes">{nodes.map((node, index) => {
    const path = `${scope}/${index}`;
    return !covered?.has(index) && (!paths || paths.has(path)) ? <OutlineNode key={path} {...props} node={node} path={path} paths={paths} /> : null;
  })}</ul>;
}

function OutlineNode({ node, path, paths, selected, onSelect, renderNodeDetails, dragMove, onMove, onNudge, range, onExtend }: Omit<BranchProps, "nodes" | "scope"> & {
  node: DNode; path: string;
}) {
  const { text, caption, locale } = useText();
  const [choice, setChoice] = useState<{ selection: string; open: boolean }>();
  const covered = coveredGridCells(node);
  const hasChildren = Boolean(node.children?.some((_, index) => !covered?.has(index) && (!paths || paths.has(`${path}/${index}`))));
  const activeDescendant = selected.startsWith(`${path}/`);
  const open = paths ? hasChildren : choice?.selection === selected ? choice.open : activeDescendant || !!choice?.open;
  const kind = node.type === "group" && node.props?.layout === "grid" ? text("containers.addGrid") :
    node.type === "group" && node.props?.layout === "adaptive-grid" ? adaptiveGridText(locale).title :
    node.type === "group" && node.props?.gridCell === "true" ? text("containers.gridCell") :
      caption(isRowStack(node) ? "Stack of rows" : spec(node.type)?.label ?? node.type);
  const content = nodeContent(node);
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
        disabled={!!paths} onClick={() => setChoice({ selection: selected, open: !open })}>
        <Icon name="forward" size={12} />
      </button> : <span className="outline-disclosure-spacer" aria-hidden="true" />}
      <div className="outline-row-card">
        <button className={selected === path ? "row active" : "row"} type="button"
          aria-current={selected === path ? "true" : undefined} data-outline-path={path}
          aria-label={label} aria-describedby={details != null ? detailsId : undefined}
          data-group-range={range?.has(path) || undefined}
          aria-description={range?.has(path) ? (locale === "fr" ? "Dans la sélection de blocs" : "In the block selection") : undefined}
          aria-keyshortcuts={node.type === "list-item" && onNudge ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
          title={label} onClick={event => event.shiftKey && onExtend ? onExtend(path) : onSelect(path)} onKeyDown={event => {
            if (onExtend && event.key === "Enter" && event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey &&
                !event.defaultPrevented && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (!event.repeat) onExtend(path);
              return;
            }
            if (node.type !== "list-item" || !onNudge || event.defaultPrevented || event.nativeEvent.isComposing ||
                !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
                (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
            event.preventDefault();
            if (event.repeat) return;
            const row = event.currentTarget, structure = row.closest(".editor-page-structure");
            const next = onNudge(path, node, event.key === "ArrowUp" ? -1 : 1);
            if (next && structure) requestAnimationFrame(() => {
              const owner = structure.ownerDocument;
              if (owner.activeElement === row || owner.activeElement === owner.body) {
                structure.querySelector<HTMLButtonElement>(`[data-outline-path="${CSS.escape(next)}"][aria-current="true"]`)?.focus();
              }
            });
          }}>
          <OutlineLabel icon={structureIcon(node)} label={content || kind} />
        </button>
        {details != null && <small aria-hidden="true" id={detailsId} className="outline-node-meta">{details}</small>}
      </div>
      {selected === path && onMove && <button type="button" className="outline-move-handle"
        aria-label={text("move.title")} title={text("move.handle")} draggable={!!dragMove}
        onDragStart={dragMove && ((event) => dragMove.begin(event.nativeEvent, path))}
        onDragEnd={dragMove?.end} onClick={() => onMove(path)}>
        <span aria-hidden="true">↕</span>
      </button>}
    </div>
    {hasChildren && open && <OutlineBranch nodes={node.children ?? null} scope={path} paths={paths} covered={covered} selected={selected} onSelect={onSelect} renderNodeDetails={renderNodeDetails} dragMove={dragMove} onMove={onMove} onNudge={onNudge} range={range} onExtend={onExtend} />}
  </li>;
}
