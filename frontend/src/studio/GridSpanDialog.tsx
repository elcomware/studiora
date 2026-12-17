import { useId, useMemo, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import type { Doc } from "./doc";
import { getNode } from "./doc";
import { gridDimension, gridSizeOf } from "./gridShape";
import { applyGridSpanEdit, planGridSpanEdit, type GridSpanRequest } from "./gridSpanEdit";
import { ToolDialog } from "./ToolDialog";

const strings = {
  en: {
    Title: "Change cell span",
    Hint: "Preview how wider or taller cells affect nearby content. You can undo the change.",
    Columns: "Columns to span",
    Rows: "Rows to span",
    Apply: "Apply cell span",
    Moves: "These cells will move to keep the reading order:",
    Location: "Row {row}, column {column}",
    Stale: "The grid changed while this was open. Close and reopen the tool.",
    Blocked: "That span does not fit without changing the order or overlapping another cell. Try a smaller span.",
    Invalid: "This grid could not be read safely. Nothing was changed.",
  },
  fr: {
    Title: "Étendre la case",
    Hint: "Vérifiez l’effet sur les cases voisines avant d’appliquer. La modification peut être annulée.",
    Columns: "Nombre de colonnes à couvrir",
    Rows: "Nombre de rangées à couvrir",
    Apply: "Appliquer",
    Moves: "Ces cases seront déplacées pour conserver l’ordre de lecture :",
    Location: "Rangée {row}, colonne {column}",
    Stale: "La grille a changé. Fermez puis rouvrez cet outil.",
    Blocked: "Cette étendue modifierait l’ordre ou chevaucherait une autre case. Réduisez-la.",
    Invalid: "Impossible de lire cette grille sans risque. Aucun changement effectué.",
  },
};

export default function GridSpanDialog({ doc, path, grid, anchor, initial, latest, onApply, onClose }: {
  doc: Doc; latest: () => Doc | null;
  onApply: (next: Doc, selection: string) => void; onClose: () => void;
} & GridSpanRequest) {
  const { locale, text, number } = useText();
  const copy = strings[locale] ?? strings.en;
  const size = gridSizeOf(grid)!;
  const props = grid.children?.[anchor]?.props;
  const [columns, setColumns] = useState(initial ? String(initial.columns) : props?.gridColumnSpan || "1");
  const [rows, setRows] = useState(initial ? String(initial.rows) : props?.gridRowSpan || "1");
  const [failed, setFailed] = useState(false);
  const id = useId();
  const c = gridDimension(columns), r = gridDimension(rows);
  const plan = useMemo(() => c && r ? planGridSpanEdit(grid, anchor, { columns: c, rows: r }) : null, [grid, anchor, c, r]);
  const stale = getNode(doc, path) !== grid || failed;
  const problem = stale ? copy.Stale : !plan || (!plan.ok && plan.reason === "blocked")
    ? copy.Blocked : !plan.ok && plan.reason === "invalid"
      ? copy.Invalid : "";
  function location(at: number): string {
    return copy.Location.replace("{row}", number.format(Math.floor(at / size.columns) + 1))
      .replace("{column}", number.format(at % size.columns + 1));
  }
  return <ToolDialog size="compact" icon="columns" focusId={id}
    title={copy.Title} hint={copy.Hint} onClose={onClose}
    actions={<>
      <button id={id} type="button" onClick={onClose}>{text("common.cancel")}</button>
      <button className="primary" type="button" disabled={stale || !plan?.ok} onClick={() => {
        const current = latest();
        if (!current || !c || !r) return;
        const result = applyGridSpanEdit(current, path, grid, anchor, { columns: c, rows: r });
        if (!result.ok) { setFailed(true); return; }
        onApply(result.doc, result.path);
        onClose();
      }}>{copy.Apply}</button>
    </>}>
    <div className="field">
      <label htmlFor={`${id}-columns`}>{copy.Columns}</label>
      <input id={`${id}-columns`} type="number" min={1} max={size.columns - anchor % size.columns} step={1}
        value={columns} onChange={event => setColumns(event.target.value)} />
    </div>
    <div className="field">
      <label htmlFor={`${id}-rows`}>{copy.Rows}</label>
      <input id={`${id}-rows`} type="number" min={1} max={size.rows - Math.floor(anchor / size.columns)} step={1}
        value={rows} onChange={event => setRows(event.target.value)} />
    </div>
    <div role="status">
      {problem && <p className="muted small">{problem}</p>}
      {!problem && plan?.ok && plan.moves.length > 0 && <>
        <p>{copy.Moves}</p>
        <ul>{plan.moves.map(({ from, to }) => <li key={from}>{location(from)} → {location(to)}</li>)}</ul>
      </>}
    </div>
  </ToolDialog>;
}
