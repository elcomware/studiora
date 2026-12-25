import { lazy, Suspense, useEffect, useRef, useState, type MutableRefObject } from "react";
import { flushSync } from "react-dom";
import { useText } from "../i18n/InterfaceLanguage";
import { WritingTools } from "./TextWriting";
import type { CanvasCopy, Words } from "./canvasCopy";
import { cleanPasted, formatsAt, formatWords, insertPlainText, registerWriter, safeURL, serialize, type RichCommand } from "./richtext";
import { adoptWordStyles, clearWordStyle, paintWords, styleWords, type WordStyle, type WordTokens } from "./wordStyle";

const WordStyleForm = lazy(() => import("./WordStyleForm"));

type Session = {
  element: HTMLElement;
  path: string;
  field: string;
  formatted: boolean;
  initial: string;
  original: ReturnType<typeof serialize>;
  required: boolean;
  composing: boolean;
  range?: Range;
  remember: () => void;
  dispose: () => void;
};

// The Editor tab commands that change words rather than the whole element.
const writingCommands = new Set(["bold", "italic", "inline-link", "inline-code", "line-break", "underline", "strike",
  "highlight", "subscript", "superscript", "inline-colour", "inline-words"]);

function restore({ element, range }: Session) {
  element.focus({ preventScroll: true });
  if (!range || !element.contains(range.commonAncestorContainer)) return;
  const selection = element.ownerDocument.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

export function useCanvasWriting(onCommit: (path: string, field: string, value: Words) => void) {
  const session = useRef<Session>();
  const commit = useRef(onCommit);
  commit.current = onCommit;
  const [active, setActive] = useState(false);
  const [formatted, setFormatted] = useState(true);
  const [formats, setFormats] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<"colour" | "words" | null>(null);

  const finish = (apply = true, refocus = false): boolean => {
    const writing = session.current;
    if (!writing) return true;
    if (apply && writing.composing) return false;
    const { element, initial, path, field, required } = writing;
    const value = serialize(element);
    if (!writing.formatted) Object.assign(value, { formatted: false, text: value.text.replace(/\s+/g, " ").trim() });
    if (apply && required && !value.text.trim()) {
      setInvalid(true);
      element.focus({ preventScroll: true });
      return false;
    }
    session.current = undefined;
    writing.dispose();
    if (refocus) element.focus({ preventScroll: true });
    element.removeAttribute("contenteditable");
    element.removeAttribute("role");
    element.removeAttribute("aria-multiline");
    element.removeAttribute("aria-label");
    element.removeAttribute("data-canvas-writing");
    if (!apply || (value.rich === writing.original.rich && value.text === writing.original.text)) {
      if (element.innerHTML !== initial) element.innerHTML = initial;
    }
    else {
      // Keep exactly the markup the model accepts while the saved canvas
      // update catches up; no browser editing wrappers survive completion.
      if (!writing.formatted) element.textContent = value.text;
      else if (element.innerHTML !== value.rich) element.innerHTML = value.rich;
      commit.current(path, field, { text: value.text, rich: value.formatted ? value.rich : "" });
    }
    setActive(false);
    setInvalid(false);
    setLink(null);
    setChoosing(null);
    return true;
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => () => {
    // An iframe teardown must never apply text to a different project.
    session.current?.dispose();
    session.current = undefined;
  }, []);

  // quiet marks an engine that reports no events from the page itself (WebKit
  // in a scriptless frame). Typing, shortcuts and undo are the browser's own
  // there; what it changed is seen through a mutation observer.
  const begin = ({ element, path, field, copy, label, at, quiet }: {
    element: HTMLElement; path: string; field: string; copy: CanvasCopy; label: string;
    at?: { x: number; y: number }; quiet?: boolean;
  }) => {
    if (session.current?.element === element) return;
    if (!finish()) return;
    const doc = element.ownerDocument;
    const win = doc.defaultView;
    const remember = () => {
      const selection = doc.getSelection();
      if (selection?.rangeCount && element.contains(selection.anchorNode) && element.contains(selection.focusNode))
        writing.range = selection.getRangeAt(0).cloneRange();
      setFormats(formatsAt(doc, element));
    };
    const paste = (event: ClipboardEvent) => {
      event.preventDefault();
      insertPlainText(element, event.clipboardData?.getData("text/plain") ?? "");
    };
    const input = () => setInvalid(false);
    const compositionStart = () => { writing.composing = true; };
    const compositionEnd = () => { writing.composing = false; };
    const outside = (event: Event) => {
      const target = event.target as Element | null;
      if (target?.closest?.(".canvas-writing")) return;
      // The Editor tab formats the selected words, so reaching for it keeps
      // the text open. Any other ribbon command ends the writing first.
      if (target?.closest?.(".ribbon") && !target.closest(".ribbon-file")) {
        const command = target.closest<HTMLElement>("[data-command]")?.dataset.command;
        if (event.type !== "click" || !command || writingCommands.has(command)) return;
      }
      // Finish before the next command reads the design, including actions
      // whose click follows this native pointer event.
      let finished = false;
      flushSync(() => { finished = finishRef.current(); });
      if (!finished) { event.preventDefault(); event.stopPropagation(); }
    };
    const initial = element.innerHTML;
    adoptWordStyles(element);
    const unregister = copy.formatted ? registerWriter({ canvas: true, exec: command => commandRef.current(command) }) : undefined;
    const observer = quiet ? new MutationObserver(records => {
      setInvalid(false);
      if (session.current !== writing) return;
      // Return ends a one-line text, as it does where keys can be heard.
      if (!writing.formatted && (element.querySelector("br, div, p") || /\n/.test(element.textContent ?? ""))) finishRef.current();
      else cleanPasted(records);
    }) : undefined;
    const writing: Session = {
      element, path, field, formatted: copy.formatted, initial, original: serialize(element),
      required: copy.required, composing: false, remember,
      dispose: () => {
        unregister?.();
        observer?.disconnect();
        doc.removeEventListener("selectionchange", remember);
        element.removeEventListener("paste", paste);
        element.removeEventListener("input", input);
        element.removeEventListener("compositionstart", compositionStart);
        element.removeEventListener("compositionend", compositionEnd);
        win?.parent.document.removeEventListener("pointerdown", outside, true);
        win?.parent.document.removeEventListener("click", outside, true);
      },
    };
    session.current = writing;
    element.setAttribute("contenteditable", "true");
    element.setAttribute("tabindex", "-1");
    element.setAttribute("role", "textbox");
    element.setAttribute("aria-multiline", "true");
    element.setAttribute("aria-label", label);
    element.setAttribute("data-canvas-writing", "");
    const point = at && doc.caretRangeFromPoint?.(at.x, at.y);
    const range = doc.createRange();
    if (point && element.contains(point.startContainer)) range.setStart(point.startContainer, point.startOffset);
    else { range.selectNodeContents(element); range.collapse(false); }
    element.focus({ preventScroll: !!at });
    doc.getSelection()?.removeAllRanges();
    doc.getSelection()?.addRange(range);
    remember();
    observer?.observe(element, { childList: true, characterData: true, subtree: true });
    doc.addEventListener("selectionchange", remember);
    element.addEventListener("paste", paste);
    element.addEventListener("input", input);
    element.addEventListener("compositionstart", compositionStart);
    element.addEventListener("compositionend", compositionEnd);
    win?.parent.document.addEventListener("pointerdown", outside, true);
    win?.parent.document.addEventListener("click", outside, true);
    setFormatted(copy.formatted);
    setActive(true);
  };

  const applyCommand = (command: RichCommand, url?: string) => {
    const writing = session.current;
    if (!writing || writing.composing) return;
    writing.remember();
    const { element, range } = writing, doc = element.ownerDocument;
    setChoosing(command === "colour" || command === "words" ? command : null);
    if (command === "colour" || command === "words") { setLink(null); return; }
    if (command === "link" && url === undefined) {
      const node = range?.startContainer;
      const anchor = (node?.nodeType === 1 ? node as Element : node?.parentElement)?.closest("a");
      setLink(anchor?.getAttribute("href") ?? "https://");
      return;
    }
    restore(writing);
    if (command === "link") {
      if (url === "") doc.execCommand("unlink");
      else if (url && safeURL(url)) doc.execCommand("createLink", false, url.trim());
      setLink(null);
    } else formatWords(doc, command);
    writing.remember();
  };
  const commandRef = useRef(applyCommand);
  commandRef.current = applyCommand;

  const applyWords = (tokens: WordTokens, style?: WordStyle & { color?: string }) => {
    const writing = session.current;
    if (!writing) return;
    writing.remember();
    restore(writing);
    if (style) styleWords(writing.element.ownerDocument, style);
    else clearWordStyle(writing.element);
    paintWords(writing.element, tokens);
    setChoosing(null);
  };

  return { session, begin, finish, active, formatted, formats, invalid, link, setLink, choosing, setChoosing, applyCommand, applyWords };
}

export function CanvasWritingTools({ editor, tokens, dock, onExpand }: {
  editor: ReturnType<typeof useCanvasWriting>; tokens: WordTokens;
  dock: MutableRefObject<HTMLDivElement | null>; onExpand?: () => void;
}) {
  const { text } = useText();
  if (!editor.active) return null;
  return (
    <div ref={dock} className="canvas-writing" role="group" aria-label={text("writing.editing")}
      onKeyDown={event => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          if (editor.link !== null || editor.choosing) {
            editor.setLink(null);
            editor.setChoosing(null);
            editor.session.current?.element.focus({ preventScroll: true });
          } else editor.finish(true, true);
        }
      }}>
      {editor.formatted && <WritingTools formats={editor.formats} onCommand={editor.applyCommand} onExpand={onExpand} />}
      {editor.choosing === "colour" && <div className="rich-link" role="group" aria-label={text("rich.colours")}>
        {tokens.colours.map(({ slug, name, value }) => <button key={slug} type="button" className="swatch-btn"
          aria-label={text("rich.useColour", { name })} onClick={() => editor.applyWords(tokens, { color: slug })}>
          <span className="swatch" style={{ background: value }} /> {name}</button>)}
      </div>}
      {editor.choosing === "words" && <Suspense fallback={null}><WordStyleForm tokens={tokens} onApply={style => editor.applyWords(tokens, style)}
        onClear={() => editor.applyWords(tokens)} onCancel={() => editor.setChoosing(null)} /></Suspense>}
      {editor.link !== null && <form onSubmit={event => {
        event.preventDefault();
        if (safeURL(editor.link ?? "")) editor.applyCommand("link", editor.link!);
      }}>
        <input autoFocus aria-label={text("rich.address")} value={editor.link}
          onChange={event => editor.setLink(event.target.value)} />
        <button type="submit" disabled={!safeURL(editor.link)}>{text("rich.apply")}</button>
        <button type="button" onClick={() => editor.applyCommand("link", "")}>{text("rich.remove")}</button>
      </form>}
      {editor.invalid && <small role="alert">{text(editor.formatted ? "writing.headingRequired" : "writing.textRequired")}</small>}
      <button type="button" onClick={() => editor.finish(false, true)}>{text("common.cancel")}</button>
      <button type="button" className="primary" onClick={() => editor.finish(true, true)}>{text("writing.done")}</button>
    </div>
  );
}

export type CanvasTextCommand = MutableRefObject<((path: string) => void) | undefined>;
