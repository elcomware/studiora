import { useLayoutEffect, useRef, useState, type MutableRefObject, type RefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { ColumnSide } from "./columnSelection";
import type { RowSide } from "./adjacentRows";
import { spec } from "./doc";
import { Icon } from "./icons";
import type { Command } from "./Ribbon";
import "./canvas-actions.css";

// Selection actions sit in the bottom bar, never on the page surface.
export function CanvasActions({ path, kind, onAdd, onDelete, onMove, onDragStart, onDragEnd }: {
  path: string;
  kind: string;
  onAdd?: (path: string) => void;
  onDelete?: (path: string) => void;
  onMove?: (path: string) => void;
  onDragStart?: (event: DragEvent) => void;
  onDragEnd?: () => void;
}) {
  const { caption, text } = useText();
  return (
    <div className="canvas-actions" role="group" aria-label={text("canvas.actions")}>
      <span className="canvas-actions-name">{caption(spec(kind)?.label ?? kind)}</span>
      {onAdd && <button type="button" aria-label={text("canvas.addAt")} title={text("canvas.addAt")} onClick={() => onAdd(path)}>
        <Icon name="new" size={16} />
      </button>}
      {onMove && <button type="button" className="canvas-move-handle" aria-label={text("move.title")} title={text("move.handle")}
        draggable={!!onDragStart} onDragStart={onDragStart && ((event) => onDragStart(event.nativeEvent))}
        onDragEnd={onDragEnd} onClick={() => onMove(path)}>
        <Icon name="move" size={16} />
      </button>}
      {onDelete && <button type="button" className="canvas-delete-action" aria-label={text("canvas.deleteSelected")} title={text("canvas.deleteSelected")}
        onClick={() => onDelete(path)}>
        <Icon name="trash" size={16} />
      </button>}
    </div>
  );
}


const contextKeys: Record<string, string> = { copy: "Ctrl+C", paste: "Ctrl+V", "paste-after": "Ctrl+Shift+V" };

export type CanvasContext = { path: string; x: number; y: number };

export function CanvasContextMenu({ doc, frame, point, scale, onDismiss, onAdd, onDelete, onMove, onAddColumn, columnLimit, onAddRow, commands = [] }: {
  doc: Document;
  commands?: Command[];
  frame: RefObject<HTMLIFrameElement>;
  point: CanvasContext;
  scale: number;
  onDismiss: () => void;
  onAddColumn?: (path: string, side: ColumnSide) => void;
  onAddRow?: (path: string, side: RowSide) => void;
  columnLimit?: boolean;
  onAdd?: (path: string) => void;
  onDelete?: (path: string) => void;
  onMove?: (path: string) => void;
}) {
  const { caption, text } = useText();
  const menu = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  useLayoutEffect(() => {
    const el = menu.current;
    if (!el) return;
    const maxX = doc.documentElement.clientWidth * scale - el.offsetWidth - 4;
    const maxY = doc.documentElement.clientHeight * scale - el.offsetHeight - 4;
    el.style.left = `${Math.max(4, Math.min(maxX, point.x * scale))}px`;
    el.style.top = `${Math.max(4, Math.min(maxY, point.y * scale))}px`;
    el.querySelector<HTMLButtonElement>("button")?.focus();
    const outside = (event: PointerEvent) => {
      if (!el.contains(event.target as Node)) dismiss.current();
    };
    const host = el.ownerDocument;
    host.addEventListener("pointerdown", outside);
    return () => host.removeEventListener("pointerdown", outside);
  }, [doc, point, scale]);
  function close(restore: boolean) {
    onDismiss();
    if (restore) frame.current?.focus();
  }
  return (
    <div ref={menu} className="canvas-context" role="menu" aria-label={text("canvas.contextMenu")}
      onKeyDown={(event) => {
        const buttons = [...(menu.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
        if (event.key === "Escape" || event.key === "Tab") {
          if (event.key === "Escape") event.preventDefault();
          event.stopPropagation();
          close(true);
          return;
        }
        if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const index = buttons.indexOf(event.target as HTMLButtonElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
          (index + (event.key === "ArrowUp" ? -1 : 1) + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }}>
      {onAdd && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { close(false); onAdd(point.path); }}>
        <Icon name="new" size={16} /><span>{text("canvas.addAt")}</span>
      </button>}
      {commands.map(command => <button key={command.id} type="button" role="menuitem" tabIndex={-1} data-context={command.id}
        aria-disabled={!!command.disabled || undefined} title={command.disabled ? caption(command.disabled) : undefined}
        onClick={() => { if (!command.disabled) { close(true); void command.run?.(); } }}>
        <Icon name={command.icon} size={16} /><span>{caption(command.label)}</span>
        {contextKeys[command.id] && <kbd aria-hidden="true">{contextKeys[command.id]}</kbd>}
      </button>)}
      {onDelete && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { close(true); onDelete(point.path); }}>
        <Icon name="trash" size={16} /><span>{text("canvas.deleteSelected")}</span><kbd aria-hidden="true">{text("canvas.deleteKey")}</kbd>
      </button>}
      {onMove && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { close(false); onMove(point.path); }}>
        <Icon name="move" size={16} /><span>{text("move.title")}</span>
      </button>}
      {onAddColumn && (["before", "after"] as const).map(side =>
        <button key={side} type="button" role="menuitem" tabIndex={-1}
          aria-disabled={columnLimit || undefined}
          title={columnLimit ? caption("Limit: 12 columns") : undefined}
          onClick={() => { if (!columnLimit) { close(true); onAddColumn(point.path, side); } }}>
          <Icon name="new" size={16} /><span>{caption(side === "before" ? "Add column before" : "Add column after")}</span>
        </button>
      )}
      {onAddRow && (["above", "below"] as const).map(side =>
        <button key={side} type="button" role="menuitem" tabIndex={-1}
          onClick={() => { close(true); onAddRow(point.path, side); }}>
          <Icon name="new" size={16} /><span>{caption(side === "above" ? "Add row above" : "Add row below")}</span>
        </button>
      )}
    </div>
  );
}

type ColumnEdge = { side: ColumnSide; x: number; y: number };

// Host-side chrome beside the rendered column, not buttons in the authored
// iframe. Use the rendered flow (including RTL and the mobile stack) rather
// than assuming left/right from the interface language.
export function ColumnEdgeActions({ doc, path, scale, fresh, queueMeasure, onAdd }: {
  doc: Document;
  path: string;
  scale: number;
  fresh: () => boolean;
  queueMeasure: MutableRefObject<(() => void) | undefined>;
  onAdd: (path: string, side: ColumnSide) => void;
}) {
  const { caption } = useText();
  const [edges, setEdges] = useState<ColumnEdge[]>([]);
  const live = useRef(fresh);
  live.current = fresh;
  useLayoutEffect(() => {
    const win = doc.defaultView;
    if (!win) return;
    let scheduled = 0;
    let column: HTMLElement | null = null;
    let row: HTMLElement | null = null;
    const resize = new ResizeObserver(queue);
    const direction = new MutationObserver(queue);
    const scan = () => {
      scheduled = 0;
      const node = live.current() ? doc.querySelector<HTMLElement>(`[data-studiora="${CSS.escape(path)}"]`) : null;
      const parent = node?.parentElement ?? null;
      if (node !== column || parent !== row) {
        resize.disconnect();
        direction.disconnect();
        column = node;
        row = parent;
        if (column && row) {
          resize.observe(column);
          resize.observe(row);
          direction.observe(row, { attributes: true, attributeFilter: ["dir", "class", "style"] });
          direction.observe(doc.documentElement, { attributes: true, attributeFilter: ["dir"] });
        }
      }
      const next: ColumnEdge[] = [];
      if (column && row) {
        const box = column.getBoundingClientRect();
        const { flexDirection, direction } = win.getComputedStyle(row);
        const horizontal = flexDirection.startsWith("row");
        const reverse = flexDirection.endsWith("reverse") !== (horizontal && direction === "rtl");
        const w = doc.documentElement.clientWidth, h = doc.documentElement.clientHeight;
        const left = Math.max(0, box.left), right = Math.min(w, box.right);
        const top = Math.max(0, box.top), bottom = Math.min(h, box.bottom);
        const clamp = (value: number, max: number) => Math.max(14, Math.min(max * scale - 14, value * scale));
        if (right > left && bottom > top && (horizontal ? box.width : box.height) * scale >= 29) {
          for (const side of ["before", "after"] as const) {
            const start = (side === "before") !== reverse;
            const edge = horizontal ? (start ? box.left : box.right) : (start ? box.top : box.bottom);
            if (edge < 0 || edge > (horizontal ? w : h)) continue;
            // Sit in the middle of the gap, at the top, clear of the words.
            const sibling = side === "before" ? column.previousElementSibling : column.nextElementSibling;
            const other = sibling?.getBoundingClientRect();
            const middle = !other ? edge : horizontal ? (start ? other.right + box.left : box.right + other.left) / 2
              : (start ? other.bottom + box.top : box.bottom + other.top) / 2;
            next.push({ side,
              x: clamp(horizontal ? middle + (other ? 0 : (start ? -15 : 15) / scale) : (left + right) / 2, w),
              y: clamp(horizontal ? top : middle, h),
            });
          }
        }
      }
      setEdges(previous => previous.length === next.length &&
        previous.every((edge, i) => edge.side === next[i].side && edge.x === next[i].x && edge.y === next[i].y)
        ? previous : next);
    };
    function queue() {
      if (!scheduled) scheduled = requestAnimationFrame(scan);
    }
    queueMeasure.current = queue;
    win.addEventListener("scroll", queue, { passive: true });
    win.addEventListener("resize", queue);
    scan();
    return () => {
      if (scheduled) cancelAnimationFrame(scheduled);
      resize.disconnect();
      direction.disconnect();
      win.removeEventListener("scroll", queue);
      win.removeEventListener("resize", queue);
      queueMeasure.current = undefined;
    };
  }, [doc, path, scale, queueMeasure]);

  return edges.map(({ side, x, y }) => {
    const label = caption(side === "before" ? "Add column before" : "Add column after");
    return <button key={side} type="button" className="canvas-column-edge" data-column-edge={side}
      style={{ left: x, top: y }} aria-label={label} title={label}
      onClick={() => { if (live.current()) onAdd(path, side); }}>
      <Icon name="new" size={15} />
    </button>;
  });
}
