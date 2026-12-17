import { useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import { convertGridData } from "./gridTable";
import { gridSizeOf } from "./gridShape";
import type { DNode } from "./doc";

export function GridDataDialog({ source, into, stale, onClose, onConvert }: {
  source: DNode;
  into: "table" | "grid";
  stale: boolean;
  onClose: () => void;
  onConvert: (node: DNode) => boolean;
}) {
  const { caption, number, text } = useText();
  const cancel = useId();
  const size = gridSizeOf(source) ?? { rows: source.children?.length ?? 0, columns: source.children?.[0]?.children?.length ?? 0 };
  const [header, setHeader] = useState(false);
  const [error, setError] = useState(false);
  const converted = useMemo(() => convertGridData(source, into, header), [source, into, header]);
  const message = stale ? caption("This selection changed. Close the dialog and choose the block again.")
    : error ? caption("This block could not be replaced. Nothing was changed.")
    : converted ? "" : caption("This block contains formatting, structure, or content that cannot be carried over. Nothing will be removed.");
  return <ToolDialog size="compact" icon="table" focusId={cancel}
    title={caption(into === "table" ? "Convert to data table" : "Convert to layout grid")}
    hint={caption("The same cells stay in the same order. You can undo the conversion.")}
    onClose={onClose} actions={<>
      <button id={cancel} type="button" onClick={onClose}>{text("common.cancel")}</button>
      <button type="button" className="primary" disabled={!converted || stale} onClick={() => {
        if (converted && !stale && !onConvert(converted)) setError(true);
      }}>{caption("Convert")}</button>
    </>}>
    <p>{caption("{rows} rows × {columns} columns").replace("{rows}", number.format(size.rows)).replace("{columns}", number.format(size.columns))}</p>
    {into === "table" ? <label className="pref-check">
      <input type="checkbox" checked={header} onChange={e => { setHeader(e.target.checked); setError(false); }} />
      {caption("First row is a header")}
    </label> : <>
      {source.props?.header === "true" && <p>{caption("The header becomes a bold first row; it is no longer a table header.")}</p>}
      <p className="muted small">{caption("WordPress exports layout-grid cells as editable stacked groups.")}</p>
    </>}
    {message && <p className="muted small" role="status">{message}</p>}
  </ToolDialog>;
}

export default GridDataDialog;
