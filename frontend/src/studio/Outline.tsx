import { adaptiveGridText } from "./adaptiveGridText";
import { hasGridPlacement, readGridPlacement } from "./gridPlacement";
import { isRowStack } from "./structureDescription";
import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { spec, type DNode, type Page } from "./doc";
import { Icon, type IconName } from "./icons";
import "./editor-panels.css";
import type { DragMove } from "./dragMove";

const blockIcons = new Map<string, IconName>([
  ["group", "group"], ["columns", "columns"], ["column", "sidebar"],
  ["heading", "heading"], ["paragraph", "paragraph"], ["list", "list"], ["published-page-list", "list"], ["download-list", "export"], ["details", "disclosure"],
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

function OutlineShortcut({ name, help, onClick }: {
  name: string; help: string; onClick: () => void;
}) {
  const id = useId();
  const [dismissed, dismiss] = useState(false);
  return <span className="outline-shortcut" data-dismissed={dismissed || undefined}
    onPointerEnter={() => dismiss(false)}>
    <button type="button" aria-label={name} aria-describedby={id} onClick={onClick}
      onFocus={() => dismiss(false)} onKeyDown={(e) => { if (e.key === "Escape") dismiss(true); }}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M8 3v10M3 8h10" /></svg>
    </button>
    <span id={id} className="outline-tooltip" role="tooltip">{help}</span>
  </span>;
}

export function OutlineSearch({ label, value, onChange, className = "page-find" }: {
  label: string; value: string; onChange: (value: string) => void; className?: string;
}) {
  return <input className={className} type="search" placeholder={label} aria-label={label}
    value={value} onChange={(e) => onChange(e.target.value)}
    onKeyDown={(e) => { if (e.key === "Escape" && value && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); onChange(""); } }} />;
}

export const normalizeOutlineSearch = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();

export function samePageRows(before: Page[] | null | undefined, after: Page[] | null | undefined): boolean {
  if (before === after) return true;
  const a = before ?? [], b = after ?? [];
  return a.length === b.length && a.every((p, i) => {
    const q = b[i];
    return p === q || (p.id === q.id && p.slug === q.slug && p.title === q.title &&
      p.home === q.home && p.status === q.status);
  });
}

const PAGE_ROW_HEIGHT = 44;
const PAGE_OVERSCAN = 4;

export const PageOutline = memo(function PageOutline({ pages, activeId, filter, onFind, onPage, onAdd }: {
  pages: Page[] | null | undefined;
  activeId: string | undefined;
  filter: string;
  onFind: (filter: string) => void;
  onPage: (id: string) => void;
  onAdd: () => void;
}) {
  const { text } = useText();
  const metaPrefix = useId();
  const query = normalizeOutlineSearch(filter);
  const matches = useMemo(() => (pages ?? []).filter((p) =>
    !query || normalizeOutlineSearch(`${p.title} / ${p.slug}`).includes(query)), [pages, query]);
  const windowed = matches.length > 80;
  const scroller = useRef<HTMLDivElement>(null);
  const [top, setTop] = useState(0);
  const [height, setHeight] = useState(240);
  const [focusedId, setFocusedId] = useState<string>();
  const focusAfterScroll = useRef<string>();
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el || !windowed) return;
    const measure = () => setHeight(el.clientHeight || 240);
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    measure();
    return () => resize.disconnect();
  }, [windowed]);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    el.scrollTop = 0;
    setTop(0);
    setFocusedId(undefined);
  }, [query, windowed]);
  const start = windowed ? Math.max(0, Math.floor(top / PAGE_ROW_HEIGHT) - PAGE_OVERSCAN) : 0;
  const end = windowed ? Math.min(matches.length, Math.ceil((top + height) / PAGE_ROW_HEIGHT) + PAGE_OVERSCAN) : matches.length;
  const focusedIndex = focusedId ? matches.findIndex((page) => page.id === focusedId) : -1;
  const activeIndex = activeId ? matches.findIndex((page) => page.id === activeId) : -1;
  const tabStop = focusedIndex >= 0 ? focusedIndex :
    activeIndex >= start && activeIndex < end ? activeIndex : Math.min(matches.length - 1, Math.floor(top / PAGE_ROW_HEIGHT));
  const rows = matches.slice(start, end).map((page, index) => ({ page, index: index + start }));
  // A keyboard target must not disappear if the user scrolls with the wheel.
  if (windowed && focusedIndex >= 0 && (focusedIndex < start || focusedIndex >= end)) {
    rows.push({ page: matches[focusedIndex], index: focusedIndex });
    rows.sort((a, b) => a.index - b.index);
  }
  useLayoutEffect(() => {
    const id = focusAfterScroll.current;
    if (!id) return;
    const button = scroller.current?.querySelector<HTMLButtonElement>(`button[data-outline-page="${CSS.escape(id)}"]`);
    if (button) {
      focusAfterScroll.current = undefined;
      button.focus({ preventScroll: true });
    }
  });
  const onRowKeys = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const el = scroller.current;
    if (!windowed || !el || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    let target: number;
    switch (event.key) {
      case "ArrowDown": target = index + 1; break;
      case "ArrowUp": target = index - 1; break;
      case "Home": target = 0; break;
      case "End": target = matches.length - 1; break;
      case "PageDown": target = index + Math.max(1, Math.floor(height / PAGE_ROW_HEIGHT)); break;
      case "PageUp": target = index - Math.max(1, Math.floor(height / PAGE_ROW_HEIGHT)); break;
      default: return;
    }
    event.preventDefault();
    target = Math.min(matches.length - 1, Math.max(0, target));
    if (target === index) return;
    const rowTop = target * PAGE_ROW_HEIGHT;
    if (rowTop < el.scrollTop) el.scrollTop = rowTop;
    if (rowTop + PAGE_ROW_HEIGHT > el.scrollTop + el.clientHeight)
      el.scrollTop = rowTop + PAGE_ROW_HEIGHT - el.clientHeight;
    focusAfterScroll.current = matches[target].id;
    setFocusedId(matches[target].id);
    setTop(el.scrollTop);
  };
  return (
    <section id="studio-outline-pages-panel" className="editor-outline-pages" aria-label={text("studio.outlinePages")}>
      <div className="outline-page-toolbar">
        <OutlineSearch label={text("studio.findPage")} value={filter} onChange={onFind} />
        <div className="outline-page-actions">
          <OutlineShortcut name={text("studio.addPage")} help={text("studio.outlineAddHelp")} onClick={onAdd} />
        </div>
      </div>
      <div ref={scroller} className={windowed ? "outline-scroll outline-window-scroll" : "outline-scroll"}
        onScroll={windowed ? (e) => setTop(e.currentTarget.scrollTop) : undefined}>
        <ul className={windowed ? "tree outline-window" : "tree"}
          style={windowed ? { blockSize: matches.length * PAGE_ROW_HEIGHT } : undefined}>
          {rows.map(({ page: p, index }) => (
            <li key={p.id} className="outline-row-card"
              aria-posinset={windowed ? index + 1 : undefined} aria-setsize={windowed ? matches.length : undefined}
              style={windowed ? { insetBlockStart: index * PAGE_ROW_HEIGHT, blockSize: PAGE_ROW_HEIGHT } : undefined}>
              <button className={p.id === activeId ? "row active outline-page" : "row outline-page"}
                aria-current={p.id === activeId ? "page" : undefined} aria-label={p.title}
                aria-describedby={`${metaPrefix}-${index}`} title={p.title} onClick={() => onPage(p.id)}
                data-outline-page={p.id} tabIndex={windowed ? (index === tabStop ? 0 : -1) : undefined}
                onFocus={windowed ? () => setFocusedId(p.id) : undefined} onKeyDown={(e) => onRowKeys(e, index)}>
                <OutlineLabel icon="page" label={p.title} />
                {p.id === activeId && <svg className="outline-current-check" width="14" height="14" viewBox="0 0 16 16"
                  aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3.5 8 3 3 6-6" />
                </svg>}
              </button>
              <small aria-hidden="true" className="outline-page-meta" id={`${metaPrefix}-${index}`}>
                {p.home && <span>{text("studio.home")}</span>}
                <span data-state={p.status}>{text(p.status === "draft" ? "studio.outlineDraft" : "studio.outlinePublished")}</span>
              </small>
            </li>
          ))}
        </ul>
        {!matches.length && <div className="outline-empty">
          <p role="status">{text(query ? "studio.outlineNoMatches" : "studio.outlineNoPages")}</p>
          {query && <button className="link" onClick={() => onFind("")}>{text("studio.outlineClear")}</button>}
        </div>}
      </div>
    </section>
  );
}, (a, b) => a.activeId === b.activeId && a.filter === b.filter &&
  a.onPage === b.onPage && a.onAdd === b.onAdd && a.onFind === b.onFind && samePageRows(a.pages, b.pages));

function nodeContent(node: DNode): string {
  return (node.type === "details" ? node.props?.summary : node.props?.text)?.trim().replace(/\s+/g, " ") ?? "";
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
  renderNodeDetails?: (node: DNode) => ReactNode;
  dragMove?: DragMove;
  onMove?: (path: string) => void;
  onNudge?: (path: string, item: DNode, delta: -1 | 1) => string | undefined;
};

export function NodeOutline({ filter = "", ...props }: NodeOutlineProps & { filter?: string }) {
  const { caption, text } = useText();
  const query = normalizeOutlineSearch(filter);
  const paths = useMemo(() => query
    ? matchingOutlinePaths(props.nodes, props.scope, query, caption, props.renderNodeDetails)
    : undefined, [query, props.nodes, props.scope, caption, props.renderNodeDetails]);
  return paths?.size === 0
    ? <p className="outline-empty" role="status">{text("studio.outlineNoElementsMatch")}</p>
    : <OutlineBranch {...props} paths={paths} />;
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

function OutlineNode({ node, path, paths, selected, onSelect, renderNodeDetails, dragMove, onMove, onNudge }: Omit<BranchProps, "nodes" | "scope"> & {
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
          aria-keyshortcuts={node.type === "list-item" && onNudge ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
          title={label} onClick={() => onSelect(path)} onKeyDown={node.type === "list-item" && onNudge ? (event) => {
            if (event.defaultPrevented || event.nativeEvent.isComposing ||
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
          } : undefined}>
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
    {hasChildren && open && <OutlineBranch nodes={node.children ?? null} scope={path} paths={paths} covered={covered} selected={selected} onSelect={onSelect} renderNodeDetails={renderNodeDetails} dragMove={dragMove} onMove={onMove} onNudge={onNudge} />}
  </li>;
}
