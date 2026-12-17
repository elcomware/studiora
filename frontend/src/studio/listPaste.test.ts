import { expect, test } from "vitest";
import { plainList } from "./listPaste";

test("preserves native nesting, marker order, and discontinuous literal body punctuation", () => {
  const input = "\uFEFF  • First Café\r\n    4. Terms: 2026–2027\r\n    5) Notes\r\n  • العربية\r\n";
  const got = plainList(input);
  expect(got).toEqual({
    ok: true, itemCount: 4, list: { ordered: false, items: [
      { text: "First Café", sublist: { ordered: true, start: 4, items: [{ text: "Terms: 2026–2027" }, { text: "Notes" }] } },
      { text: "العربية" },
    ] },
  });
});
test("recognizes a reversed decimal list without dropping the start", () => {
  expect(plainList("11. Eleven\n10. Ten\n9. Nine")).toEqual({
    ok: true, itemCount: 3, list: { ordered: true, start: 11, reversed: true, items: [{ text: "Eleven" }, { text: "Ten" }, { text: "Nine" }] },
  });
});
test("preserves tabs as structural indentation, entire contents otherwise plain", () => {
  expect(plainList("* North\n\t▪  <strong>literal</strong>\n* South")).toEqual({
    ok: true, itemCount: 3, list: { ordered: false, items: [{ text: "North", sublist: { ordered: false, items: [{ text: "<strong>literal</strong>" }] } }, { text: "South" }] },
  });
});
test("refuses ambiguous continuations, number skips, mixed sibling families and outdents", () => {
  for (const input of ["- Good\ncontinuation?", "- Good\n\n- Ambiguous gap", "1. First\n3. Third", "2. Two\n1. One\n1. Repeat", "1. First\n• mixed", "  • First\n • unclaimed level", "• One\n   ◦ Two\n  ◦ Ambiguous"]) {
    expect(plainList(input)).toEqual({ ok: false, reason: "shape" });
  }
});
test("limits all accepted input without truncating or inserting fake bullets into prose", () => {
  expect(plainList("This list is prose instead.")).toEqual({ ok: false, reason: "shape" });
  expect(plainList("")).toEqual({ ok: false, reason: "empty" });
  expect(plainList("- " + "é".repeat(32768))).toEqual({ ok: false, reason: "bytes" });
  expect(plainList("- " + "é".repeat(2049))).toEqual({ ok: false, reason: "item" });
  expect(plainList(Array.from({ length: 201 }, () => "- text").join("\n"))).toEqual({ ok: false, reason: "count" });
  expect(plainList(Array.from({ length: 7 }, (_, i) => " ".repeat(i * 2) + "- nested").join("\n"))).toEqual({ ok: false, reason: "depth" });
  expect(plainList("1234567. Above the native start bound")).toEqual({ ok: false, reason: "shape" });
  expect(plainList("• text\0hide")).toEqual({ ok: false, reason: "shape" });
});
