// Spreadsheet clipboard text only. The caller chooses the insertion shape;
// these limits bound the entire preview and reject rather than truncate.
export const spreadsheetLimits = { bytes: 65536, rows: 32, columns: 12, cell: 4096 } as const;

type Failure = "empty" | "bytes" | "rows" | "columns" | "cell" | "malformed";
export type SpreadsheetCells =
  | { ok: true; columns: number; rows: string[][] }
  | { ok: false; reason: Failure };

export function parseSpreadsheetCells(raw: string): SpreadsheetCells {
  const encoder = new TextEncoder();
  const fail = (reason: Failure): SpreadsheetCells => ({ ok: false, reason });
  if (raw.length > spreadsheetLimits.bytes || encoder.encode(raw).length > spreadsheetLimits.bytes) return fail("bytes");
  if (raw.includes("\0")) return fail("malformed");

  const input = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const rows: string[][] = [];
  let line: string[] = [], value = "", columns = 0, nonempty = false;
  let quote: "open" | "closed" | undefined;

  const pushCell = (): Failure | undefined => {
    if (line.length >= spreadsheetLimits.columns) return "columns";
    if (encoder.encode(value).length > spreadsheetLimits.cell) return "cell";
    nonempty ||= value.trim().length > 0;
    line.push(value);
    value = "";
    quote = undefined;
  };
  const pushRow = (): Failure | undefined => {
    if (rows.length >= spreadsheetLimits.rows) return "rows";
    columns = Math.max(columns, line.length);
    rows.push(line);
    line = [];
  };

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quote === "open") {
      if (char !== '"') value += char;
      else if (input[i + 1] === '"') { value += '"'; i++; }
      else quote = "closed";
    } else if (char === "\t" || char === "\n") {
      const problem = pushCell() ?? (char === "\n" ? pushRow() : undefined);
      if (problem) return fail(problem);
    } else if (quote === "closed") return fail("malformed");
    else if (char === '"' && value.length === 0) quote = "open";
    else value += char;
  }
  if (quote === "open") return fail("malformed");
  if (!input.endsWith("\n")) {
    const problem = pushCell() ?? pushRow();
    if (problem) return fail(problem);
  }
  if (!nonempty) return fail("empty");
  for (const row of rows) while (row.length < columns) row.push("");
  return { ok: true, columns, rows };
}
