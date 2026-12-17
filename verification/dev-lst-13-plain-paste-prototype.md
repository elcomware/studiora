# DEV-LST-13: bounded plain clipboard list recognition

Independent first-stage prototype only, not product source or a new PR. Existing canvas and Inspector paste intentionally insert plain text in current editing field; leave that untouched. Put structured import behind an explicit list action with preview, editable native list insertion and one authored Undo. Do not silently convert normal paragraphs or bypass existing rich-text validation.

The scoped plain recognition below preserves six levels, indent paths, accents and RTL text, sequential decimal ordering and explicit reversed start; dense and oversized or ambiguous input fails rather than truncating. Native numbering 1–999999, 200 items, 64 KiB clipboard, 4 KiB per item. A marker glyph becomes the chosen design list style rather than literal text. Bullet-like normal prose, empty list, unsupported indentation/continuations, numbering skips, and mixed siblings are rejected. HTML-looking body text remains literal. Two files below passed Bun1.4.5 five tests (18 assertions), with the first red run used to prove four behaviors did not pass.

Next: recognize a separate bounded native HTML UL/OL fragment using an inert template and the same safe typed inline subset as the existing rich editor. Keep safe links, nesting, decimals and type rather than copying classes/attributes; reject inline-value overrides or unsupported structure explicitly instead of losing data. Word-specific paragraph list HTML or proprietary metadata are not covered yet; if plain text can be imported but loses rich metadata, name the plain option and let the author choose. Genuine Word/Docs/web paste fixtures, clipboard keyboard, exact fresh WordPress native editor valid blocks, actual scriptless RTL guest and Undo/reopen acceptance all required for full user story. No public artifact or release here.

## plain-list.ts
```ts
type Item = { text: string; sublist?: List };
type List = { ordered: boolean; start?: number; reversed?: true; items: Item[] };
type Rejection = "empty" | "bytes" | "shape" | "depth" | "count" | "item";
type Result = { ok: false; reason: Rejection } | { ok: true; list: List; itemCount: number };
type Frame = { indent: number; list: List; lastNumber?: number; step?: number };

// Explicit plain clipboard handoff. No HTML parsing or trusted markup.
export function plainList(raw: string): Result {
  const fail = (reason: Rejection): Result => ({ ok: false, reason });
  const encoder = new TextEncoder();
  if (raw.length > 65536 || encoder.encode(raw).length > 65536) return fail("bytes");
  if (raw.includes("\0")) return fail("shape");
  const lines = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trimEnd().split("\n");
  while (lines[0]?.trim() === "") lines.shift();
  if (!lines.length) return fail("empty");
  if (lines.length > 200) return fail("count");

  const stack: Frame[] = [];
  for (const line of lines) {
    const match = /^([ \t]*)(?:[-*•◦▪‣–]|([1-9][0-9]{0,5})[.)])[^\S\r\n]+(.+)$/u.exec(line);
    if (!match) return fail("shape");
    const text = match[3].trim();
    if (!text) return fail("shape");
    if (encoder.encode(text).length > 4096) return fail("item");
    const indent = match[1].replaceAll("\t", "    ").length;
    const order = match[2] ? Number(match[2]) : undefined;
    const ordered = order !== undefined;

    if (!stack.length || indent > stack.at(-1)!.indent) {
      const list: List = ordered ? { ordered, start: order, items: [] } : { ordered, items: [] };
      const parent = stack.at(-1)?.list.items.at(-1);
      if (stack.length >= 6) return fail("depth");
      if (parent) parent.sublist = list;
      stack.push({ indent, list });
    } else {
      while (stack.length > 1 && indent < stack.at(-1)!.indent) stack.pop();
      if (stack.at(-1)!.indent !== indent) return fail("shape");
    }
    const current = stack.at(-1)!;
    if (current.list.ordered !== ordered) return fail("shape");
    if (order !== undefined && current.lastNumber !== undefined) {
      const step = order - current.lastNumber;
      if (Math.abs(step) !== 1 || (current.step !== undefined && current.step !== step)) return fail("shape");
      current.step = step;
      if (step < 0) current.list.reversed = true;
    }
    current.lastNumber = order;
    current.list.items.push({ text });
  }
  return { ok: true, list: stack[0].list, itemCount: lines.length };
}

```

## plain-list.test.ts
```ts
import { expect, test } from "bun:test";
import { plainList } from "./plain-list";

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

```
