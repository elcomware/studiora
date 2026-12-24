import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { SettingHelp } from "./SettingHelp";
import { GRID_LIMIT, gridDimension, type GridSize } from "./gridShape";

export function GridSizePicker({ onConfirm, onBack, initial = { columns: 1, rows: 1 } }: {
  onConfirm: (size: GridSize) => void; onBack: () => void; initial?: GridSize;
}) {
  const { text } = useText();
  const help = useId();
  const [inputs, setInputs] = useState({ columns: String(initial.columns), rows: String(initial.rows) });
  const [preview, setPreview] = useState<GridSize | null>(null);
  const [focus, setFocus] = useState({ columns: 1, rows: 1 });
  const grid = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  const columns = gridDimension(inputs.columns), rows = gridDimension(inputs.rows);
  const size = preview ?? { columns: columns ?? 1, rows: rows ?? 1 };
  const pick = (value: GridSize) => {
    setInputs({ columns: String(value.columns), rows: String(value.rows) });
    setPreview(null);
    setFocus(value);
  };
  const key = (e: KeyboardEvent, column: number, row: number) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    const offset = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1 }[e.key] ?? 0;
    const step = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (!offset && !step && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const next = {
      columns: Math.min(GRID_LIMIT, Math.max(1, e.key === "Home" ? 1 : e.key === "End" ? GRID_LIMIT : column + offset)),
      rows: Math.min(GRID_LIMIT, Math.max(1, row + step)),
    };
    grid.current?.querySelector<HTMLElement>(`[data-size="${next.columns}:${next.rows}"]`)?.focus();
  };
  return <section className="grid-size-picker">
    <SettingHelp label={text("containers.gridSizeHelp")} id={help} help={text("containers.gridSizeHint")}>
      <h3>{text("containers.gridSize")}</h3>
    </SettingHelp>
    <div ref={grid} className="grid-size-matrix" role="grid" aria-label={text("containers.gridSize")} aria-describedby={help}
      onPointerLeave={() => { pressed.current = false; setPreview(null); }}
      onPointerCancel={() => { pressed.current = false; setPreview(null); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setPreview(null); }}>
      {Array.from({ length: GRID_LIMIT }, (_, y) => <div role="row" key={y}>
        {Array.from({ length: GRID_LIMIT }, (_, x) => {
          const value = { columns: x + 1, rows: y + 1 };
          return <button role="gridcell" type="button" key={x} data-size={`${value.columns}:${value.rows}`}
            aria-label={text("containers.gridCellSize", value)}
            autoFocus={x === 0 && y === 0}
            aria-selected={value.columns === columns && value.rows === rows}
            data-in-preview={value.columns <= size.columns && value.rows <= size.rows || undefined}
            tabIndex={value.columns === focus.columns && value.rows === focus.rows ? 0 : -1}
            onFocus={() => { setFocus(value); setPreview(value); }}
            onPointerEnter={() => setPreview(value)}
            onPointerDown={() => { pressed.current = true; }}
            onPointerUp={() => { if (pressed.current) pick(value); pressed.current = false; }}
            onClick={() => pick(value)} onKeyDown={(e) => key(e, value.columns, value.rows)} />;
        })}
      </div>)}
    </div>
    <output className="grid-size-summary" aria-label={`${size.columns} × ${size.rows}`}>{size.columns} × {size.rows}</output>
    <div className="grid-size-fields">
      {(["columns", "rows"] as const).map((axis) => <label key={axis}>{text(axis === "columns" ? "containers.gridColumns" : "containers.gridRows")}
        <input type="number" inputMode="numeric" min={1} max={GRID_LIMIT} step={1} value={inputs[axis]}
          onChange={(e) => { setPreview(null); setInputs({ ...inputs, [axis]: e.target.value }); }} />
      </label>)}
    </div>
    <div className="grid-size-actions">
      <button type="button" onClick={onBack}>{text("containers.gridBack")}</button>
      <button type="button" className="primary" disabled={columns == null || rows == null}
        onClick={() => { if (columns != null && rows != null) onConfirm({ columns, rows }); }}>{text("containers.gridInsert")}</button>
    </div>
  </section>;
}
