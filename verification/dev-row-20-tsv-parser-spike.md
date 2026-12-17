# DEV-ROW-20 isolated TSV parser spike (not applied or shipped)

Local Vitest: four focused tests red/green. Integrate only along with explicit paste dialog and safe builders.

## spreadsheetCells.ts

```ts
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
```

## spreadsheetCells.test.ts

```ts
import { expect, it } from "vitest";
import { parseSpreadsheetCells } from "./spreadsheetCells";

it("keeps empty cells at both edges and a final spreadsheet newline without a phantom row", () => {
  expect(parseSpreadsheetCells("\tName\t\r\n\tÉlan\t\r\n")).toEqual({
    ok: true, columns: 3, rows: [["", "Name", ""], ["", "Élan", ""]],
  });
});
it("unescapes quoted delimiters and treats formulas and markup as literal text", () => {
  expect(parseSpreadsheetCells('"Note\twith tab"\t"She said ""yes"""\r\n"Deux\nlignes"\t=SUM(A1:A2)\nمرحبا\t<b>x</b>')).toEqual({
    ok: true, columns: 2, rows: [["Note\twith tab", 'She said "yes"'], ["Deux\nlignes", "=SUM(A1:A2)"], ["مرحبا", "<b>x</b>"]],
  });
});
it("pads ragged rows without moving cells and preserves an explicit interior blank row", () => {
  expect(parseSpreadsheetCells("A\tB\tC\n\nD\tE")).toEqual({
    ok: true, columns: 3, rows: [["A", "B", "C"], ["", "", ""], ["D", "E", ""]],
  });
});
it("rejects empty, malformed and over-limit input instead of silently dropping data", () => {
  expect(parseSpreadsheetCells("\t \n\t")).toEqual({ ok: false, reason: "empty" });
  expect(parseSpreadsheetCells('"unfinished\nA')).toEqual({ ok: false, reason: "malformed" });
  expect(parseSpreadsheetCells('"end"x\tB')).toEqual({ ok: false, reason: "malformed" });
  expect(parseSpreadsheetCells(Array.from({ length: 33 }, () => "A").join("\n"))).toEqual({ ok: false, reason: "rows" });
  expect(parseSpreadsheetCells(Array.from({ length: 13 }, () => "A").join("\t"))).toEqual({ ok: false, reason: "columns" });
  expect(parseSpreadsheetCells("😀".repeat(1025))).toEqual({ ok: false, reason: "cell" });
  expect(parseSpreadsheetCells("é".repeat(32769))).toEqual({ ok: false, reason: "bytes" });
});
```
