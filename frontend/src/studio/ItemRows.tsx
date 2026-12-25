import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode } from "./doc";
import { Icon, type IconName } from "./icons";
import "./item-rows.css";

const words = {
  en: {
    move: (name: string) => `Reorder ${name}`, how: "Drag, or press the up and down arrow keys",
    moved: (name: string, at: string, count: string) => `${name}: place ${at} of ${count}`, copy: (name: string) => `Duplicate ${name}`,
    earlier: (name: string) => `Move ${name} earlier`, later: (name: string) => `Move ${name} later`, remove: (name: string) => `Remove ${name}`, keep: "Keep it",
  },
  fr: {
    move: (name: string) => `Réordonner ${name}`, how: "Faites glisser, ou utilisez les flèches haut et bas",
    moved: (name: string, at: string, count: string) => `${name} : place ${at} sur ${count}`, copy: (name: string) => `Dupliquer ${name}`,
    earlier: (name: string) => `Déplacer ${name} avant`, later: (name: string) => `Déplacer ${name} après`, remove: (name: string) => `Supprimer ${name}`, keep: "Conserver",
  },
};

export type ItemRow = { node: DNode; name: string; icon: IconName; kind?: string; mark?: string };

/** Where a dragged row lands. It passes a neighbour once its near edge is half a
 * closed row over it, so an open row, however tall, moves as easily as a closed one. */
export function dropPlace(boxes: { top: number; bottom: number }[], from: number, shift: number, row: number): number {
  const top = boxes[from].top + shift, bottom = boxes[from].bottom + shift;
  return shift < 0 ? from - boxes.slice(0, from).filter((box) => top < box.bottom - row / 2).length
    : from + boxes.slice(from + 1).filter((box) => bottom > box.top + row / 2).length;
}

/** The children of an element as rows: each opens in place to its settings,
 * and is dragged, or moved by key, to another place. */
export function ItemRows({ rows, least, confirm, drop, body, onMove, onRemove, onDuplicate }: {
  rows: ItemRow[]; least: number; body: (index: number) => ReactNode;
  confirm: (name: string) => string; drop: string;
  onMove: (from: number, to: number) => void; onRemove: (index: number) => void; onDuplicate?: (index: number) => void;
}) {
  const { locale, number } = useText();
  const copy = words[locale];
  const id = useId();
  const list = useRef<HTMLOListElement>(null);
  const [open, setOpen] = useState(-1);
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState("");
  const focusNext = useRef<string>();

  // A new item opens, ready for its settings. Edits copy the design, so items
  // are compared by what they hold.
  const known = useRef(rows.map((row) => row.node));
  useEffect(() => {
    const before = known.current;
    known.current = rows.map((row) => row.node);
    if (rows.length === before.length + 1) {
      setOpen(rows.findIndex((row, at) => !before[at] || JSON.stringify(row.node) !== JSON.stringify(before[at])));
      setAsking(false);
    } else if (open >= rows.length) setOpen(-1);
  });
  useLayoutEffect(() => {
    const target = focusNext.current;
    focusNext.current = undefined;
    if (target) list.current?.querySelector<HTMLElement>(target)?.focus();
  });

  const move = (from: number, to: number, part: "grip" | "earlier" | "later" = "grip") => {
    if (to < 0 || to >= rows.length || to === from) return;
    // The same row stays open wherever the others go.
    if (open === from) setOpen(to);
    else if (open > from && open <= to) setOpen(open - 1);
    else if (open < from && open >= to) setOpen(open + 1);
    setSaid(copy.moved(rows[from].name, number.format(to + 1), number.format(rows.length)));
    // A button that reaches the end is off, so the handle takes the focus.
    const off = part === "earlier" ? to === 0 : part === "later" && to === rows.length - 1;
    focusNext.current = `[data-row="${to}"] [data-part="${off ? "grip" : part}"]`;
    onMove(from, to);
  };
  const remove = (index: number) => {
    setAsking(false);
    setOpen(-1);
    focusNext.current = `[data-row="${Math.min(index, rows.length - 2)}"] [data-part="name"]`;
    onRemove(index);
  };

  const drag = (event: PointerEvent<HTMLButtonElement>, from: number) => {
    if (event.button || rows.length < 2) return;
    event.preventDefault();
    const grip = event.currentTarget, items = [...list.current!.children] as HTMLElement[], item = items[from], start = event.clientY;
    const boxes = items.map((each) => each.getBoundingClientRect());
    const step = boxes[from].height + (boxes[1].top - boxes[0].bottom);
    const row = grip.getBoundingClientRect().height;
    let to = from;
    grip.focus();
    grip.setPointerCapture(event.pointerId);
    item.dataset.dragging = "";
    const follow = (moved: globalThis.PointerEvent) => {
      const shift = moved.clientY - start;
      item.style.transform = `translateY(${shift}px)`;
      to = dropPlace(boxes, from, shift, row);
      // The others make room, so the place it will take is seen.
      items.forEach((each, at) => {
        if (at !== from) each.style.transform = at > from && at <= to ? `translateY(${-step}px)` : at < from && at >= to ? `translateY(${step}px)` : "";
      });
    };
    const finish = (place: boolean) => {
      grip.removeEventListener("pointermove", follow);
      grip.removeEventListener("pointerup", done);
      grip.removeEventListener("lostpointercapture", cancel);
      window.removeEventListener("keydown", escape, true);
      items.forEach((each) => { each.style.transform = ""; });
      delete item.dataset.dragging;
      if (grip.hasPointerCapture(event.pointerId)) grip.releasePointerCapture(event.pointerId);
      if (place) move(from, to);
    };
    const done = () => finish(true), cancel = () => finish(false);
    const escape = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.preventDefault();
      key.stopPropagation();
      cancel();
    };
    grip.addEventListener("pointermove", follow);
    grip.addEventListener("pointerup", done);
    grip.addEventListener("lostpointercapture", cancel);
    window.addEventListener("keydown", escape, true);
  };

  return <>
    <ol className="item-rows" ref={list}>
      {rows.map(({ name, icon, kind, mark, node }, index) => {
        const shown = open === index;
        return <li key={index} data-row={index} data-open={shown || undefined}>
          <div className="item-row">
            <button type="button" className="item-row-grip" data-part="grip" aria-label={copy.move(name)} title={copy.how} aria-disabled={rows.length < 2 || undefined}
              onPointerDown={(event) => drag(event, index)}
              onKeyDown={(event) => {
                const by = { ArrowUp: -1, ArrowDown: 1 }[event.key];
                if (!by) return;
                event.preventDefault();
                move(index, index + by);
              }}>
              <svg viewBox="0 0 8 14" width="8" height="14" aria-hidden="true"><path d="M2 2h.01M6 2h.01M2 7h.01M6 7h.01M2 12h.01M6 12h.01" /></svg>
            </button>
            <button type="button" className="item-row-name" data-part="name" aria-expanded={shown} aria-controls={shown ? `${id}-body` : undefined}
              onClick={() => { setAsking(false); setOpen(shown ? -1 : index); }}>
              <Icon name={icon} size={15} />
              <span title={kind ? `${name} (${kind})` : name}>{name}</span>
              {mark && <small>{mark}</small>}
              <i aria-hidden="true" />
            </button>
          </div>
          {shown && <div className="item-row-body" id={`${id}-body`}>
            {body(index)}
            <div className="item-row-actions">
              <button type="button" data-part="earlier" aria-label={copy.earlier(name)} title={copy.earlier(name)} disabled={index === 0}
                onClick={() => move(index, index - 1, "earlier")}><Icon name="up" size={14} /></button>
              <button type="button" data-part="later" aria-label={copy.later(name)} title={copy.later(name)} disabled={index + 1 === rows.length}
                onClick={() => move(index, index + 1, "later")}><Icon name="down" size={14} /></button>
              {onDuplicate && <button type="button" aria-label={copy.copy(name)} title={copy.copy(name)} onClick={() => onDuplicate(index)}><Icon name="duplicate" size={14} /></button>}
              <button type="button" className="danger" aria-label={copy.remove(name)} title={copy.remove(name)} disabled={rows.length <= least}
                onClick={() => node.children?.length ? setAsking(true) : remove(index)}><Icon name="trash" size={14} /></button>
            </div>
            {asking && <div className="item-row-ask" role="group" aria-label={confirm(name)}>
              <p>{confirm(name)}</p>
              <button type="button" className="small" autoFocus onClick={() => setAsking(false)}>{copy.keep}</button>
              <button type="button" className="small danger" onClick={() => remove(index)}>{drop}</button>
            </div>}
          </div>}
        </li>;
      })}
    </ol>
    <p className="item-rows-said" role="status">{said}</p>
  </>;
}

/** The name of an item. It must keep one, so an emptied field goes back to the last. */
export function ItemName({ label, full, value, onChange }: { label: string; full: string; value: string; onChange: (value: string) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string>();
  return <div className="field property-row">
    <label htmlFor={id}>{label}</label>
    <input id={id} type="text" aria-label={full} value={draft ?? value}
      onChange={(event) => { setDraft(event.target.value); if (event.target.value.trim()) onChange(event.target.value); }}
      onBlur={() => setDraft(undefined)} />
  </div>;
}
