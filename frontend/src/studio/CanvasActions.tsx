import { useLayoutEffect, useRef, type RefObject } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import "./canvas-actions.css";

// Authoring chrome lives outside the sandboxed iframe. Its buttons keep
// their screen size even while the page itself is scaled.
export function CanvasActions({ doc, frame, path, scale, onAdd, onDelete, onMove, onDragStart, onDragEnd }: {
  doc: Document;
  frame: RefObject<HTMLIFrameElement>;
  path: string;
  scale: number;
  onAdd?: (path: string) => void;
  onDelete?: (path: string) => void;
  onMove?: (path: string) => void;
  onDragStart?: (event: DragEvent) => void;
  onDragEnd?: () => void;
}) {
  const { text } = useText();
  const actions = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const toolbar = actions.current, iframe = frame.current;
    const win = doc.defaultView;
    if (!toolbar || !iframe || !win) return;
    const selector = `[data-studiora="${CSS.escape(path)}"][data-studiora-selected]`;
    const inset = 4;
    let updateFrame = 0;
    let observed: Element | null = null;
    const update = () => {
      updateFrame = 0;
      // A render can replace the selected element without replacing the
      // frame or changing the selection path.
      const element = doc.querySelector(selector);
      if (observed !== element) {
        if (observed) resize.unobserve(observed);
        if (element) resize.observe(element);
        observed = element;
      }
      const rect = element?.getBoundingClientRect();
      // Use the iframe's client viewport so the actions never cover its
      // scrollbar. Keep the group visible if a selected edge is clipped.
      const width = doc.documentElement.clientWidth;
      const height = doc.documentElement.clientHeight;
      const availableX = width * scale - toolbar.offsetWidth - inset;
      const availableY = height * scale - toolbar.offsetHeight - inset;
      const visible = !!rect && rect.width > 0 && rect.height > 0 &&
        rect.right > 0 && rect.left < width && rect.bottom > 0 && rect.top < height &&
        availableX >= inset && availableY >= inset;
      if (visible && rect) {
        const x = Math.max(inset, Math.min(availableX, rect.right * scale - toolbar.offsetWidth));
        const y = Math.max(inset, Math.min(availableY, rect.top * scale - toolbar.offsetHeight - 3));
        toolbar.style.transform = `translate(${x}px, ${y}px)`;
      }
      toolbar.style.visibility = visible ? "visible" : "hidden";
    };
    const schedule = () => {
      if (!updateFrame) updateFrame = requestAnimationFrame(update);
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(iframe);
    resize.observe(doc.body);
    const changes = new MutationObserver(schedule);
    changes.observe(doc.body, { subtree: true, childList: true, attributes: true, characterData: true });
    // Capture scrolling of independently scrollable page sections as well.
    win.addEventListener("scroll", schedule, { capture: true, passive: true });
    update();
    return () => {
      cancelAnimationFrame(updateFrame);
      win.removeEventListener("scroll", schedule, true);
      changes.disconnect();
      resize.disconnect();
    };
  }, [doc, frame, path, scale, onAdd !== undefined, onDelete !== undefined, onMove !== undefined]);

  return (
    <div ref={actions} className="canvas-actions" role="group" aria-label={text("canvas.actions")}>
      {onAdd && <button type="button" aria-label={text("canvas.addAt")} title={text("canvas.addAt")} onClick={() => onAdd(path)}>
        <Icon name="new" size={16} />
      </button>}
      {onMove && <button type="button" className="canvas-move-handle" aria-label={text("move.title")} title={text("move.handle")}
        draggable={!!onDragStart} onDragStart={onDragStart && ((event) => onDragStart(event.nativeEvent))}
        onDragEnd={onDragEnd} onClick={() => onMove(path)}>
        <span aria-hidden="true">↕</span>
      </button>}
      {onDelete && <button type="button" aria-label={text("canvas.deleteSelected")} title={text("canvas.deleteSelected")}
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
