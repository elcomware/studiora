import type { DNode } from "./doc";

type Item = { text: string; rich?: string; sublist?: List };
type List = { ordered: boolean; start?: number; reversed?: true; numberStyle?: string; items: Item[] };
type Rejection = "empty" | "bytes" | "shape" | "depth" | "count" | "item" | "structure" | "numbering" | "inline";
export type ListPaste = { ok: false; reason: Rejection } | { ok: true; list: List; itemCount: number };
type Frame = { indent: number; list: List; lastNumber?: number; step?: number };

// Explicit plain clipboard handoff. No HTML parsing or trusted markup.
export function plainList(raw: string): ListPaste {
  const fail = (reason: Rejection): ListPaste => ({ ok: false, reason });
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
    const indent = match[1].replace(/\t/g, "    ").length;
    const order = match[2] ? Number(match[2]) : undefined;
    const ordered = order !== undefined;

    if (!stack.length || indent > stack[stack.length - 1]!.indent) {
      const list: List = ordered ? { ordered, start: order, items: [] } : { ordered, items: [] };
      const parent = stack[stack.length - 1]?.list.items.slice(-1)[0];
      if (stack.length >= 6) return fail("depth");
      if (parent) parent.sublist = list;
      stack.push({ indent, list });
    } else {
      while (stack.length > 1 && indent < stack[stack.length - 1]!.indent) stack.pop();
      if (stack[stack.length - 1]!.indent !== indent) return fail("shape");
    }
    const current = stack[stack.length - 1]!;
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


const inlineTags: Record<string, string> = { b: "strong", strong: "strong", i: "em", em: "em", code: "code", u: "u",
  s: "s", del: "s", strike: "s", sub: "sub", sup: "sup", mark: "mark" };
const numbers: Record<string, string> = { 1: "decimal", a: "lower-alpha", A: "upper-alpha", i: "lower-roman", I: "upper-roman" };
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const element = (node: Node): node is Element => node.nodeType === 1;
const listElement = (node: Node): node is Element => element(node) && (node.localName === "ol" || node.localName === "ul");
const substantive = (node: Node) => [...node.childNodes].filter(n => element(n) || (n.nodeType === 3 && n.textContent?.trim()));
const hidden = (el: Element) => el.hasAttribute("hidden") || el.getAttribute("aria-hidden") === "true";
class Refusal extends Error {
  constructor(readonly reason: Rejection) { super(reason); }
}
function demand(ok: unknown, reason: Rejection): asserts ok {
  if (!ok) throw new Refusal(reason);
}

// Parse copied HTML into data, never adopt its elements into the live document.
// Existing Go validation independently checks the returned typed rich content.
export function htmlList(doc: Document, raw: string): ListPaste {
  const encoder = new TextEncoder();
  if (raw.length > 65536 || encoder.encode(raw).length > 65536) return { ok: false, reason: "bytes" };
  if (raw.includes("\0")) return { ok: false, reason: "structure" };
  const holder = doc.createElement("template");
  holder.innerHTML = raw;
  let itemCount = 0;
  const inline = (node: Node, depth = 0, inLink = false): [string, string] => {
    demand(depth <= 24, "inline");
    if (node.nodeType === 8) return ["", ""];
    if (node.nodeType === 3) {
      const text = (node.textContent ?? "").replace(/\u00a0/g, " ");
      return [text, escape(text)];
    }
    demand(element(node) && !hidden(node), "inline");
    const tag = node.localName;
    if (tag === "br") return ["\n", "<br>"];
    demand(Object.prototype.hasOwnProperty.call(inlineTags, tag) || tag === "span" || tag === "a", "inline");
    const href = tag === "a" ? (node.getAttribute("href") ?? "").trim() : "";
    demand(tag !== "a" || (!inLink && /^(?:https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(href) &&
      !/[\u0000-\u0020\u007f\\]/.test(href)), "inline");
    const parts = [...node.childNodes].map(n => inline(n, depth + 1, inLink || tag === "a"));
    const text = parts.map(p => p[0]).join(""), marked = parts.map(p => p[1]).join("");
    if (tag === "span" || !text) return [text, marked];
    if (tag === "a") return [text, `<a href="${escape(href)}">${marked}</a>`];
    return [text, `<${inlineTags[tag]}>${marked}</${inlineTags[tag]}>`];
  };
  const parse = (node: Element, depth = 1): List => {
    demand(depth <= 6, "depth");
    demand(!hidden(node), "structure");
    const children = substantive(node);
    demand(children.length > 0, "structure");
    const ordered = node.localName === "ol";
    const start = node.getAttribute("start"), reversed = node.hasAttribute("reversed"), kind = node.getAttribute("type");
    demand(ordered || (start === null && !reversed && kind === null), "numbering");
    demand(start === null || /^[1-9][0-9]{0,5}$/.test(start), "numbering");
    demand(kind === null || Object.prototype.hasOwnProperty.call(numbers, kind), "numbering");
    const list: List = { ordered, items: [] };
    if (start || reversed) list.start = start ? Number(start) : children.length;
    if (reversed) list.reversed = true;
    if (kind) list.numberStyle = numbers[kind];
    for (const li of children) {
      demand(element(li) && li.localName === "li" && !hidden(li), "structure");
      demand(++itemCount <= 200, "count");
      demand(!li.hasAttribute("value"), "numbering");
      const contents = substantive(li);
      const sub = contents.find(listElement);
      demand(!sub || contents[contents.length - 1] === sub, "structure");
      let nodes = [...li.childNodes].filter(n => n !== sub);
      // Some editors wrap the item's only line in a paragraph or a div.
      const nonempty = nodes.filter(n => element(n) || (n.nodeType === 3 && n.textContent?.trim()));
      const lone = nonempty[0];
      if (nonempty.length === 1 && element(lone) && ["p", "div"].includes(lone.localName) && !hidden(lone)) nodes = [...lone.childNodes];
      const parts = nodes.map(n => inline(n));
      const text = parts.map(p => p[0]).join(""), rich = parts.map(p => p[1]).join("");
      demand(text.trim(), "structure");
      demand(encoder.encode(text).length <= 4096 && encoder.encode(rich).length <= 8192, "item");
      const item: Item = { text };
      if (rich !== escape(text)) item.rich = rich;
      if (sub) item.sublist = parse(sub, depth + 1);
      list.items.push(item);
    }
    return list;
  };
  try {
    let nodes = substantive(holder.content);
    for (let i = 0; i < 12 && nodes.length === 1; i++) {
      const wrapper = nodes[0];
      if (!element(wrapper) || !["div", "span", "b"].includes(wrapper.localName) || hidden(wrapper)) break;
      nodes = substantive(wrapper);
    }
    demand(nodes.length === 1 && listElement(nodes[0]), "structure");
    return { ok: true, list: parse(nodes[0]), itemCount };
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, reason: error.reason };
    throw error;
  }
}

export function pastedListNode(list: List): DNode {
  const props: Record<string, string> = {};
  if (list.ordered) props.ordered = "true";
  if (list.start !== undefined) props.start = String(list.start);
  if (list.reversed) props.reversed = "true";
  if (list.numberStyle) props.numberStyle = list.numberStyle;
  return { type: "list", props, children: list.items.map(item => ({
    type: "list-item", props: item.rich ? { text: item.text, rich: item.rich } : { text: item.text },
    ...(item.sublist ? { children: [pastedListNode(item.sublist)] } : {}),
  })) };
}
