import { useId, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { Icon } from "./icons";
import { acceptsMeasurement, normalizeMeasurement, stepMeasurement } from "./measurements";
import type { SiteSize } from "./MeasurementInput";
import { spacingEdges, spacingEdit, linkOf, ownEdges, type SpacingEdge, type SpacingLink } from "./spacingModel";
import { inheritedStyle, styleKey, styleProps, type Device } from "./styles";
import type { DNode } from "./doc";
import "./spacing-box.css";

type Box = "margin" | "padding";
type Props = {
  idPrefix: string;
  values: Record<string, string | undefined>;
  device: Device;
  sizes: readonly SiteSize[];
  boxes: readonly Box[];
  /** What the canvas measures, when it shows the size being edited. */
  rendered?: Record<string, string>;
  onChange: (changes: Record<string, string>) => void;
};

const labels = Object.fromEntries(styleProps.map((prop) => [prop.key, prop.label]));
const links: readonly [SpacingLink, "style.spacing.all" | "style.spacing.pairs" | "style.spacing.sides", string][] = [
  ["all", "style.spacing.all", "M4 4h16v16H4z"],
  ["pairs", "style.spacing.pairs", "M5 4v16M19 4v16"],
  ["each", "style.spacing.sides", "M8 4h8M8 20h8M4 8v8M20 8v8"],
];

/** Margin and padding on a drawing of the box, every edge in its own place. */
export function SpacingBox(props: Props) {
  const { text, caption } = useText();
  const id = useId();
  const [link, setLink] = useState<SpacingLink>(() => linkOf(props.values));
  const [last, setLast] = useState<{ box: Box; edge: SpacingEdge }>({ box: props.boxes.includes("padding") ? "padding" : "margin", edge: "Top" });
  const edit = (box: Box, edge: SpacingEdge, value: string) => props.onChange(spacingEdit(props.values, box, edge, props.device, value, link));
  const own = ownEdges(props.values, last.box, props.device)[last.edge];
  const nested = (box: Box, inside: React.ReactNode) => <div className="spacing-box" data-box={box} role="group" aria-label={caption(box === "margin" ? "Margin" : "Padding")}>
    <span className="spacing-box-name" aria-hidden="true">{text(box === "margin" ? "style.spacing.margin" : "style.spacing.padding")}</span>
    {spacingEdges.map((edge) => <EdgeField key={edge} {...props} box={box} edge={edge} label={caption(labels[box + edge])}
      onFocus={() => setLast({ box, edge })} onEdit={(value) => edit(box, edge, value)} />)}
    <div className="spacing-box-inside">{inside}</div>
  </div>;
  const core = <span className="spacing-box-core" aria-hidden="true" />;
  const padding = props.boxes.includes("padding") ? nested("padding", core) : core;
  return <div className="spacing-editor">
    <div className="field compact property-row">
      <span id={`${id}-link`} className="property-label">{text("style.spacing.mode")}</span>
      <div className="spacing-links" role="group" aria-labelledby={`${id}-link`}>
        {links.map(([mode, name, path]) => <button key={mode} type="button" aria-pressed={link === mode} aria-label={text(name)} title={text(name)}
          onClick={() => setLink(mode)}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d={path} /></svg></button>)}
      </div>
    </div>
    {props.boxes.includes("margin") ? nested("margin", padding) : padding}
    {props.sizes.length > 0 && <div className="field compact property-row">
      <label htmlFor={`${id}-size`}>{caption(labels[last.box + last.edge])}</label>
      <select id={`${id}-size`} value={props.sizes.some((size) => size.slug === own) ? own : ""} onChange={(event) => edit(last.box, last.edge, event.target.value)}>
        <option value="">{text("style.siteSizes")}</option>
        {props.sizes.map((size) => <option key={size.slug} value={size.slug}>{size.name} ({size.value})</option>)}
      </select>
    </div>}
  </div>;
}

function EdgeField({ idPrefix, values, device, sizes, rendered, box, edge, label, onFocus, onEdit }: Props & {
  box: Box; edge: SpacingEdge; label: string; onFocus: () => void; onEdit: (value: string) => void;
}) {
  const { text } = useText();
  const [draft, setDraft] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // The ribbon's Padding and Margin commands open on the first field.
  const id = `${idPrefix}-${styleKey(edge === "Top" ? box : box + edge, device)}`;
  const value = ownEdges(values, box, device)[edge];
  const size = sizes.find((item) => item.slug === value);
  const resolve = (token: string) => sizes.find((item) => item.slug === token)?.value ?? token;
  const inherited = resolve(inheritedStyle({ props: values } as DNode, box + edge, device));
  const place = inherited || rendered?.[box + edge]?.replace(/\d+\.\d+px/, (length) => `${Math.round(parseFloat(length) * 10) / 10}px`) || "0";
  const typed = draft === null ? value : normalizeMeasurement(draft, "box");
  const refused = !acceptsMeasurement(typed, "box");
  return <>
    <input ref={input} id={id} className="spacing-edge" data-edge={edge} data-set={value ? "" : undefined} type="text" autoComplete="off" spellCheck={false}
      aria-label={label} aria-invalid={refused || undefined} aria-describedby={refused ? `${id}-refused` : undefined}
      title={size ? `${label}: ${size.name} (${size.value})` : `${label}: ${value || place}`} placeholder={place}
      value={draft !== null && (refused || typed === value) ? draft : focused ? value : resolve(value)}
      onFocus={() => { setFocused(true); onFocus(); }}
      onBlur={() => { setFocused(false); setDraft(null); }}
      onChange={(event) => {
        setDraft(event.target.value);
        const next = normalizeMeasurement(event.target.value, "box");
        if (acceptsMeasurement(next, "box")) onEdit(next);
      }}
      onKeyDown={(event) => {
        if (!["ArrowUp", "ArrowDown"].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        const next = stepMeasurement(value, (event.key === "ArrowUp" ? 1 : -1) * (event.shiftKey ? 10 : 1), { kind: "length", allowNegative: box === "margin", fallback: place, resolve });
        if (next !== null && next !== value) { setDraft(null); onEdit(next); }
      }} />
    {refused && <small id={`${id}-refused`} className="measurement-refused spacing-refused" role="status"><Icon name="info" size={12} /> {text("style.refusedLength")}</small>}
  </>;
}
