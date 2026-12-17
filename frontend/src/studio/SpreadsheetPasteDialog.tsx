import { useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import { parseSpreadsheetCells } from "./spreadsheetCells";
import { spreadsheetNode } from "./spreadsheetNodes";
import type { DNode } from "./doc";
import "./spreadsheet-paste.css";

const problems = {
  empty: "Paste cells copied from a spreadsheet.",
  bytes: "The pasted text is too large. Paste a smaller range.",
  rows: "A table can hold up to 32 pasted rows. Select a smaller range.",
  columns: "Paste no more than 12 columns at once.",
  cell: "A pasted cell is too long. Shorten it in the spreadsheet.",
  malformed: "Quoted cells could not be read. Copy the range again from the spreadsheet.",
};

export function SpreadsheetPasteDialog({ stale, onClose, onInsert }: {
  stale: boolean;
  onClose: () => void;
  onInsert: (node: DNode) => boolean;
}) {
  const id = useId();
  const { caption, number, text } = useText();
  const [raw, setRaw] = useState("");
  const [target, setTarget] = useState<"table" | "grid">("table");
  const [header, setHeader] = useState(false);
  const [insertError, setInsertError] = useState(false);
  const parsed = useMemo(() => parseSpreadsheetCells(raw), [raw]);
  const node = useMemo(() => spreadsheetNode(parsed, target, header), [parsed, target, header]);
  const canInsert = !!node && !stale;
  const status = stale ? caption("The insertion point has changed. Reopen this dialog from the intended page.")
    : insertError ? caption("Cells could not be inserted here. Choose another insertion point.")
    : !parsed.ok ? caption(problems[parsed.reason])
    : !node ? caption("A layout grid can hold up to 12 rows and 12 columns. Choose Table or paste fewer cells.")
    : caption("{rows} rows × {columns} columns").replace("{rows}", number.format(parsed.rows.length))
        .replace("{columns}", number.format(parsed.columns));
  return <ToolDialog title={caption("Paste spreadsheet cells")}
    hint={caption("Copy a range from your spreadsheet, then paste it below.")}
    icon="table" size="compact" focusId={`${id}-cells`} onClose={onClose} actions={<>
      <button type="button" onClick={onClose}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={!canInsert} onClick={() => {
        if (node && !stale && !onInsert(node)) setInsertError(true);
      }}>{caption("Insert cells")}</button>
    </>}>
    <label className="field compact" htmlFor={`${id}-cells`}>
      {caption("Spreadsheet cells")}
      <textarea id={`${id}-cells`} rows={3} wrap="off" spellCheck={false} value={raw}
        aria-describedby={`${id}-summary`}
        onChange={event => { setRaw(event.target.value); setInsertError(false); }} />
    </label>
    <fieldset className="choices spreadsheet-kind">
      <legend>{caption("Insert as")}</legend>
      {(["table", "grid"] as const).map(kind => <label className="choice" key={kind}>
        <input type="radio" name={id} checked={kind === target} onChange={() => { setTarget(kind); setInsertError(false); }} />
        {caption(kind === "grid" ? "Layout grid" : "Table")}
      </label>)}
    </fieldset>
    <label className="pref-check spreadsheet-header">
      <input type="checkbox" checked={header} onChange={event => { setHeader(event.target.checked); setInsertError(false); }} />
      {caption("First row is a header")}
    </label>
    {header && target === "grid" && <p className="muted small">{caption("A grid styles the first row; a table gives it header semantics.")}</p>}
    <p className="muted small" id={`${id}-summary`} role="status">{status}</p>
    {parsed.ok && <div className="spreadsheet-preview">
      <table>
        <caption>{caption("Preview of the first four rows and columns")}</caption>
        {header && <thead><tr>{parsed.rows[0].slice(0, 4).map((value, index) => <th scope="col" key={index}>{value}</th>)}</tr></thead>}
        <tbody>{parsed.rows.slice(header ? 1 : 0, 4).map((row, index) =>
          <tr key={index}>{row.slice(0, 4).map((value, col) => <td key={col}>{value}</td>)}</tr>)}</tbody>
      </table>
    </div>}
  </ToolDialog>;
}

export default SpreadsheetPasteDialog;
