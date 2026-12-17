import { askConfirm } from "../dialogs";
import type { InterfaceLocale } from "../i18n/messages";
import { maxColumns } from "./columnWidths";
import { getNode, insert, sameNode, type DNode, type Doc } from "./doc";
import { adjacentColumnTarget, type ColumnSide } from "./columnSelection";

export type ColumnInsertionMode = "unavailable" | "limit" | "equal" | "split" | "custom";
type ColumnWidthChoice = "split" | "equalize";

function percentageThousandths(width: string): number {
  const match = /^(\d{1,3})(?:\.(\d{1,3}))?%$/.exec(width);
  if (!match) return 0;
  const value = Number(match[1]) * 1000 + Number((match[2] ?? "").padEnd(3, "0"));
  return value <= 100_000 ? value : 0;
}

export function columnInsertionMode(doc: Doc, path: string): ColumnInsertionMode {
  const target = adjacentColumnTarget(doc, path);
  if (!target) return "unavailable";
  if (target.cells.length >= maxColumns) return "limit";
  const widths = target.cells.map((cell) => cell.props?.width ?? "");
  if (widths.every((width) => width === "")) return "equal";
  const shares = widths.map(percentageThousandths);
  // The standard 66.66% + 33.33% preset totals 99.99%. Accept it without
  // rewriting either sibling or the authored total.
  return shares[target.index] >= 2 && shares.every((share) => share > 0) &&
    Math.abs(shares.reduce((total, share) => total + share, 0) - 100_000) <= 10 ? "split" : "custom";
}

// Insert exactly one empty native column. Explicit width changes are never
// inferred from a click; the caller must supply the user's chosen policy.
export function insertAdjacentColumn(doc: Doc, path: string, side: ColumnSide, widthChoice?: ColumnWidthChoice) {
  const target = adjacentColumnTarget(doc, path);
  if (!target) return null;
  const mode = columnInsertionMode(doc, path);
  if (mode !== "equal" && !(mode === "split" && widthChoice === "split") &&
      !(mode === "custom" && widthChoice === "equalize")) return null;
  const { row, cells, index } = target;
  const at = index + (side === "after" ? 1 : 0);
  const added: DNode = { type: "column", children: [] };
  let originalWidth = "";
  if (mode === "split") {
    const share = percentageThousandths(cells[index].props?.width ?? "");
    const half = Math.floor(share / 2);
    added.props = { width: `${half / 1000}%` };
    originalWidth = `${(share - half) / 1000}%`;
  }
  const result = insert(doc, row, added, at);
  if (!result || mode === "equal") return result;
  const nextCells = getNode(result.doc, row)!.children!;
  if (mode === "split") {
    const keep = nextCells[index + (side === "before" ? 1 : 0)];
    keep.props = { ...keep.props, width: originalWidth };
  } else {
    for (const cell of nextCells) {
      if (!cell.props || !("width" in cell.props)) continue;
      delete cell.props.width;
      if (!Object.keys(cell.props).length) delete cell.props;
    }
  }
  return result;
}

// The confirmation copy and write operation load only when someone adds a
// column. Reading, selecting and navigating the ribbon stay synchronous.
export async function prepareAdjacentColumn(
  original: Doc, latest: () => Doc | null, path: string, side: ColumnSide, locale: InterfaceLocale,
) {
  const target = adjacentColumnTarget(original, path);
  if (!target) return null;
  const mode = columnInsertionMode(original, path);
  if (mode === "unavailable" || mode === "limit") return null;
  let choice: ColumnWidthChoice | undefined;
  if (mode === "split" || mode === "custom") {
    const fr = locale === "fr";
    const [message, ok] = mode === "split" ? (fr
      ? ["Partager la largeur de la colonne sélectionnée avec la nouvelle ? Les autres colonnes, les styles et le contenu restent inchangés.", "Partager et ajouter"]
      : ["Split the selected column’s width between it and the new column? Other columns, styles and content stay as they are.", "Split and add"]) : (fr
      ? ["Cette rangée utilise des largeurs personnalisées. Répartir la largeur en parts égales et ajouter la nouvelle colonne ? Le contenu et les autres styles sont conservés.", "Égaliser les largeurs et ajouter"]
      : ["This row uses custom widths. Reset the column widths to equal shares and add the new column? Content and other styles are kept.", "Use equal widths and add"]);
    if (!(await askConfirm(message, { ok, initialFocus: "cancel" }))) return null;
    choice = mode === "split" ? "split" : "equalize";
  }
  const doc = latest();
  if (!doc || !sameNode(getNode(doc, target.row), getNode(original, target.row))) return "stale" as const;
  return insertAdjacentColumn(doc, path, side, choice);
}
