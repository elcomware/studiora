import { useEffect, useRef, useState } from "react";
import { useText } from "../i18n/InterfaceLanguage";
import { ToolDialog } from "./ToolDialog";
import type { CanvasMarkup } from "./canvasDom";
import type { Doc, PostView } from "./doc";
import "./element-source.css";

type Snapshot = { html: string; css: string; custom: string } | "unavailable";

export function ElementSource({ projectId, design, pageId, view, path, onClose, onEditCode }: {
  projectId: string;
  design: Doc;
  pageId: string;
  view: PostView;
  path: string;
  onClose: () => void;
  onEditCode?: (field: "site-css" | "site-js") => void;
}) {
  const { text } = useText();
  const [result, setResult] = useState<Snapshot>();
  const [section, setSection] = useState<"html" | "css" | "custom">("html");
  const field = useRef<HTMLTextAreaElement>(null);
  const title = text(section === "html" ? "source.html" : section === "css" ? "source.css" : "panel.css");

  useEffect(() => {
    const controller = new AbortController();
    async function inspect() {
      const response = await fetch(`/preview/${encodeURIComponent(projectId)}/.studiora-canvas.html`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ design, pageId, view }),
        signal: controller.signal,
      });
      if (!response.ok) return "unavailable";
      const markup: CanvasMarkup = await response.json();
      // Parse in an inert template, never in the Studio document or canvas.
      const template = document.createElement("template");
      template.innerHTML = markup.body;
      const element = template.content.querySelector(`[data-studiora="${CSS.escape(path)}"]`);
      if (!element) return "unavailable";
      element.removeAttribute("data-studiora");
      element.querySelectorAll("[data-studiora]").forEach((node) => node.removeAttribute("data-studiora"));
      // So do the marks for writing on the page, and the spans made only for them.
      for (const mark of ["data-studiora-text", "data-studiora-label-copy", "data-studiora-list-copy"]) {
        element.removeAttribute(mark);
        element.querySelectorAll(`[${mark}]`).forEach((node) => {
          node.removeAttribute(mark);
          if (node.localName === "span" && !node.attributes.length) node.replaceWith(...node.childNodes);
        });
      }
      return { html: element.outerHTML, css: markup.css, custom: markup.customCss };
    }
    inspect().then(
      (value) => { if (!controller.signal.aborted) setResult(value); },
      () => { if (!controller.signal.aborted) setResult("unavailable"); },
    );
    return () => controller.abort();
  }, [projectId, design, pageId, view, path]);

  return (
    <ToolDialog title={text("source.title")} hint={text("source.hint")} icon="code" size="gallery" stable onClose={onClose}
      actions={onEditCode && <>
        <button type="button" onClick={() => onEditCode("site-css")}>{text("source.editCss")}</button>
        <button type="button" onClick={() => onEditCode("site-js")}>{text("source.editJs")}</button>
      </>}>
      <div className="element-source">
        <div className="element-source-switch" role="group" aria-label={text("source.title")}>
          <button type="button" aria-pressed={section === "html"} onClick={() => setSection("html")}>{text("source.html")}</button>
          <button type="button" aria-pressed={section === "css"} onClick={() => setSection("css")}>{text("source.css")}</button>
          <button type="button" aria-pressed={section === "custom"} onClick={() => setSection("custom")}>{text("panel.css")}</button>
        </div>
        <p className="muted small">{text(section === "html" ? "source.htmlHint" : section === "css" ? "source.cssHint" : "panel.cssAdvice")}</p>
        {result === undefined ? <p role="status">{text("project.loading")}</p> : result === "unavailable" ?
          <p role="status">{text("source.unavailable")}</p> : <>
            <textarea ref={field} className="code" aria-label={title} readOnly spellCheck={false}
              dir="ltr" wrap="off" rows={12} value={result[section]} />
            <button type="button" disabled={!result[section]} onClick={() => { field.current?.focus(); field.current?.select(); }}>
              {text("source.select")}
            </button>
          </>}
      </div>
    </ToolDialog>
  );
}

export default ElementSource;
