import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon, type IconName } from "./icons";
import { outlineKindLook, outlineKinds, outlineRows, sameOutlineItems, type OutlineItem, type OutlineKind, type OutlineLanguage } from "./outlineItems";
import "./editor-panels.css";
import "./outline.css";

export function OutlineLabel({ icon, label }: { icon: IconName; label: string }) {
  return <span className="outline-label">
    <Icon name={icon} size={16} />
    <span className="outline-clip"><bdi>{label}</bdi></span>
  </span>;
}

/** A tip only for a name that is cut off; it would hide the rows below. */
export const tipWhenCut = (label: string) => (event: PointerEvent<HTMLButtonElement>) => {
  const name = event.currentTarget.querySelector(".outline-clip");
  event.currentTarget.title = name && name.scrollWidth > name.clientWidth ? label : "";
};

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

export function OutlineSearch({ label, value, onChange, onEnter }: {
  label: string; value: string; onChange: (value: string) => void; onEnter?: () => void
}) {
  return <span className="outline-find"><Icon name="search" size={14} /><input type="search" placeholder={label} aria-label={label}
    value={value} onChange={(e) => onChange(e.target.value)}
    onKeyDown={(e) => { if (e.key === "Enter" && onEnter && !e.nativeEvent.isComposing) { e.preventDefault(); onEnter(); }
      if (e.key === "Escape" && value && !e.nativeEvent.isComposing) { e.preventDefault(); e.stopPropagation(); onChange(""); } }} /></span>;
}

export const normalizeOutlineSearch = (value: string) =>
  value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();

export interface OutlineFilter { query: string; kind: "" | OutlineKind; language: string }
export const noOutlineFilter: OutlineFilter = { query: "", kind: "", language: "" };

const PAGE_ROW_HEIGHT = 42;
const PAGE_OVERSCAN = 4;

export const PageOutline = memo(function PageOutline({ items, languages, activeKey: openKey, filter, onFilter, onOpen, onAdd }: {
  items: OutlineItem[];
  /** The site's languages, its own first. */
  languages: OutlineLanguage[];
  activeKey: string | undefined;
  filter: OutlineFilter;
  onFilter: (filter: OutlineFilter) => void;
  onOpen: (item: OutlineItem) => void;
  onAdd: () => void;
}) {
  const { text, number } = useText();
  const metaPrefix = useId();
  const query = normalizeOutlineSearch(filter.query);
  // A type or language that left the site must not keep hiding rows.
  const kinds = useMemo(() => outlineKinds.flatMap((kind) => {
    const count = items.filter((item) => item.kind === kind && !item.versionOf).length;
    return count ? [{ kind, count }] : [];
  }), [items]);
  const kind = kinds.some((option) => option.kind === filter.kind) ? filter.kind : "";
  const multilingual = languages.length > 1;
  const language = multilingual && languages.some(({ tag }) => tag === filter.language) ? filter.language : "";
  const names = useMemo(() => new Map(languages.map(({ tag, label }) => [tag, label])), [languages]);
  const matches = useMemo(() => outlineRows(items, { kind, language, matches: (item) =>
    !query || normalizeOutlineSearch(item.slug === undefined ? item.title : `${item.title} / ${item.slug}`).includes(query) }),
  [items, kind, language, query]);
  // The row of a page stands for its versions too.
  const activeKey = language ? openKey : items.find((item) => item.key === openKey)?.versionOf ?? openKey;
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
  }, [query, kind, language, windowed]);
  const start = windowed ? Math.max(0, Math.floor(top / PAGE_ROW_HEIGHT) - PAGE_OVERSCAN) : 0;
  const end = windowed ? Math.min(matches.length, Math.ceil((top + height) / PAGE_ROW_HEIGHT) + PAGE_OVERSCAN) : matches.length;
  const focusedIndex = focusedId ? matches.findIndex((item) => item.key === focusedId) : -1;
  const activeIndex = activeKey ? matches.findIndex((item) => item.key === activeKey) : -1;
  const tabStop = focusedIndex >= 0 ? focusedIndex :
    activeIndex >= start && activeIndex < end ? activeIndex : Math.min(matches.length - 1, Math.floor(top / PAGE_ROW_HEIGHT));
  const rows = matches.slice(start, end).map((item, index) => ({ item, index: index + start }));
  // A keyboard target must not disappear if the user scrolls with the wheel.
  if (windowed && focusedIndex >= 0 && (focusedIndex < start || focusedIndex >= end)) {
    rows.push({ item: matches[focusedIndex], index: focusedIndex });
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
    focusAfterScroll.current = matches[target].key;
    setFocusedId(matches[target].key);
    setTop(el.scrollTop);
  };
  return (
    <section id="studio-outline-pages-panel" className="editor-outline-pages" aria-label={text("studio.outlinePages")}>
      <div className="outline-page-toolbar">
        <OutlineSearch label={text("studio.findPage")} value={filter.query} onChange={(value) => onFilter({ ...filter, query: value })}
          onEnter={() => {
            // Leave the box for the first page found, so the next keys are the editor's.
            const first = query ? matches[0] : undefined;
            if (!first) return;
            scroller.current?.querySelector<HTMLButtonElement>("button.outline-page")?.focus();
            onOpen(first);
          }} />
        <div className="outline-page-actions">
          <OutlineShortcut name={text("studio.addPage")} help={text("studio.outlineAddHelp")} onClick={onAdd} />
        </div>
        <div className="outline-page-filters">
          <select aria-label={text("studio.filterKind")} value={kind} data-set={kind ? "" : undefined}
            onChange={(e) => onFilter({ ...filter, kind: e.target.value as OutlineFilter["kind"] })}>
            <option value="">{text("studio.allKinds")}</option>
            {kinds.map((option) => <option key={option.kind} value={option.kind}>
              {text(outlineKindLook[option.kind].many)} ({number.format(option.count)})
            </option>)}
          </select>
          {multilingual && <select aria-label={text("studio.filterLanguage")} value={language} data-set={language ? "" : undefined}
            onChange={(e) => onFilter({ ...filter, language: e.target.value })}>
            <option value="">{text("studio.allLanguages")}</option>
            {languages.map(({ tag, label }) => <option key={tag} value={tag}>{label}</option>)}
          </select>}
        </div>
      </div>
      <div ref={scroller} className={windowed ? "outline-scroll outline-window-scroll" : "outline-scroll"}
        onScroll={windowed ? (e) => setTop(e.currentTarget.scrollTop) : undefined}>
        <ul className={windowed ? "tree outline-window" : "tree"}
          style={windowed ? { blockSize: matches.length * PAGE_ROW_HEIGHT } : undefined}>
          {rows.map(({ item, index }) => {
            const active = item.key === activeKey;
            const look = outlineKindLook[item.kind];
            const type = text(item.home ? "studio.kindHome" : item.kind !== "article" ? look.one :
              item.id === "archive" ? "studio.kindArticleList" : "studio.kindArticleSingle");
            const tags = [...item.languages, ...(language ? [] : item.apart ?? [])];
            const spoken = tags.map((tag) => names.get(tag) ?? tag).join(", ");
            return <li key={item.key} className="outline-row-card"
              aria-posinset={windowed ? index + 1 : undefined} aria-setsize={windowed ? matches.length : undefined}
              style={windowed ? { insetBlockStart: index * PAGE_ROW_HEIGHT, blockSize: PAGE_ROW_HEIGHT } : undefined}>
              <button className={active ? "row active outline-page" : "row outline-page"}
                aria-current={active ? "page" : undefined} aria-label={item.status ? item.title : `${type}: ${item.title}`}
                aria-describedby={`${metaPrefix}-${index}`} onPointerEnter={tipWhenCut(item.title)} onClick={(e) => { e.currentTarget.focus({ preventScroll: true }); onOpen(item); }}
                data-outline-page={item.key} tabIndex={windowed ? (index === tabStop ? 0 : -1) : undefined}
                onFocus={windowed ? () => setFocusedId(item.key) : undefined} onKeyDown={(e) => onRowKeys(e, index)}>
                <OutlineLabel icon={item.home ? "home" : look.icon} label={item.title} />
                {active && <svg className="outline-current-check" width="14" height="14" viewBox="0 0 16 16"
                  aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3.5 8 3 3 6-6" />
                </svg>}
              </button>
              <small aria-hidden="true" className="outline-page-meta" id={`${metaPrefix}-${index}`}>
                <span>{type}</span>
                {!!item.slug && !item.home && <span className="outline-page-address"><bdi>/{item.slug}</bdi></span>}
                {item.status && <span data-state={item.status}>{text(item.status === "draft" ? "studio.outlineDraft" : "studio.outlinePublished")}</span>}
                {multilingual && spoken && <span className="outline-page-language" data-tag={tags.map((tag) => tag.split("-")[0]).join(" ")}><bdi>{spoken}</bdi></span>}
              </small>
            </li>;
          })}
        </ul>
        {!matches.length && <div className="outline-empty">
          <p role="status">{text(kind || language ? "studio.outlineNothingFiltered" : query ? "studio.outlineNoMatches" : "studio.outlineNoPages")}</p>
          {(kind || language || query) && <button className="link" onClick={() => onFilter(noOutlineFilter)}>
            {text(kind || language ? "studio.outlineClearFilters" : "studio.outlineClear")}</button>}
        </div>}
      </div>
    </section>
  );
}, (a, b) => a.activeKey === b.activeKey && a.filter === b.filter &&
  a.onOpen === b.onOpen && a.onAdd === b.onAdd && a.onFilter === b.onFilter && sameOutlineItems(a.items, b.items) &&
  a.languages.length === b.languages.length && a.languages.every(({ tag, label }, i) => tag === b.languages[i].tag && label === b.languages[i].label));
