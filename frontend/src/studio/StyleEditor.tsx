import { useState } from "react";
import { ImageField } from "./assets";
import { getNode, setProp, type Doc } from "./doc";
import {
  devices,
  inheritedStyle,
  spacingChoices,
  styleCount,
  styleKey,
  styleSections,
  type Device,
  type StyleProp,
} from "./styles";

// StyleEditor (Format › Box styles, R3): the style properties of the
// selected element, for all sizes or from tablet / desktop up.

export function StyleEditor(props: { doc: Doc; path: string; onChange: (d: Doc) => void }) {
  const { doc, path } = props;
  const [device, setDevice] = useState<Device>("");
  const node = getNode(doc, path);
  // Sections the user opened stay open across device switches; at first,
  // the ones with values are open.
  const [open, setOpen] = useState<Set<string>>(
    () =>
      new Set(
        styleSections
          .filter((sec) => sec.props.some((p) => devices.some((d) => node?.props?.[styleKey(p.key, d.id)])))
          .map((s) => s.label),
      ),
  );
  if (!node) return null;
  const listId = `spacing-${path}`;
  return (
    <section className="style-editor" aria-label="Style">
      <h4 className="section-label">Style</h4>
      <div className="device-switch" role="group" aria-label="Style for">
        {devices.map((d) => {
          const n = styleCount(node, d.id);
          return (
            <button key={d.id} aria-pressed={device === d.id} onClick={() => setDevice(d.id)} title={d.label}>
              {d.id === "" ? "All" : d.id === "tablet" ? "Tablet" : "Desktop"}
              {n > 0 && <small className="count"> {n}</small>}
            </button>
          );
        })}
      </div>
      <datalist id={listId}>
        {spacingChoices(doc).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {styleSections.map((sec) => (
        <details
          key={sec.label}
          open={open.has(sec.label)}
          onToggle={(e) => {
            const isOpen = (e.currentTarget as HTMLDetailsElement).open;
            setOpen((o) => {
              const n = new Set(o);
              if (isOpen) n.add(sec.label);
              else n.delete(sec.label);
              return n;
            });
          }}
        >
          <summary>{sec.label}</summary>
          {sec.props.map((p) => {
            const key = styleKey(p.key, device);
            return (
              <StyleControl
                key={key}
                prop={p}
                doc={doc}
                id={`st-${key}`}
                value={node.props?.[key] ?? ""}
                inherited={inheritedStyle(node, p.key, device)}
                spacingList={listId}
                onChange={(v) => props.onChange(setProp(doc, path, key, v))}
              />
            );
          })}
        </details>
      ))}
    </section>
  );
}

function StyleControl(props: {
  prop: StyleProp;
  doc: Doc;
  id: string;
  value: string;
  inherited: string;
  spacingList: string;
  onChange: (v: string) => void;
}) {
  const { prop: p, doc, id, value } = props;
  const def = props.inherited ? `Inherited (${props.inherited})` : "Default";
  const select = (options: { value: string; label: string }[]) => (
    <select id={id} value={value} onChange={(e) => props.onChange(e.target.value)}>
      <option value="">{def}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  let control;
  switch (p.kind) {
    case "color":
      control = select((doc.tokens.colors ?? []).map((c) => ({ value: c.slug, label: c.name })));
      break;
    case "font":
      control = select((doc.tokens.fonts ?? []).map((f) => ({ value: f.slug, label: f.name })));
      break;
    case "enum":
      control = select((p.values ?? []).map((v) => ({ value: v, label: v })));
      break;
    case "image":
      control = <ImageField id={id} value={value} onChange={props.onChange} />;
      break;
    case "fontSize":
      control = (
        <>
          <input
            id={id}
            list={`${id}-sizes`}
            value={value}
            placeholder={props.inherited || "a size or a length"}
            onChange={(e) => props.onChange(e.target.value)}
          />
          <datalist id={`${id}-sizes`}>
            {(doc.tokens.fontSizes ?? []).map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name} ({s.value})
              </option>
            ))}
          </datalist>
        </>
      );
      break;
    default:
      control = (
        <input
          id={id}
          list={p.kind === "box" ? props.spacingList : undefined}
          value={value}
          placeholder={
            props.inherited || (p.kind === "box" ? "1rem 2rem, or a spacing size" : p.kind === "number" ? "1.5" : "e.g. 2rem")
          }
          onChange={(e) => props.onChange(e.target.value)}
        />
      );
  }
  return (
    <div className="field compact">
      <label htmlFor={id}>{p.label}</label>
      {control}
    </div>
  );
}
