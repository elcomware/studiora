import { useLayoutEffect, useRef, type RefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import "./canvas-actions.css";

// Selection actions occupy reserved editor chrome, never the page surface.
export function CanvasActions({ path, onAdd, onDelete, onMove, onDragStart, onDragEnd }: {
  path: string;
  onAdd?: (path: string) => void;
  onDelete?: (path: string) => void;
  onMove?: (path: string) => void;
  onDragStart?: (event: DragEvent) => void;
  onDragEnd?: () => void;
}) {
  const { text } = useText();
  return (
    <div className="canvas-actions" role="group" aria-label={text("canvas.actions")}>
      {onAdd && <button type="button" aria-label={text("canvas.addAt")} title={text("canvas.addAt")} onClick={() => onAdd(path)}>
        <Icon name="new" size={16} />
      </button>}
      {onMove && <button type="button" className="canvas-move-handle" aria-label={text("move.title")} title={text("move.handle")}
        draggable={!!onDragStart} onDragStart={onDragStart && ((event) => onDragStart(event.nativeEvent))}
        onDragEnd={onDragEnd} onClick={() => onMove(path)}>
        <span aria-hidden="true">↕</span>
      </button>}
      {onDelete && <button type="button" className="canvas-delete-action" aria-label={text("canvas.deleteSelected")} title={text("canvas.deleteSelected")}
        onClick={() => onDelete(path)}>
        <Icon name="trash" size={16} />
      </button>}
    </div>
  );
}


export type CanvasContext = { path: string; x: number; y: number };

export function CanvasContextMenu({ doc, frame, point, scale, onDismiss, onAdd, onDelete, onMove }: {
  doc: Document;
  frame: RefObject<HTMLIFrameElement>;
  point: CanvasContext;
  scale: number;
  onDismiss: () => void;
  onAdd?: (path: string) => void;
  onDelete?: (path: string) => void;
  onMove?: (path: string) => void;
}) {
  const { text } = useText();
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
      {onDelete && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { close(true); onDelete(point.path); }}>
        <Icon name="trash" size={16} /><span>{text("canvas.deleteSelected")}</span><kbd aria-hidden="true">{text("canvas.deleteKey")}</kbd>
      </button>}
      {onMove && <button type="button" role="menuitem" tabIndex={-1} onClick={() => { close(false); onMove(point.path); }}>
        <span aria-hidden="true">↕</span><span>{text("move.title")}</span>
      </button>}
    </div>
  );
}
