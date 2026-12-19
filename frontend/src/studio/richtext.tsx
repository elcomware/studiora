import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";

// Rich text (R9, schema batch S3): heading, paragraph, list item, quote and
// table cell may hold `rich`, a strict inline subset (strong, em, code,
// a href, br). The editor is a contenteditable field; what it holds is
// turned back into that subset by walking its DOM, so nothing else can
// reach the design, and `text` always holds the same words (the validator
// checks it). The Editor ribbon tab drives the field that is open.

export const richTypes = new Set(["heading", "paragraph", "list-item", "quote", "table-cell"]);

// Mirrors design.SafeURL (validate.go).
const schemes = ["http://", "https://", "mailto:", "tel:", "/", "#"];
export const safeURL = (u: string) => {
  const lu = u.trim().toLowerCase();
  return !!lu && schemes.some((s) => lu.startsWith(s)) && !lu.startsWith("//");
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const wrap: Record<string, string> = {
  b: "strong",
  strong: "strong",
  i: "em",
  em: "em",
  code: "code",
  // S6 (R18): underline, strike, sub and superscript, highlight.
  u: "u",
  s: "s",
  strike: "s",
  del: "s",
  sub: "sub",
  sup: "sup",
  mark: "mark",
};

// A colour span (S6) names a colour of the design by its slug.
const colourSlug = /^[a-z0-9][a-z0-9-]*$/;

// serialize turns an editor's DOM into rich text and its plain words.
// formatted is false when there is nothing but text.
export function serialize(root: Node): {
  rich: string;
  text: string;
  formatted: boolean;
} {
  let rich = "";
  let text = "";
  let formatted = false;
  const walk = (node: Node, inLink: boolean, first: { v: boolean }) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === Node.TEXT_NODE) {
        const t = (child.textContent ?? "").replace(/ /g, " ");
        rich += esc(t);
        text += t;
        first.v = false;
        continue;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) continue;
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === "br") {
        // A trailing <br> is how browsers keep an empty last line open.
        if (child === node.lastChild && node === root) continue;
        rich += "<br>";
        text += "\n";
        formatted = true;
        continue;
      }
      if (tag === "div" || tag === "p") {
        // Enter makes a block; in inline text it is a line break.
        if (!first.v) {
          rich += "<br>";
          text += "\n";
          formatted = true;
        }
        walk(el, inLink, first);
        continue;
      }
      const inner = { rich: "", text: "" };
      const outerRich = rich;
      const outerText = text;
      rich = "";
      text = "";
      const isLink = tag === "a" && !inLink && safeURL(el.getAttribute("href") ?? "");
      walk(el, inLink || isLink, first);
      inner.rich = rich;
      inner.text = text;
      rich = outerRich;
      text = outerText + inner.text;
      if (!inner.text) continue;
      if (isLink) {
        rich += `<a href="${esc(el.getAttribute("href")!.trim())}">${inner.rich}</a>`;
        formatted = true;
      } else if (wrap[tag]) {
        rich += `<${wrap[tag]}>${inner.rich}</${wrap[tag]}>`;
        formatted = true;
      } else if (tag === "span" && colourSlug.test(el.dataset.color ?? "")) {
        rich += `<span data-color="${el.dataset.color}">${inner.rich}</span>`;
        formatted = true;
      } else {
        rich += inner.rich;
      }
    }
  };
  walk(root, false, { v: true });
  return { rich, text, formatted };
}

type Active = { exec: (cmd: RichCommand) => void };
const active: Active[] = [];

export type RichCommand =
  | "bold"
  | "italic"
  | "link"
  | "code"
  | "line-break"
  | "underline"
  | "strike"
  | "subscript"
  | "superscript"
  | "highlight"
  | "colour";

export type RichColour = { slug: string; name: string; value: string };

// paint shows colour spans in their colour inside the field; the style is
// for display only and never serialized.
function paint(root: HTMLElement, colours: RichColour[]) {
  for (const el of Array.from(root.querySelectorAll<HTMLElement>("span[data-color]")))
    el.style.color = colours.find((c) => c.slug === el.dataset.color)?.value ?? "";
}

// wrapSelection puts the selected words in a new element.
function wrapSelection(make: () => HTMLElement) {
  const sel = window.getSelection();
  if (!sel?.rangeCount) return;
  const r = sel.getRangeAt(0);
  const el = make();
  el.appendChild(r.extractContents());
  if (!el.textContent) return;
  r.insertNode(el);
}

// richCommand applies an Editor tab command to the open rich text field.
// It returns false when no field is open.
export function richCommand(cmd: RichCommand): boolean {
  const editor = active[active.length - 1];
  if (!editor) return false;
  editor.exec(cmd);
  return true;
}

type ApplyInlineColour = (slug: string, staged?: { value: string; commit: (text: string, rich: string) => void }) => void;

export function RichText(props: {
  id: string;
  label: string;
  text: string;
  rich: string;
  colours?: RichColour[];
  colourPicker?: (apply: ApplyInlineColour) => ReactNode;
  hideHelp?: boolean;
  onChange: (text: string, rich: string) => void;
}) {
  const { text } = useText();
  const el = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const [linking, setLinking] = useState<string | null>(null);
  const [colouring, setColouring] = useState(false);
  const colours = props.colours ?? [];
  const coloursRef = useRef(colours);
  coloursRef.current = colours;
  const emit = (change = props.onChange) => {
    if (!el.current) return;
    const out = serialize(el.current);
    change(out.text, out.formatted ? out.rich : "");
  };
  const emitRef = useRef(emit);
  emitRef.current = emit;

  // Show the stored value unless the user is typing in the field. React
  // never writes the field's content itself, so typing keeps the cursor.
  const shown = props.rich || esc(props.text);
  const initialized = useRef(false);
  useLayoutEffect(() => {
    const e = el.current;
    if (!e || (initialized.current && document.activeElement === e)) return;
    initialized.current = true;
    if (serialize(e).rich !== serialize(fromHTML(shown)).rich) e.innerHTML = shown;
    paint(e, coloursRef.current);
  }, [shown]);

  const restore = () => {
    const e = el.current;
    if (!e) return;
    e.focus();
    const sel = window.getSelection();
    if (range.current && sel) {
      sel.removeAllRanges();
      sel.addRange(range.current);
    }
  };

  useEffect(() => {
    const save = () => {
      const sel = window.getSelection();
      if (sel && sel.rangeCount && el.current?.contains(sel.anchorNode)) range.current = sel.getRangeAt(0).cloneRange();
    };
    document.addEventListener("selectionchange", save);
    const me: Active = {
      exec: (cmd) => {
        restore();
        switch (cmd) {
          case "bold":
            document.execCommand("bold");
            break;
          case "italic":
            document.execCommand("italic");
            break;
          case "line-break":
            document.execCommand("insertLineBreak");
            break;
          case "underline":
            document.execCommand("underline");
            break;
          case "strike":
            document.execCommand("strikeThrough");
            break;
          case "subscript":
            document.execCommand("subscript");
            break;
          case "superscript":
            document.execCommand("superscript");
            break;
          case "highlight":
            wrapSelection(() => document.createElement("mark"));
            break;
          case "colour":
            setColouring(true);
            return;
          case "code": {
            const sel = window.getSelection();
            if (!sel?.rangeCount) break;
            const r = sel.getRangeAt(0);
            const code = document.createElement("code");
            code.appendChild(r.extractContents());
            if (!code.textContent) code.textContent = "code";
            r.insertNode(code);
            break;
          }
          case "link":
            setLinking("https://");
            return;
        }
        emitRef.current();
      },
    };
    active.push(me);
    return () => {
      document.removeEventListener("selectionchange", save);
      const index = active.indexOf(me);
      if (index !== -1) active.splice(index, 1);
    };
  }, []);

  const applyColour: ApplyInlineColour = (slug, staged) => {
    if (staged && (!range.current || range.current.collapsed || !el.current?.contains(range.current.commonAncestorContainer))) return;
    restore();
    if (slug)
      wrapSelection(() => {
        const span = document.createElement("span");
        span.dataset.color = slug;
        return span;
      });
    if (el.current) paint(el.current, staged ? [...colours, { slug, name: staged.value, value: staged.value }] : colours);
    setColouring(false);
    emit(staged?.commit);
  };

  const applyLink = (url: string) => {
    restore();
    if (url) document.execCommand("createLink", false, url.trim());
    else document.execCommand("unlink");
    setLinking(null);
    emit();
  };

  return (
    <div className="field compact rich-field">
      <label id={`${props.id}-label`}>{props.label}</label>
      <div
        ref={el}
        id={props.id}
        className="rich-text"
        role="textbox"
        aria-multiline="true"
        aria-labelledby={`${props.id}-label`}
        contentEditable
        suppressContentEditableWarning
        onInput={() => emit()}
        onPaste={(event) => {
          event.preventDefault();
          insertPlainText(event.currentTarget, event.clipboardData.getData("text/plain"));
        }}
        onDrop={(event) => event.preventDefault()}
      />
      {linking !== null && (
        <div className="rich-link">
          <input
            aria-label={text("rich.address")}
            value={linking}
            autoFocus
            onChange={(e) => setLinking(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && safeURL(linking)) {
                e.preventDefault();
                applyLink(linking);
              }
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                setLinking(null);
                restore();
              }
            }}
          />
          <button
            onClick={() => applyLink(linking)}
            disabled={!safeURL(linking)}
            title={safeURL(linking) ? undefined : text("rich.allowed")}
          >
            {text("rich.apply")}
          </button>
          <button onClick={() => applyLink("")}>{text("rich.remove")}</button>
        </div>
      )}
      {colouring && (
        <div className="rich-link" role="group" aria-label={text("rich.colours")}>
          {colours.map((c) => (
            <button
              key={c.slug}
              className="swatch-btn"
              onClick={() => applyColour(c.slug)}
              aria-label={text("rich.useColour", { name: c.name })}
            >
              <span className="swatch" style={{ background: c.value }} /> {c.name}
            </button>
          ))}
          {props.colourPicker?.(applyColour)}
          <button onClick={() => setColouring(false)}>{text("common.cancel")}</button>
        </div>
      )}
      {!props.hideHelp && <p className="muted small">{text("rich.help")}</p>}
    </div>
  );
}

function fromHTML(html: string): Node {
  const d = document.createElement("div");
  d.innerHTML = html;
  return d;
}

// Let the browser record pasted text in the local editing undo stack.
export function insertPlainText(editor: HTMLElement, value: string) {
  const selection = editor.ownerDocument.getSelection();
  if (selection && editor.contains(selection.anchorNode) && editor.contains(selection.focusNode))
    editor.ownerDocument.execCommand("insertText", false, value);
}
