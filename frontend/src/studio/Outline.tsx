import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Page } from "./doc";
import { Icon, type IconName } from "./icons";
import "./editor-panels.css";

export function OutlineLabel({ icon, label }: { icon: IconName; label: string }) {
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
