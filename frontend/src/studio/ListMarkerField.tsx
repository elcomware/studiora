import { useId } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { PrecisionColour } from "./PrecisionColour";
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

export function ListMarkerField({ value, ordered, color, scale, gap, alignment, colors, onChange, onCustomColour }: {
  value: string; ordered: boolean; color: string; scale: string; gap: string; alignment: string; colors: Doc["tokens"]["colors"];
  onCustomColour?: (hex: string) => void;
  onChange: (key: "marker" | "markerColor" | "markerScale" | "markerGap" | "markerAlign", value: string) => void;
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
      {onCustomColour && <PrecisionColour label={text("list.marker.color")} usePalette
        value={colors?.find(item => item.slug === color)?.value} onApply={onCustomColour} />}
    </div>
    <div className="field compact">
      <label htmlFor={`${id}-size`}>{text("list.marker.size")}</label>
      <select id={`${id}-size`} value={scale} onChange={event => onChange("markerScale", event.currentTarget.value)}>
        <option value="">{text("list.marker.normalSize")}</option>
        <option value="compact">{text("list.marker.compact")}</option>
        <option value="large">{text("list.marker.large")}</option>
      </select>
    </div>
    <div className="field compact">
      <label htmlFor={`${id}-gap`}>{text("list.marker.gap")}</label>
      <select id={`${id}-gap`} value={gap} onChange={event => onChange("markerGap", event.currentTarget.value)}>
        <option value="">{text("list.marker.default")}</option>
        <option value="small">{text("list.marker.gapSmall")}</option>
        <option value="wide">{text("list.marker.gapWide")}</option>
      </select>
    </div>
    {!ordered && (value === "arrow" || value === "chevron") && <div className="field compact">
      <label htmlFor={`${id}-alignment`}>{text("list.marker.alignment")}</label>
      <select id={`${id}-alignment`} value={alignment} onChange={event => onChange("markerAlign", event.currentTarget.value)}>
        <option value="">{text("list.marker.nativeAlignment")}</option>
        <option value="optical">{text("list.marker.firstLine")}</option>
      </select>
    </div>}
  </>);
}
