import { useState } from "react";
import "./container-picker.css";
import { useText } from "../i18n/InterfaceLanguage";
import type { DNode } from "./doc";
import { gridDimension, gridSizeOf, GRID_LIMIT } from "./gridShape";
import { convertGrid, planGridResize } from "./gridModel";

export function GridControls({ node, onChange }: { node: DNode; onChange: (node: DNode) => void }) {
  const { text } = useText();
  const size = gridSizeOf(node);
  const [draft, setDraft] = useState({ columns: size ? String(size.columns) : "", rows: size ? String(size.rows) : "" });
  const [confirm, setConfirm] = useState(false);
  const columns = gridDimension(draft.columns), rows = gridDimension(draft.rows);
  const plan = size && columns != null && rows != null ? planGridResize(node, { columns, rows }) : null;
  const canConvert = !node.props?.sectionCategory && !node.props?.imageTextLayout && !node.props?.gridCell;
  return <div className="grid-structure-fields">
    {size && <fieldset>
      <legend>{text("containers.gridDimensions")}</legend>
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
