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
