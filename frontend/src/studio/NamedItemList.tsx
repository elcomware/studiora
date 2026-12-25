import { useState, type ReactNode } from "react";
import type { DNode } from "./doc";
import { Icon } from "./icons";
import "./named-items.css";

// An item must keep a name, so an emptied field goes back to the last one.
function NameField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const [draft, setDraft] = useState<string>();
  return <input type="text" aria-label={label} value={draft ?? value}
    onChange={(event) => { setDraft(event.target.value); if (event.target.value.trim()) onChange(event.target.value); }}
    onBlur={() => setDraft(undefined)} />;
}

export type NamedItemsCopy = {
  name: (n: number) => string; earlier: (name: string) => string; later: (name: string) => string; remove: (name: string) => string;
  confirm: (name: string) => string; keep: string; drop: string; add: string;
};

/** Names, orders, adds and removes the children of an element. What a new one is made of is asked above the button. */
export function NamedItemList({ items, least, copy, onName, onMove, onRemove, onAdd, children }: {
  items: DNode[]; least: number; copy: NamedItemsCopy;
  onName: (index: number, name: string) => void; onMove: (index: number, delta: -1 | 1) => void; onRemove: (index: number) => void; onAdd: () => void; children?: ReactNode;
}) {
  const [asking, setAsking] = useState<DNode>();
  return <>
    <ol>
      {items.map((item, index) => {
        const name = item.props?.text ?? "";
        return <li key={index} className="field">
          <NameField label={copy.name(index + 1)} value={name} onChange={(value) => onName(index, value)} />
          <button type="button" className="small" aria-label={copy.earlier(name)} title={copy.earlier(name)} disabled={index === 0}
            onClick={() => onMove(index, -1)}><Icon name="up" size={14} /></button>
          <button type="button" className="small" aria-label={copy.later(name)} title={copy.later(name)} disabled={index + 1 === items.length}
            onClick={() => onMove(index, 1)}><Icon name="down" size={14} /></button>
          <button type="button" className="small" aria-label={copy.remove(name)} title={copy.remove(name)} disabled={items.length <= least}
            onClick={() => item.children?.length ? setAsking(item) : onRemove(index)}><Icon name="trash" size={14} /></button>
          {asking === item && <div className="named-items-ask" role="group" aria-label={copy.confirm(name)}>
            <p>{copy.confirm(name)}</p>
            <button type="button" className="small" autoFocus onClick={() => setAsking(undefined)}>{copy.keep}</button>
            <button type="button" className="small danger" onClick={() => { setAsking(undefined); onRemove(index); }}>{copy.drop}</button>
          </div>}
        </li>;
      })}
    </ol>
    {children}
    <button type="button" onClick={onAdd}><Icon name="new" size={15} /> {copy.add}</button>
  </>;
}
