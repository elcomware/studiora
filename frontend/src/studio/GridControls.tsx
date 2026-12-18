import { useEffect, useId, useState } from "react";
import "./container-picker.css";
import { adaptiveGridText } from "./adaptiveGridText";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode, Props } from "./doc";
import { MeasurementInput } from "./MeasurementInput";
import { gridDimension, gridSizeOf, GRID_LIMIT } from "./gridShape";
import { hasGridPlacement } from "./gridPlacement";
import { convertGrid, planGridResize } from "./gridModel";
import type { GridGapAxis, GridGapGuide } from "./gridGapGuides";

const gapLength = /^(?:0|\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|ch))$/;
type GapValues = Record<"gap" | "rowGap" | "columnGap", string>;

function GridGapFields({ props, onApply, guide, guidePath }: {
  props: Props; onApply: (values: GapValues) => void; guidePath: string; guide?: (value: GridGapGuide | null) => void;
}) {
  const { text } = useText();
  const id = useId();
  const [linked, setLinked] = useState(!props.rowGap && !props.columnGap);
  const [row, setRow] = useState(props.rowGap || props.gap || "");
  const [column, setColumn] = useState(props.columnGap || props.gap || "");
  const [hover, setHover] = useState<GridGapAxis | null>(null);
  const [focus, setFocus] = useState<GridGapAxis | null>(null);
  const active = hover ?? focus;
  useEffect(() => { guide?.(active ? { path: guidePath, axis: active } : null); }, [active, guide, guidePath]);
  useEffect(() => () => guide?.(null), [guide, guidePath]);
  useEffect(() => { if (!guide) { setHover(null); setFocus(null); } }, [guide]);
  const values = linked ? { gap: row, rowGap: "", columnGap: "" } :
    { gap: props.gap || "", rowGap: row, columnGap: column };
  const invalid = Object.values(values).some(value => value && !gapLength.test(value));
  const changed = Object.entries(values).some(([key, value]) => value !== (props[key] || ""));
  const field = (axis: "row" | "column", label: string, value: string, onChange: (value: string) => void) => (
    <div className="field" onPointerEnter={() => setHover(linked ? "both" : axis)}
      onPointerLeave={() => setHover(null)} onFocus={() => setFocus(linked ? "both" : axis)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocus(null); }}>
      <label htmlFor={`${id}-${axis}`}>{label}</label>
      <MeasurementInput id={`${id}-${axis}`} label={label} kind="length" value={value} onChange={onChange} />
    </div>
  );
  return <fieldset className="grid-spacing-fields">
    <legend>{text("containers.gridSpacing")}</legend>
    <label className="section-pricing-check">
      <input type="checkbox" checked={linked} onChange={event => {
        setLinked(event.target.checked);
        setColumn(row);
      }} />
      {text("containers.gridLinkGaps")}
    </label>
    {field("row", text(linked ? "containers.gridGap" : "containers.gridRowGap"), row, setRow)}
    {!linked && field("column", text("containers.gridColumnGap"), column, setColumn)}
    {invalid && <p className="muted small" role="status">{text("dividers.invalidLength")}</p>}
    <button type="button" disabled={invalid || !changed} onClick={() => onApply(values)}>
      {text("containers.gridApplySpacing")}
    </button>
  </fieldset>;
}

export function AdaptiveGridFields({ width, tracks, onApply }: {
  width: string; tracks: string; onApply: (value: string) => void;
}) {
  const { locale } = useText();
  const copy = adaptiveGridText(locale);
  const [draft, setDraft] = useState(width);
  const parsed = Number(draft);
  const valid = parsed >= 160 && parsed <= 480 && Number.isInteger(parsed) && String(parsed) === draft;
  const active = tracks.split(" ").filter(track => parseFloat(track) > 0).length;
  return <fieldset className="grid-spacing-fields">
    <legend>{copy.title}</legend>
    <label>{copy.width}
      <input type="number" min={160} max={480} step={1} value={draft}
        aria-invalid={!valid || undefined} onChange={event => setDraft(event.target.value)} />
    </label>
    {active > 0 && <output>{`${copy.count} ${active}`}</output>}
    <button type="button" disabled={!valid || draft === width} onClick={() => { if (valid) onApply(draft); }}>
      {copy.apply}
    </button>
  </fieldset>;
}

export function GridControls({ node, onChange, onGapChange, guidePath, guide, onConvertData }: {
  node: DNode; onChange: (node: DNode) => void; onGapChange: (values: GapValues) => void;
  guidePath: string; guide?: (value: GridGapGuide | null) => void;
  onConvertData?: () => void;
}) {
  const { text, caption } = useText();
  const size = gridSizeOf(node);
  const [draft, setDraft] = useState({ columns: size ? String(size.columns) : "", rows: size ? String(size.rows) : "" });
  const [confirm, setConfirm] = useState(false);
  const columns = gridDimension(draft.columns), rows = gridDimension(draft.rows);
  const plan = size && columns != null && rows != null ? planGridResize(node, { columns, rows }) : null;
  const placed = hasGridPlacement(node);
  const canConvert = !placed && !node.props?.sectionCategory && !node.props?.imageTextLayout && !node.props?.gridCell;
  return <div className="grid-structure-fields">
    {size && <fieldset disabled={placed}>
      <legend>{text("containers.gridDimensions")}</legend>
      {placed && <p className="muted small">{text("containers.gridSpanResizeHint")}</p>}
      {(["columns", "rows"] as const).map(axis => <label key={axis}>
        {text(axis === "columns" ? "containers.gridColumns" : "containers.gridRows")}
        <input type="number" min={1} max={GRID_LIMIT} step={1} value={draft[axis]}
          onChange={e => { setConfirm(false); setDraft({ ...draft, [axis]: e.target.value }); }} />
      </label>)}
      {confirm && plan?.needsMerge ? <>
        <p role="status">{text("containers.gridMergeHint")}</p>
        <button type="button" onClick={() => { setConfirm(false); setDraft({ columns: String(size.columns), rows: String(size.rows) }); }}>{text("common.cancel")}</button>
        <button type="button" onClick={() => { setConfirm(false); onChange(plan.node); }}>{text("containers.gridMerge")}</button>
      </> : <button type="button" disabled={!plan} onClick={() => {
        if (!plan) return;
        if (plan.needsMerge) setConfirm(true);
        else onChange(plan.node);
      }}>{text("containers.gridResize")}</button>}
    </fieldset>}
    {size && <GridGapFields key={JSON.stringify([node.props?.gap, node.props?.rowGap, node.props?.columnGap])}
      props={node.props ?? {}} onApply={onGapChange} guidePath={guidePath} guide={guide} />}
    {size && canConvert && onConvertData && <button type="button" aria-haspopup="dialog" onClick={onConvertData}>
      {caption("Convert to data table")}
    </button>}
    {canConvert && <label>{text("containers.convert")}<select value="" onChange={(event) => {
      const choice = event.target.value;
      if (choice === "row" || choice === "stack" || choice === "wrap" || choice === "grid") {
        const next = convertGrid(node, choice);
        if (next) onChange(next);
      }
    }}>
      <option value="">{text("containers.chooseLayout")}</option>
      {([["stack", "containers.addGroup"], ["row", "containers.addHorizontalGroup"], ["wrap", "containers.addWrap"], ["grid", "containers.addGrid"]] as const)
        .filter(([layout]) => node.props?.layout !== layout)
        .map(([layout, label]) => <option key={layout} value={layout} disabled={layout === "grid" && (node.children?.length ?? 0) > GRID_LIMIT ** 2}>{text(label)}</option>)}
    </select></label>}
  </div>;
}
