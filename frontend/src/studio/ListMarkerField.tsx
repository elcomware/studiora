import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Doc } from "./doc";

export const listMarkerOptions = [
  ["", "list.marker.default"],
  ["disc", "list.marker.disc"],
  ["circle", "list.marker.circle"],
  ["square", "list.marker.square"],
  ["dash", "list.marker.dash"],
  ["arrow", "list.marker.arrow"],
  ["chevron", "list.marker.chevron"],
  ["check", "list.marker.check"],
  ["cross", "list.marker.cross"],
  ["star", "list.marker.star"],
  ["diamond", "list.marker.diamond"],
] as const;

export function ListMarkerField({ value, ordered, color, scale, colors, onChange }: {
  value: string; ordered: boolean; color: string; scale: string; colors: Doc["tokens"]["colors"];
  onChange: (key: "marker" | "markerColor" | "markerScale", value: string) => void;
}) {
  const id = useId();
  const { text } = useText();
  return (<>
    <div className="field compact">
      <label htmlFor={id}>{text("list.marker.style")}</label>
      <select id={id} value={value} disabled={ordered} aria-describedby={`${id}-hint`}
        onChange={(event) => onChange("marker", event.currentTarget.value)}>
        {listMarkerOptions.map(([value, label]) => <option key={value} value={value}>{text(label)}</option>)}
      </select>
      <small className="muted" id={`${id}-hint`}>
        {text(ordered ? "list.marker.numberedHint" : "list.marker.applies")}
      </small>
    </div>
    <div className="field compact">
      <label htmlFor={`${id}-color`}>{text("list.marker.color")}</label>
      <select id={`${id}-color`} value={color} onChange={event => onChange("markerColor", event.currentTarget.value)}>
        <option value="">{text("list.marker.inherit")}</option>
        {(colors ?? []).map(item => <option key={item.slug} value={item.slug}>{item.name}</option>)}
      </select>
    </div>
    <div className="field compact">
      <label htmlFor={`${id}-size`}>{text("list.marker.size")}</label>
      <select id={`${id}-size`} value={scale} onChange={event => onChange("markerScale", event.currentTarget.value)}>
        <option value="">{text("list.marker.normalSize")}</option>
        <option value="compact">{text("list.marker.compact")}</option>
        <option value="large">{text("list.marker.large")}</option>
      </select>
    </div>
  </>);
}
