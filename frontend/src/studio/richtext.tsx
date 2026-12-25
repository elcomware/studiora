import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { clearWordStyle, keepPlainWeight, paintWords, styleWords, wordAttributes, type WordStyle, type WordToken } from "./wordStyle";

const WordStyleForm = lazy(() => import("./WordStyleForm"));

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

// Pasted pages bring blocks; each starts a line, as a browser's own Enter does.
const blocks = new Set(["div", "p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "ul", "ol", "blockquote", "pre", "tr", "table", "section", "article"]);
const dropped = new Set(["style", "script", "title", "meta", "link", "template", "noscript"]);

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
        let t = (child.textContent ?? "").replace(/\u00a0/g, " ");
        // Shift+Enter writes a line feed here instead of a <br>, because the
        // field keeps white space. The last one only holds an empty line open.
        if (child === root.lastChild && t.endsWith("\n")) t = t.slice(0, -1);
        if (t.includes("\n")) formatted = true;
        rich += esc(t).replace(/\n/g, "<br>");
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
      if (dropped.has(tag)) continue;
      if (blocks.has(tag)) {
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
      } else if (tag === "span" && wordAttributes(el)) {
        rich += `<span${wordAttributes(el)}>${inner.rich}</span>`;
        formatted = true;
      } else {
        rich += inner.rich;
      }
    }
  };
  walk(root, false, { v: true });
  return { rich, text, formatted };
}

type Active = { canvas?: boolean; exec: (cmd: RichCommand) => void };
const active: Active[] = [];

// registerWriter makes a text the target of the Editor tab while it is open.
export function registerWriter(writer: Active) {
  active.push(writer);
  return () => {
    const index = active.indexOf(writer);
    if (index !== -1) active.splice(index, 1);
  };
}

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
  | "undo"
  | "redo"
  | "colour"
  | "words";

export type RichColour = WordToken;

const browserCommand: Partial<Record<RichCommand, string>> = {
  bold: "bold", italic: "italic", "line-break": "insertLineBreak", underline: "underline",
  strike: "strikeThrough", subscript: "subscript", superscript: "superscript", undo: "undo", redo: "redo",
};

// formatWords applies a command that needs no further choice to the selection.
export function formatWords(doc: Document, cmd: RichCommand) {
  const native = browserCommand[cmd];
  if (native) {
    doc.execCommand(native);
    if (cmd === "bold") keepPlainWeight(doc);
    return;
  }
  if (cmd !== "highlight" && cmd !== "code") return;
  const selection = doc.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  const el = doc.createElement(cmd === "code" ? "code" : "mark");
  el.appendChild(range.extractContents());
  if (cmd === "code" && !el.textContent) el.textContent = "code";
  if (el.textContent) range.insertNode(el);
}

/** The formats at the caret, for the pressed state of the tools. */
export function formatsAt(doc: Document, root: HTMLElement): string {
  const on = (["bold", "italic", "underline", "strike", "subscript", "superscript"] as RichCommand[])
    .filter((command) => { try { return doc.queryCommandState(browserCommand[command]!); } catch { return false; } });
  const node = doc.getSelection()?.anchorNode;
  const around = node?.nodeType === 1 ? node as Element : node?.parentElement;
  for (const [tag, command] of [["a", "link"], ["mark", "highlight"], ["code", "code"]] as const) {
    const found = around?.closest(tag);
    if (found && found !== root && root.contains(found)) on.push(command);
  }
  return on.join(" ");
}

// cleanPasted takes foreign looks off words the browser pasted by itself, so
// the text looks at once as it will be stored. Words stay where they are.
export function cleanPasted(records: MutationRecord[]) {
  const clean = (el: HTMLElement) => {
    if (el.matches("img, svg, video, audio, iframe, style, script, meta, link")) { el.remove(); return; }
    if (!(el.localName === "span" && wordAttributes(el))) {
      const { fontWeight } = el.style ?? {};
      for (const { name } of Array.from(el.attributes)) if (name !== "href") el.removeAttribute(name);
      if (fontWeight && el.localName === "span") el.style.fontWeight = fontWeight;
    }
    for (const child of Array.from(el.children)) clean(child as HTMLElement);
  };
  for (const record of records) for (const node of Array.from(record.addedNodes))
    if (node.nodeType === 1 && node.isConnected) clean(node as HTMLElement);
}

// richCommand applies an Editor tab command to the text being written: the
// one open on the canvas, else the newest open field. It returns false when
// there is none.
export function richCommand(cmd: RichCommand, canvasOnly = false): boolean {
  const editor = active.find((writer) => writer.canvas) ?? (canvasOnly ? undefined : active[active.length - 1]);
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
  fonts?: WordToken[];
  sizes?: WordToken[];
  colourPicker?: (apply: ApplyInlineColour) => ReactNode;
  hideHelp?: boolean;
  onFormats?: (formats: string) => void;
  onChange: (text: string, rich: string) => void;
}) {
  const { text } = useText();
  const el = useRef<HTMLDivElement>(null);
  const range = useRef<Range | null>(null);
  const [linking, setLinking] = useState<string | null>(null);
  const [colouring, setColouring] = useState(false);
  const [styling, setStyling] = useState(false);
  const colours = props.colours ?? [];
  const tokens = { colours, fonts: props.fonts ?? [], sizes: props.sizes ?? [] };
  const formatsRef = useRef(props.onFormats);
  formatsRef.current = props.onFormats;
  const tokensRef = useRef(tokens);
  tokensRef.current = tokens;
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
    if (serialize(e).rich !== serialize(fromHTML(shown)).rich) {
      e.innerHTML = shown;
      // The remembered words are gone; a command must not hit others instead.
      range.current = null;
    }
    paintWords(e, tokensRef.current);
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
      if (!sel?.rangeCount || !el.current?.contains(sel.anchorNode)) return;
      range.current = sel.getRangeAt(0).cloneRange();
      formatsRef.current?.(formatsAt(document, el.current));
    };
    document.addEventListener("selectionchange", save);
    const remove = registerWriter({
      exec: (cmd) => {
        restore();
        setLinking(cmd === "link" ? "https://" : null);
        setColouring(cmd === "colour");
        setStyling(cmd === "words");
        if (cmd === "link" || cmd === "colour" || cmd === "words") return;
        formatWords(document, cmd);
        emitRef.current();
        if (el.current) formatsRef.current?.(formatsAt(document, el.current));
      },
    });
    return () => {
      document.removeEventListener("selectionchange", save);
      remove();
    };
  }, []);

  const applyColour: ApplyInlineColour = (slug, staged) => {
    if (staged && (!range.current || range.current.collapsed || !el.current?.contains(range.current.commonAncestorContainer))) return;
    restore();
    if (slug) styleWords(document, { color: slug });
    if (el.current) paintWords(el.current, staged ? { ...tokens, colours: [...colours, { slug, name: staged.value, value: staged.value }] } : tokens);
    setColouring(false);
    emit(staged?.commit);
  };

  const applyWords = (style?: WordStyle) => {
    restore();
    if (!el.current) return;
    if (style) styleWords(document, style);
    else clearWordStyle(el.current);
    paintWords(el.current, tokens);
    setStyling(false);
    emit();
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
      {styling && <Suspense fallback={null}><WordStyleForm tokens={tokens} onApply={applyWords} onClear={() => applyWords()} onCancel={() => setStyling(false)} /></Suspense>}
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
